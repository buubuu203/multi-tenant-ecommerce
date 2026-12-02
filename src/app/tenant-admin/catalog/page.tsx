import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { ActionForm } from '@/components/ActionForm';
import { ConfirmActionForm } from '@/components/ConfirmActionForm';
import {
  updateProductAction,
  deleteProductAction,
  importProductsAction,
  previewProductsImportAction,
  createVariantOptionAction,
  createVariantOptionValueAction,
  deleteVariantOptionValueAction,
  addProductOptionInlineAction,
  removeProductOptionAction,
  generateVariantsAction,
  updateProductVariantAction,
  adjustInventoryOnHandAction,
  upsertProductDiscountAction,
  deleteProductDiscountAction,
  createProductCategoryAction,
  deleteProductCategoryAction,
  updateProductCategoryAction,
} from '../actions';
import { listDiscountsByProduct } from '@/lib/discount-mutations';
import { BulkDeleteProductsForm, BULK_DELETE_PRODUCTS_FORM_ID } from '../BulkDeleteProductsForm';
import { ImportProductsForm } from '../ImportProductsForm';
import { ExportCsvButton } from '../ExportCsvButton';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusBadge } from '../StatusBadge';
import { Modal } from '../Modal';
import { EmptyState } from '../EmptyState';
import { ProductMediaGallery } from '../ProductMediaGallery';
import { DescriptionEditor } from '../DescriptionEditor';
import { Pagination } from '../Pagination';
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABELS } from '../product-status';
import { formatVnd } from '../format';
import { DateTimePicker } from '@/components/DateTimePicker';
import { LOW_STOCK_THRESHOLD } from '@/lib/inventory-availability';
import { getDictionary, getLocale } from '@/lib/i18n';
import {
  adminInputClassName,
  adminLabelClassName,
  adminPageClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
  adminSubtleClassName,
  adminButtonPrimaryClassName,
  adminButtonSecondaryClassName,
  adminChipClassName,
  adminChipActiveClassName,
  productInputClassName,
  productLabelClassName,
  productFieldGroupClassName,
  productSectionHeadingClassName,
} from '../styles';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Danh mục' };

const PAGE_SIZE = 20;

// Resolves ProductVariantOptionValue -> VariantOption / VariantOptionValue
// into a human-readable, deterministically-ordered label (sorted by option
// name, not by combinationKey — combinationKey is never read or displayed
// here, it is not a user-facing value).
// Formats a Date for a <input type="datetime-local"> defaultValue —
// that input requires "YYYY-MM-DDTHH:mm" in LOCAL time, not toISOString()
// (which is UTC and includes seconds/milliseconds/Z).
function toDatetimeLocalValue(date: Date | null | undefined): string {
  if (!date) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatCombination(
  variant: { optionValues: { variantOptionId: string; variantOptionValueId: string }[] },
  optionNameById: Map<string, string>,
  valueLabelById: Map<string, string>,
): string {
  if (variant.optionValues.length === 0) {
    return '(không có tùy chọn)';
  }
  return variant.optionValues
    .map((ov) => ({
      optionName: optionNameById.get(ov.variantOptionId) ?? '?',
      valueLabel: valueLabelById.get(ov.variantOptionValueId) ?? '?',
    }))
    .sort((a, b) => a.optionName.localeCompare(b.optionName))
    .map((pair) => `${pair.optionName}: ${pair.valueLabel}`)
    .join(' / ');
}

/**
 * The accessible-name suffix for a per-row variant control.
 *
 * Prefers the option combination a merchant can actually see ("Color: Red /
 * Size: Small"), falls back to the SKU — already user-facing — and only then
 * to a generic phrase. Internal ids and combination keys are never exposed.
 * Two variants that differ in their options therefore differ in their
 * accessible names.
 */
function variantContextLabel(
  variant: {
    sku: string | null;
    optionValues: { variantOptionId: string; variantOptionValueId: string }[];
  },
  optionNameById: Map<string, string>,
  valueLabelById: Map<string, string>,
): string {
  if (variant.optionValues.length > 0) {
    return formatCombination(variant, optionNameById, valueLabelById);
  }
  if (variant.sku && variant.sku.trim().length > 0) {
    return variant.sku.trim();
  }
  return 'không có tùy chọn';
}

/**
 * Board 14/17's "Kiểm tra nhanh" — computed entirely from data this page
 * already fetched for the row (no new query, no API call, per the
 * board's own note: "tính ngay trên màn hình từ dữ liệu đang có"). Not a
 * gate: a product can be active and sellable with every item unchecked
 * here, this is a nudge, not a validation rule enforced anywhere else.
 */
function computeProductChecklist(
  product: { categoryId: string | null },
  activeVariants: { id: string; price: number }[],
  simpleVariant: { id: string; price: number } | null,
  mediaCount: number,
  inventoryByVariant: Map<string, { onHand: number; reserved: number }>,
): { label: string; ok: boolean }[] {
  const hasCategory = product.categoryId != null;
  const hasImage = mediaCount > 0;
  const priceOk = simpleVariant
    ? simpleVariant.price > 0
    : activeVariants.length > 0 && activeVariants.every((v) => v.price > 0);
  const stockOk = activeVariants.some((v) => (inventoryByVariant.get(v.id)?.onHand ?? 0) > 0);
  return [
    { label: 'Có phân loại', ok: hasCategory },
    { label: 'Có ít nhất một ảnh', ok: hasImage },
    { label: 'Có giá và tồn kho', ok: priceOk && stockOk },
  ];
}

function countOutOfStockVariants(
  activeVariants: { id: string }[],
  inventoryByVariant: Map<string, { onHand: number; reserved: number }>,
): number {
  return activeVariants.filter((v) => {
    const inv = inventoryByVariant.get(v.id);
    return !inv || inv.onHand - inv.reserved <= 0;
  }).length;
}

// Step 38: renders the on-hand/reserved/available display plus the
// adjust-by-signed-amount form for one variant's Inventory row. Reused for
// both the simple-product path and the variant-bearing table below —
// neither the shape nor the mutation differs between the two, only where
// it's placed in the surrounding markup.
function StockControl({
  productVariantId,
  inventory,
}: {
  productVariantId: string;
  inventory: { onHand: number; reserved: number } | undefined;
}) {
  if (!inventory) {
    return <span className="text-xs text-red-600">Không tìm thấy dòng tồn kho.</span>;
  }
  const available = inventory.onHand - inventory.reserved;
  return (
    <ActionForm
      action={adjustInventoryOnHandAction}
      submitLabel="Điều chỉnh"
      successMessage="Đã điều chỉnh tồn kho."
      className="flex flex-wrap items-end gap-2"
    >
      <input type="hidden" name="productVariantId" value={productVariantId} />
      <span className="flex flex-wrap items-center gap-1.5 pb-1.5 text-xs text-muted-foreground">
        Thực tồn: {inventory.onHand} · Đã giữ: {inventory.reserved} · Khả dụng: {available}
        {/* The stock state said in words as well as digits: a merchant
            scanning for trouble should not have to compare each number
            against a threshold they are expected to remember, and the
            signal has to survive greyscale. */}
        {available <= 0 ? (
          <StatusBadge status="Hết hàng" tone="danger" />
        ) : available <= LOW_STOCK_THRESHOLD ? (
          <StatusBadge status="Sắp hết hàng" tone="warning" />
        ) : null}
      </span>
      <label className={adminLabelClassName}>
        Điều chỉnh theo
        <input
          name="adjustment"
          inputMode="numeric"
          placeholder="+10 hoặc -3"
          className={`w-24 ${adminInputClassName}`}
        />
      </label>
    </ActionForm>
  );
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const dict = await getDictionary(await getLocale());
  const db = getScopedDb(tenantId);

  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q : '';
  const status = typeof params.status === 'string' ? params.status : '';
  const category = typeof params.category === 'string' ? params.category : '';
  const missingMedia = params.missing === '1';
  const page = Number(params.page) > 0 ? Math.floor(Number(params.page)) : 1;
  const modal = typeof params.modal === 'string' ? params.modal : '';

  // Carries every current filter forward except `page` (reset to 1,
  // since a changed filter invalidates the current page position) and
  // whichever key is being overridden — same approach as Pagination's
  // own hrefFor, kept local since only the quick-filter chips need it.
  function buildCatalogHref(overrides: Record<string, string | undefined>): string {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === 'page' || value === undefined) continue;
      if (Array.isArray(value)) value.forEach((v) => next.append(key, v));
      else next.set(key, value);
    }
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    return `/tenant-admin/catalog${qs ? `?${qs}` : ''}`;
  }

  // Name/description/category search + status/category filter + pagination,
  // all applied at the query level — a growing catalog costs the same
  // page-load regardless of how many products a tenant has in total.
  const productWhere = {
    tenantId,
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' as const } },
            { description: { contains: q, mode: 'insensitive' as const } },
            { category: { is: { name: { contains: q, mode: 'insensitive' as const } } } },
          ],
        }
      : {}),
    ...(status && PRODUCT_STATUSES.includes(status as (typeof PRODUCT_STATUSES)[number])
      ? { status: status as (typeof PRODUCT_STATUSES)[number] }
      : {}),
    ...(category ? { categoryId: category } : {}),
    ...(missingMedia ? { media: { none: {} } } : {}),
  };

  const [products, productCount, categoryRows, missingMediaCount] = await Promise.all([
    db.product.findMany({
      where: productWhere,
      orderBy: { createdAt: 'asc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        variants: { include: { optionValues: true } },
        media: { orderBy: { sortOrder: 'asc' } },
        category: true,
      },
    }),
    db.product.count({ where: productWhere }),
    db.productCategory.findMany({
      where: { tenantId },
      include: { _count: { select: { products: true } } },
      orderBy: { name: 'asc' },
    }),
    // Store-wide, independent of every other filter — the chip's own
    // count (board 14: "Thiếu ảnh · 17") says how many products need
    // this regardless of which status/category is currently showing.
    db.product.count({ where: { tenantId, media: { none: {} } } }),
  ]);
  const categories = categoryRows;

  // Fetched once here (not via a UI-side loop) purely to avoid an N+1
  // query pattern across products/options in a single page render. All
  // writes still go exclusively through the existing mutation functions
  // via server actions below — this page never writes through `db`
  // directly.
  const variantOptions = await db.variantOption.findMany({
    where: { tenantId },
    orderBy: { name: 'asc' },
  });
  const variantOptionValues = await db.variantOptionValue.findMany({
    where: { tenantId },
    orderBy: { value: 'asc' },
  });
  const allProductOptions = await db.productOption.findMany({ where: { tenantId } });
  // Product Discount (V1): fetched once for the current page's products,
  // same N+1-avoidance reasoning as variantOptions/inventoryRows above.
  const discountByProduct = await listDiscountsByProduct(tenantId);

  // Step 38: one Inventory row per variant at the tenant's single default
  // Location — fetched once here for the same N+1-avoidance reason above.
  const inventoryRows = await db.inventory.findMany({ where: { tenantId } });
  const inventoryByVariant = new Map(inventoryRows.map((inv) => [inv.productVariantId, inv]));

  const valuesByOption = new Map<string, typeof variantOptionValues>();
  for (const v of variantOptionValues) {
    valuesByOption.set(v.variantOptionId, [...(valuesByOption.get(v.variantOptionId) ?? []), v]);
  }
  const optionNameById = new Map(variantOptions.map((o) => [o.id, o.name]));
  const valueLabelById = new Map(variantOptionValues.map((v) => [v.id, v.value]));
  const productOptionsByProduct = new Map<string, typeof allProductOptions>();
  for (const po of allProductOptions) {
    productOptionsByProduct.set(po.productId, [
      ...(productOptionsByProduct.get(po.productId) ?? []),
      po,
    ]);
  }
  const archivedVariantsByProduct = new Map<string, (typeof products)[number]['variants']>();
  for (const product of products) {
    const archived = product.variants.filter((v) => v.status === 'archived');
    if (archived.length > 0) {
      archivedVariantsByProduct.set(product.id, archived);
    }
  }

  return (
    <div className={adminPageClassName}>
      {/* Products sit on the page canvas, not inside an outer page card:
          each product disclosure is already its own surface, and wrapping
          them in a second card flattened the whole screen into one slab. */}
      <section className="flex flex-col gap-4">
        <AdminPageHeader
          eyebrow={`Kinh doanh · Danh mục · ${productCount} sản phẩm`}
          title="Sản phẩm"
          helpSectionId="san-pham"
          actions={
            <>
              {/* Board 10 (Admin-Catalog): "Nhập, xuất CSV" and "Quản lý
                  phân loại" both move off the vertical flow and into
                  modals — the first from the header, the second from the
                  filter card's own button beside it (see below). */}
              <Link href="/tenant-admin/catalog?modal=csv" className={adminButtonSecondaryClassName}>
                Nhập, xuất CSV
              </Link>
              <Link href="/tenant-admin/products/new" className={adminButtonPrimaryClassName}>
                Thêm sản phẩm
              </Link>
            </>
          }
        />

        {/* One filter card: a wide name search, "Quản lý phân loại (N)"
            beside it, and a row of quick-filter chips below — Tất cả /
            Đang bán / Bản nháp / Thiếu ảnh · N / Phân loại: <tên>. The
            category chip is itself a <details> disclosure listing every
            category as a GET link, so picking one needs no client JS. */}
        <section className="admin-glass flex flex-col gap-4 p-5" aria-label="Lọc sản phẩm">
          <form
            className="flex w-full flex-wrap items-center gap-3"
            method="get"
            aria-label="Tìm và lọc sản phẩm"
          >
            {/* Carries the chips' current status/missing/category
                selection forward so searching never silently resets
                them. */}
            <input type="hidden" name="status" value={status} />
            <input type="hidden" name="missing" value={missingMedia ? '1' : ''} />
            <input type="hidden" name="category" value={category} />
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs">
              <span className="sr-only">Tìm theo tên sản phẩm</span>
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="Tìm theo tên sản phẩm"
                className={`w-full ${adminInputClassName}`}
              />
            </label>
            <button type="submit" className={adminButtonSecondaryClassName}>
              Lọc
            </button>
            <Link href="/tenant-admin/catalog?modal=categories" className={adminButtonSecondaryClassName}>
              Quản lý phân loại ({categories.length})
            </Link>
          </form>
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Lọc nhanh theo trạng thái và phân loại"
          >
            <Link
              href={buildCatalogHref({ status: undefined })}
              className={!status ? adminChipActiveClassName : adminChipClassName}
            >
              Tất cả
            </Link>
            <Link
              href={buildCatalogHref({ status: 'active' })}
              className={status === 'active' ? adminChipActiveClassName : adminChipClassName}
            >
              {PRODUCT_STATUS_LABELS.active}
            </Link>
            <Link
              href={buildCatalogHref({ status: 'draft' })}
              className={status === 'draft' ? adminChipActiveClassName : adminChipClassName}
            >
              {PRODUCT_STATUS_LABELS.draft}
            </Link>
            <Link
              href={buildCatalogHref({ missing: missingMedia ? undefined : '1' })}
              className={missingMedia ? adminChipActiveClassName : adminChipClassName}
              style={missingMedia ? undefined : { borderStyle: 'dashed' }}
            >
              Thiếu ảnh{missingMediaCount > 0 ? ` · ${missingMediaCount}` : ''}
            </Link>
            <details className="relative inline-block">
              <summary
                className={`list-none marker:content-none [&::-webkit-details-marker]:hidden ${
                  category ? adminChipActiveClassName : adminChipClassName
                }`}
                style={{ cursor: 'pointer' }}
              >
                Phân loại: {category ? categories.find((c) => c.id === category)?.name ?? '—' : 'Tất cả'}
              </summary>
              <div className="absolute top-full left-0 z-20 mt-1.5 flex max-h-72 min-w-48 flex-col gap-0.5 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-lg">
                <Link
                  href={buildCatalogHref({ category: undefined })}
                  className="rounded-md px-2.5 py-1.5 text-sm hover:bg-surface-muted"
                >
                  Tất cả
                </Link>
                {categories.map((option) => (
                  <Link
                    key={option.id}
                    href={buildCatalogHref({ category: option.id })}
                    className="rounded-md px-2.5 py-1.5 text-sm hover:bg-surface-muted"
                  >
                    {option.name}
                  </Link>
                ))}
              </div>
            </details>
          </div>
        </section>

        {modal === 'csv' && (
          <Modal
            title="Nhập, xuất CSV"
            closeHref="/tenant-admin/catalog"
            widthClassName="max-w-3xl"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted p-4">
                <h3 className="text-sm font-medium">Nhập sản phẩm (CSV)</h3>
                <p className="text-xs text-muted-foreground">
                  Đơn giản: tên, giá, trạng thái (không bắt buộc, mặc định là bản nháp). Mở rộng: thêm
                  sku để cập nhật sản phẩm hiện có theo SKU, cùng mô tả, phân loại, tồn kho và cách
                  tính tồn. Tối đa 500 dòng, 1 MB. Có thể thêm ảnh/video sau, ở trang sửa sản phẩm.
                </p>
                <ImportProductsForm
                  previewAction={previewProductsImportAction}
                  importAction={importProductsAction}
                />
              </div>

              <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted p-4">
                <h3 className="text-sm font-medium">Xuất sản phẩm (CSV)</h3>
                <p className="text-xs text-muted-foreground">
                  Mỗi dòng là một biến thể, gồm cả bản nháp và biến thể đã lưu trữ, có SKU, giá, giảm
                  giá (nếu có), trọng lượng sản phẩm và tồn kho hiện tại. Mở được trong Excel, giữ
                  nguyên tiếng Việt có dấu. Không chứa dữ liệu khách hàng.
                </p>
                <div className="mt-auto">
                  <ExportCsvButton dataset="products" label="sản phẩm" />
                </div>
              </div>
            </div>
          </Modal>
        )}

        {modal === 'categories' && (
          <Modal
            title={`Quản lý phân loại (${categories.length})`}
            closeHref="/tenant-admin/catalog"
            widthClassName="max-w-3xl"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted p-4">
                <h3 className="text-sm font-medium">Thêm phân loại</h3>
                <ActionForm
                  action={createProductCategoryAction}
                  submitLabel="Thêm phân loại"
                  successMessage="Đã thêm phân loại."
                  className="flex flex-col gap-3"
                >
                  <label className={adminLabelClassName}>
                    Tên phân loại
                    <input name="name" className={adminInputClassName} />
                  </label>
                </ActionForm>
              </div>
              <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted p-4">
                <h3 className="text-sm font-medium">Phân loại trong cửa hàng</h3>
                {categories.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Chưa có phân loại nào.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-border">
                    {categories.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2 text-sm"
                      >
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <ActionForm
                            action={updateProductCategoryAction}
                            submitLabel="Lưu phân loại"
                            submitAriaLabel={`Lưu phân loại ${item.name}`}
                            successMessage="Đã lưu phân loại."
                            className="flex items-center gap-2"
                          >
                            <input type="hidden" name="categoryId" value={item.id} />
                            <label className="sr-only" htmlFor={`category-${item.id}`}>
                              Tên phân loại
                            </label>
                            <input
                              id={`category-${item.id}`}
                              name="name"
                              defaultValue={item.name}
                              className={`min-w-0 flex-1 ${adminInputClassName}`}
                            />
                          </ActionForm>
                          <span className="text-xs text-muted-foreground">
                            {item._count.products} sản phẩm
                          </span>
                        </div>
                        <ConfirmActionForm
                          action={deleteProductCategoryAction}
                          submitLabel="Xóa phân loại"
                          variant="danger"
                          className="flex items-center gap-2"
                          confirmMessage={`Xóa phân loại "${item.name}"? ${item._count.products} sản phẩm của phân loại này sẽ chuyển sang chưa phân loại, không bị xóa.`}
                        >
                          <input type="hidden" name="categoryId" value={item.id} />
                        </ConfirmActionForm>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-xs text-muted-foreground">
                  Xóa phân loại không xóa sản phẩm — sản phẩm sẽ chuyển sang chưa phân loại.
                </p>
              </div>
            </div>
          </Modal>
        )}

        {/* The products table that used to sit here is gone. Its five
            columns — name, status, variant count, price, and an "Open
            below" cell that was not a link — were all repeated by the
            editor disclosures underneath, so every product was rendered
            twice and the table needed a 620px min-width to do it. The
            disclosure summary now carries that same information. */}

        <Pagination
          basePath="/tenant-admin/catalog"
          searchParams={params}
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={productCount}
        />

        <h3 className="sr-only">Danh sách sản phẩm</h3>
        {/* The checkboxes live inside each product's own row below, not
            inside this form — a <form> cannot contain another <form>, and
            every product row already has its own (Save product, Delete
            product). Each checkbox instead points at this form by id via
            the standard HTML `form` attribute, so one native submit still
            collects every checked productId. `catalog-products` is the
            :has() scope globals.css uses to show the toolbar only once
            something is actually checked — see that rule's own comment. */}
        <div className="catalog-products flex flex-col gap-3">
          <div className="catalog-bulk-toolbar items-center justify-between gap-3 rounded-xl bg-surface-muted px-3 py-2">
            <p className="text-xs text-muted-foreground">
              Tick chọn sản phẩm bên dưới để xóa nhiều cùng lúc.
            </p>
            <BulkDeleteProductsForm />
          </div>
          {products.map((product) => {
            const activeVariants = product.variants.filter((v) => v.status !== 'archived');
            const simpleVariant =
              activeVariants.length === 1 && activeVariants[0].combinationKey === ''
                ? activeVariants[0]
                : null;

            const assignedOptions = productOptionsByProduct.get(product.id) ?? [];

            const primaryMedia = product.media[0];
            const summaryPrice = simpleVariant
              ? formatVnd(simpleVariant.price)
              : `${activeVariants.length} biến thể`;
            const checklist = computeProductChecklist(
              product,
              activeVariants,
              simpleVariant,
              product.media.length,
              inventoryByVariant,
            );
            const outOfStockVariantCount = countOutOfStockVariants(
              activeVariants,
              inventoryByVariant,
            );

            return (
              <div key={product.id} className="flex items-start gap-2">
                {/* Outside the <summary>/<details> entirely, so clicking
                    it toggles selection only — not the disclosure too —
                    and outside every per-product <form> below, so it can
                    belong to the bulk-delete form via the `form`
                    attribute instead of nesting forms. */}
                <input
                  type="checkbox"
                  name="productIds"
                  value={product.id}
                  form={BULK_DELETE_PRODUCTS_FORM_ID}
                  aria-label={`Chọn ${product.name} để xóa hàng loạt`}
                  className="mt-4 ml-3 h-4 w-4 flex-shrink-0 accent-foreground"
                />
                <details
                  id={`product-${product.id}`}
                  className="group min-w-0 flex-1 rounded-2xl bg-surface text-sm shadow-sm"
                >
                  {/* flex-wrap: at narrow widths this row has a thumbnail,
                      a name+meta block, a price, up to two badges, a
                      "Thêm ảnh" link and a chevron — too many fixed-width
                      siblings for 390px to hold on one line. Without wrap,
                      the name+meta block (the only shrinkable child) was
                      squeezed to near-zero and its own text wrapped
                      mid-phrase instead (caught in this pass's own mobile
                      screenshot, board 30/34). Wrapping lets each sibling
                      stay a whole, readable unit across two lines instead. */}
                  <summary className="flex flex-wrap cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
                    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-muted">
                      {primaryMedia ? (
                        primaryMedia.type === 'image' ? (
                          // eslint-disable-next-line @next/next/no-img-element -- deliberate: no image-optimization infra, see storefront ProductList.tsx
                          <img
                            src={primaryMedia.url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <video
                            src={primaryMedia.url}
                            muted
                            className="h-full w-full object-cover"
                          />
                        )
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </span>
                    {/* basis-full: on a wrapped (narrow) row this block
                        claims its own whole line instead of flex
                        auto-sizing it down to a sliver beside the
                        thumbnail — which is what was truncating the name
                        to one letter at 390px. min-w-0 still lets IT
                        truncate on that full-width line; it just no
                        longer shares the line's leftover space with
                        price/badges/chevron first. */}
                    <span className="flex min-w-0 flex-1 basis-full flex-col gap-0.5 sm:basis-auto">
                      <span className="truncate font-medium">{product.name}</span>
                      {/* A collapsed product says what is inside it: variant
                        count, media count and whether a discount exists —
                        the three things a merchant opens a product to check.
                        Words, not icons, so the summary survives greyscale. */}
                      <span className="text-xs text-muted-foreground">
                        {activeVariants.length} biến thể · {product.media.length} ảnh/video ·{' '}
                        {product.category?.name ?? 'Chưa phân loại'} ·{' '}
                        {discountByProduct.get(product.id) ? 'Có giảm giá' : 'Không giảm giá'}
                      </span>
                    </span>
                    <span className="money text-sm font-medium whitespace-nowrap">
                      {summaryPrice}
                    </span>
                    {/* A product with no media is sellable but renders
                      without a picture everywhere a shopper meets it —
                      the list, the detail page, the cart. CSV import
                      allows zero media by design, so this is how a
                      merchant finds those rows after a bulk import
                      instead of discovering them on the storefront. Board
                      30 review note: make it actionable right on the row,
                      not only a label — the link jumps straight into this
                      product's own media section below via the browser's
                      native details-revealing algorithm (no JS needed). */}
                    {product.media.length === 0 && (
                      <>
                        <StatusBadge status="Thiếu ảnh" tone="warning" />
                        <a
                          href={`#product-media-${product.id}`}
                          className="rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                        >
                          Thêm ảnh
                        </a>
                      </>
                    )}
                    {/* Shared badge, so a draft product reads the same here as
                      everywhere else in the admin. */}
                    <StatusBadge
                      status={PRODUCT_STATUS_LABELS[product.status] ?? product.status}
                      tone={product.status === 'active' ? 'success' : 'warning'}
                    />
                    <span className="text-muted-foreground transition-transform group-open:rotate-90">
                      ›
                    </span>
                  </summary>

                  <div className="grid gap-6 border-t border-border p-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:items-start">
                    <div className="flex min-w-0 flex-col gap-6">
                      <ActionForm
                        action={updateProductAction}
                        // One Server Action persists name, price, status and
                        // description together, so this IS the product-level save
                        // for this editor — named for what it commits rather than
                        // left as a generic "Save" competing with every other
                        // button in the panel.
                        submitLabel="Lưu sản phẩm"
                        successMessage="Đã lưu sản phẩm."
                        className="flex flex-col gap-8"
                        footerNote={
                          // Board 17: "Hủy thay đổi" beside "Lưu thay đổi" —
                          // a real native form reset, not a styling-only
                          // button. DescriptionEditor listens for this
                          // form's "reset" event itself so its own
                          // React-controlled state resyncs too (see that
                          // file's doc comment) — every other field here is
                          // a plain uncontrolled input/select, which the
                          // browser already resets on its own.
                          <button type="reset" className={adminButtonSecondaryClassName}>
                            Hủy thay đổi
                          </button>
                        }
                      >
                        <input type="hidden" name="productId" value={product.id} />
                        <div className={productFieldGroupClassName}>
                          <h4 className={productSectionHeadingClassName}>Thông tin cơ bản</h4>
                          <label className={productLabelClassName}>
                            Tên
                            <input
                              name="name"
                              defaultValue={product.name}
                              className={productInputClassName}
                            />
                          </label>
                          <label className={productLabelClassName}>
                            Phân loại
                            <select
                              name="categoryId"
                              defaultValue={product.categoryId ?? ''}
                              className={productInputClassName}
                            >
                              <option value="">Chưa phân loại</option>
                              {categories.map((option) => (
                                <option key={option.id} value={option.id}>
                                  {option.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          {simpleVariant ? (
                            <label className={productLabelClassName}>
                              Giá bán (₫)
                              <input
                                name="price"
                                inputMode="numeric"
                                defaultValue={String(simpleVariant.price)}
                                className={productInputClassName}
                              />
                            </label>
                          ) : (
                            <input type="hidden" name="price" value="0" />
                          )}
                          <label className={productLabelClassName}>
                            {dict.products.weightInputLabel}
                            <input
                              name="weightGrams"
                              type="number"
                              min="1"
                              step="1"
                              required
                              defaultValue={String(product.weightGrams)}
                              className={productInputClassName}
                            />
                            <span className="text-xs text-muted-foreground">
                              {dict.products.weightInputHint}
                            </span>
                          </label>
                          <label className={productLabelClassName}>
                            Trạng thái
                            <select
                              name="status"
                              defaultValue={product.status}
                              className={productInputClassName}
                            >
                              {PRODUCT_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {PRODUCT_STATUS_LABELS[status]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className={productFieldGroupClassName}>
                          <h4 className={productSectionHeadingClassName}>Mô tả</h4>
                          <label className={productLabelClassName}>
                            Không bắt buộc — hỗ trợ định dạng Markdown
                            <DescriptionEditor defaultValue={product.description ?? ''} />
                          </label>
                        </div>
                      </ActionForm>

                      <div
                        id={`product-media-${product.id}`}
                        className="border-t border-border pt-3"
                      >
                        <ProductMediaGallery
                          productId={product.id}
                          initialMedia={product.media.map((m) => ({
                            id: m.id,
                            type: m.type,
                            url: m.url,
                          }))}
                        />
                      </div>

                      {simpleVariant && (
                        <div className="border-t border-border pt-3">
                          <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            Tồn kho
                          </h4>
                          <StockControl
                            productVariantId={simpleVariant.id}
                            inventory={inventoryByVariant.get(simpleVariant.id)}
                          />
                        </div>
                      )}

                      <div className="flex flex-col gap-2 border-t border-border pt-3">
                        <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                          Tùy chọn
                        </h4>
                        {assignedOptions.length > 0 && (
                          <div className="flex flex-col gap-1">
                            {assignedOptions.map((po) => {
                              const vals = valuesByOption.get(po.variantOptionId) ?? [];
                              return (
                                <div
                                  key={po.id}
                                  className="flex flex-col gap-1 rounded-md border border-border px-2.5 py-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-medium">
                                      {optionNameById.get(po.variantOptionId) ?? '?'}
                                    </span>
                                    <ConfirmActionForm
                                      action={removeProductOptionAction}
                                      submitLabel="Bỏ"
                                      successMessage="Đã bỏ tùy chọn."
                                      confirmMessage="Bỏ tùy chọn này khỏi sản phẩm? Biến thể được tạo từ tùy chọn này cũng sẽ bị xóa."
                                      variant="danger"
                                    >
                                      <input type="hidden" name="productOptionId" value={po.id} />
                                    </ConfirmActionForm>
                                  </div>
                                  {vals.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {vals.map((v) => (
                                        <span key={v.id} className={adminChipClassName}>{v.value}</span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {assignedOptions.length === 0 && (
                          <p className="text-xs text-muted-foreground">
                            Chưa có tùy chọn — sản phẩm đơn giản.
                          </p>
                        )}
                        <ActionForm
                          action={addProductOptionInlineAction}
                          successMessage="Đã thêm tùy chọn."
                          submitLabel="Thêm tùy chọn"
                          className="flex flex-col gap-2"
                        >
                          <input type="hidden" name="productId" value={product.id} />
                          <label className={adminLabelClassName}>
                            Tên tùy chọn
                            <input name="optionName" placeholder="Màu sắc, Size, Thương hiệu..." className={adminInputClassName} />
                          </label>
                          <label className={adminLabelClassName}>
                            Giá trị (phân cách bằng dấu phẩy)
                            <input name="values" placeholder="Hồng, Cam, Vàng" className={adminInputClassName} />
                          </label>
                        </ActionForm>
                      </div>

                      {assignedOptions.length > 0 && (
                        <div className="flex flex-col gap-2 border-t border-border pt-3">
                          <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            Biến thể
                          </h4>
                          <ActionForm
                            action={generateVariantsAction}
                            successMessage="Đã tạo biến thể."
                            submitLabel="Tạo biến thể"
                            className="flex flex-col gap-3"
                          >
                            <input type="hidden" name="productId" value={product.id} />
                            {assignedOptions.map((po) => {
                              const optName = optionNameById.get(po.variantOptionId) ?? '?';
                              const vals = valuesByOption.get(po.variantOptionId) ?? [];
                              return (
                                <fieldset key={po.id} className="flex flex-col gap-1.5">
                                  <legend className="text-xs font-medium text-muted-foreground">{optName}</legend>
                                  <div className="flex flex-wrap gap-2">
                                    {vals.map((v) => (
                                      <label key={v.id} className="flex items-center gap-1.5 text-xs">
                                        <input
                                          type="checkbox"
                                          name="selectedValues"
                                          value={v.id}
                                          defaultChecked
                                          className="accent-foreground"
                                        />
                                        {v.value}
                                      </label>
                                    ))}
                                  </div>
                                </fieldset>
                              );
                            })}
                            <label className={adminLabelClassName}>
                              Giá khởi điểm (₫)
                              <input
                                name="defaultPrice"
                                inputMode="numeric"
                                placeholder="100000"
                                className={`w-40 ${adminInputClassName}`}
                              />
                            </label>
                          </ActionForm>

                          {!simpleVariant && activeVariants.length > 0 && (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className="border-b border-border">
                                    <th className="py-1.5 pr-2 font-medium">Tổ hợp</th>
                                    <th className="py-1.5 pr-2 font-medium">SKU</th>
                                    <th className="py-1.5 pr-2 font-medium">Giá</th>
                                    <th className="py-1.5 pr-2 font-medium">Trạng thái</th>
                                    <th className="py-1.5 font-medium">Thao tác</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {activeVariants.map((variant) => (
                                    <tr
                                      key={variant.id}
                                      className="border-b border-border last:border-0"
                                    >
                                      <td className="py-1.5 pr-2 align-top">
                                        {formatCombination(variant, optionNameById, valueLabelById)}
                                      </td>
                                      <td colSpan={4} className="py-1.5">
                                        <ActionForm
                                          action={updateProductVariantAction}
                                          // A separate Server Action on a separate
                                          // resource (ProductVariant), so this is
                                          // NOT folded into Save product — it is
                                          // labelled for its own scope instead.
                                          submitLabel="Lưu biến thể"
                                          // Visible text stays "Lưu biến thể"; the
                                          // accessible name carries the row's
                                          // identity, so a screen reader listing
                                          // every button in this table does not
                                          // read one name N times. Built from the
                                          // same human-readable combination shown
                                          // in the adjacent cell — never an id.
                                          submitAriaLabel={`Lưu biến thể ${variantContextLabel(
                                            variant,
                                            optionNameById,
                                            valueLabelById,
                                          )}`}
                                          successMessage="Đã lưu biến thể."
                                          className="flex flex-wrap items-end gap-2"
                                        >
                                          <input
                                            type="hidden"
                                            name="productVariantId"
                                            value={variant.id}
                                          />
                                          <label className={adminLabelClassName}>
                                            SKU
                                            <input
                                              name="sku"
                                              defaultValue={variant.sku ?? ''}
                                              placeholder="(chưa có)"
                                              className={`w-32 ${adminInputClassName}`}
                                            />
                                          </label>
                                          <label className={adminLabelClassName}>
                                            Giá (₫)
                                            <input
                                              name="price"
                                              inputMode="numeric"
                                              defaultValue={String(variant.price)}
                                              className={`w-28 ${adminInputClassName}`}
                                            />
                                          </label>
                                          <span className="pb-1.5 text-muted-foreground">
                                            Đang bán
                                          </span>
                                        </ActionForm>
                                        <div className="mt-1">
                                          <StockControl
                                            productVariantId={variant.id}
                                            inventory={inventoryByVariant.get(variant.id)}
                                          />
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {archivedVariantsByProduct.get(product.id)?.length ? (
                            <details className="mt-1">
                              <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                                Biến thể đã lưu trữ (
                                {archivedVariantsByProduct.get(product.id)?.length})
                              </summary>
                              <div className="mt-1 overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-border">
                                      <th className="py-1.5 pr-2 font-medium">Tổ hợp</th>
                                      <th className="py-1.5 pr-2 font-medium">SKU</th>
                                      <th className="py-1.5 pr-2 font-medium">Giá</th>
                                      <th className="py-1.5 font-medium">Trạng thái</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {archivedVariantsByProduct.get(product.id)?.map((variant) => (
                                      <tr
                                        key={variant.id}
                                        className="border-b border-border text-muted-foreground last:border-0"
                                      >
                                        <td className="py-1.5 pr-2">
                                          {formatCombination(
                                            variant,
                                            optionNameById,
                                            valueLabelById,
                                          )}
                                        </td>
                                        <td className="py-1.5 pr-2">
                                          {variant.sku ?? '(chưa có)'}
                                        </td>
                                        <td className="py-1.5 pr-2">
                                          {variant.price.toLocaleString('vi-VN')} ₫
                                        </td>
                                        <td className="py-1.5">Đã lưu trữ</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </details>
                          ) : null}
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-6">
                      <div className={adminSubtleClassName}>
                        <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                          Kiểm tra nhanh
                        </h4>
                        <ul className="flex flex-col gap-1 text-sm">
                          {checklist.map((item) => (
                            <li key={item.label} className="flex items-center gap-2">
                              <span aria-hidden="true">{item.ok ? '✓' : '○'}</span>
                              <span className={item.ok ? '' : 'text-muted-foreground'}>
                                {item.label}
                              </span>
                            </li>
                          ))}
                          {outOfStockVariantCount > 0 && (
                            <li className="flex items-center gap-2 text-amber-700 dark:text-amber-500">
                              <span aria-hidden="true">!</span>
                              <span>
                                {outOfStockVariantCount === 1
                                  ? 'Có 1 biến thể hết hàng'
                                  : `Có ${outOfStockVariantCount} biến thể hết hàng`}
                              </span>
                            </li>
                          )}
                        </ul>
                      </div>

                      {(() => {
                        const discount = discountByProduct.get(product.id);
                        return (
                          <div className="flex flex-col gap-2 border-t border-border pt-3">
                            <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                              Giảm giá
                            </h4>
                            <p className="text-xs text-muted-foreground">
                              Mỗi sản phẩm chỉ có một giảm giá — lưu lại sẽ thay cái cũ, không cộng
                              dồn.
                            </p>
                            <ActionForm
                              action={upsertProductDiscountAction}
                              successMessage="Đã lưu giảm giá."
                              submitLabel={discount ? 'Lưu giảm giá' : 'Thêm giảm giá'}
                              className="flex flex-wrap items-end gap-2"
                            >
                              <input type="hidden" name="productId" value={product.id} />
                              <label className={adminLabelClassName}>
                                Loại
                                <select
                                  name="discountType"
                                  defaultValue={discount?.discountType ?? 'percentage'}
                                  className={`w-28 ${adminInputClassName}`}
                                >
                                  <option value="percentage">Giảm %</option>
                                  <option value="fixed_amount">Giảm ₫</option>
                                </select>
                              </label>
                              <label className={adminLabelClassName}>
                                Giá trị
                                <input
                                  name="discountValue"
                                  inputMode="numeric"
                                  placeholder={
                                    discount?.discountType === 'fixed_amount' ? '50000' : '10'
                                  }
                                  defaultValue={discount ? String(discount.discountValue) : ''}
                                  className={`w-24 ${adminInputClassName}`}
                                />
                              </label>
                              <div className="flex flex-col gap-1">
                                <span className="text-xs font-medium text-muted-foreground">
                                  Bắt đầu (không bắt buộc)
                                </span>
                                <DateTimePicker
                                  name="startsAt"
                                  defaultValue={discount?.startsAt ?? null}
                                  placeholder="Chưa đặt ngày bắt đầu"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="text-xs font-medium text-muted-foreground">
                                  Kết thúc (không bắt buộc)
                                </span>
                                <DateTimePicker
                                  name="endsAt"
                                  defaultValue={discount?.endsAt ?? null}
                                  placeholder="Chưa đặt ngày kết thúc"
                                />
                              </div>
                              <label className="flex items-center gap-2 pb-1.5 text-xs">
                                <input
                                  type="checkbox"
                                  name="enabled"
                                  defaultChecked={discount?.enabled ?? true}
                                />
                                Bật
                              </label>
                            </ActionForm>
                            {discount && (
                              // Destructive, so it follows the same pattern as
                              // option removal and value deletion: danger
                              // treatment plus a confirmation step. The action,
                              // its payload and its authorization are unchanged —
                              // only a gate in front of the submit.
                              <ConfirmActionForm
                                action={deleteProductDiscountAction}
                                submitLabel="Bỏ giảm giá"
                                variant="danger"
                                successMessage="Đã bỏ giảm giá."
                                confirmMessage="Bỏ giảm giá của sản phẩm này? Giảm giá sẽ ngừng áp dụng ngay, khách sẽ trả đúng giá gốc. Bạn vẫn có thể thêm giảm giá mới sau đó."
                              >
                                <input type="hidden" name="productId" value={product.id} />
                              </ConfirmActionForm>
                            )}
                          </div>
                        );
                      })()}

                      <div className="flex flex-col gap-2 border-t border-border pt-3">
                        <h4 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                          Vùng nguy hiểm
                        </h4>
                        <ConfirmActionForm
                          action={deleteProductAction}
                          submitLabel="Xóa sản phẩm"
                          variant="danger"
                          successMessage="Đã xóa sản phẩm."
                          confirmMessage={`Xóa "${product.name}"? Xóa vĩnh viễn sản phẩm này cùng biến thể, ảnh/video và tồn kho của nó. Sản phẩm đã từng được đặt hàng không thể xóa.`}
                        >
                          <input type="hidden" name="productId" value={product.id} />
                        </ConfirmActionForm>
                      </div>
                    </div>
                  </div>
                </details>
              </div>
            );
          })}
          {products.length === 0 &&
            (q || status || category || missingMedia ? (
              <EmptyState
                title="Không có sản phẩm khớp với bộ lọc này."
                reason="Thử bỏ bớt từ khóa tìm kiếm, hoặc đổi bộ lọc trạng thái/phân loại."
                action={{ label: 'Xem tất cả sản phẩm', href: '/tenant-admin/catalog' }}
              />
            ) : (
              <EmptyState
                title="Chưa có sản phẩm nào"
                reason="Thêm sản phẩm đầu tiên, hoặc nhập từ CSV để bắt đầu bán."
                action={{ label: 'Thêm sản phẩm', href: '/tenant-admin/products/new' }}
              />
            ))}
        </div>
      </section>
      {/* Variant options are store-wide settings, not the catalogue: they
          are configured occasionally and then used by every product, so
          they sit after the products and start collapsed instead of
          opening the page above the thing merchants came for. */}
      <details className={adminPanelClassName}>
        <summary className="cursor-pointer list-none marker:content-none">
          <span className="flex flex-col gap-1">
            <span className={adminPanelTitleClassName}>Tùy chọn biến thể</span>
            <span className="text-xs text-muted-foreground">
              Các loại tùy chọn dùng lại được (ví dụ: Màu, Size) cho mọi sản phẩm trong cửa hàng
              này.
            </span>
          </span>
        </summary>

        <ActionForm
          action={createVariantOptionAction}
          successMessage="Đã thêm tùy chọn."
          submitLabel="Thêm tùy chọn"
          className="flex max-w-md flex-col gap-3"
        >
          <label className={adminLabelClassName}>
            Tên tùy chọn
            <input name="name" placeholder="Màu" className={adminInputClassName} />
          </label>
        </ActionForm>

        <div className="flex flex-col gap-3">
          {variantOptions.map((option) => {
            const values = valuesByOption.get(option.id) ?? [];
            return (
              <div
                key={option.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-surface-muted p-3 text-sm"
              >
                <h3 className="font-medium">{option.name}</h3>
                <div className="flex flex-col gap-1">
                  {values.map((value) => (
                    <div
                      key={value.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5"
                    >
                      <span>{value.value}</span>
                      <ConfirmActionForm
                        action={deleteVariantOptionValueAction}
                        submitLabel="Xóa giá trị"
                        successMessage="Đã xóa giá trị."
                        confirmMessage="Xóa giá trị tùy chọn này? Biến thể sản phẩm được tạo từ nó cũng sẽ bị xóa. Không thể hoàn tác."
                        variant="danger"
                      >
                        <input type="hidden" name="variantOptionValueId" value={value.id} />
                      </ConfirmActionForm>
                    </div>
                  ))}
                  {values.length === 0 && (
                    <p className="text-xs text-muted-foreground">Chưa có giá trị nào.</p>
                  )}
                </div>
                {values.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-500">
                    Xóa một giá trị cũng xóa nó khỏi mọi biến thể sản phẩm đã dùng giá trị đó.
                  </p>
                )}
                <ActionForm
                  action={createVariantOptionValueAction}
                  successMessage="Đã thêm giá trị."
                  submitLabel="Thêm giá trị"
                  className="flex items-end gap-2"
                >
                  <input type="hidden" name="variantOptionId" value={option.id} />
                  <label className={adminLabelClassName}>
                    Giá trị
                    <input name="value" placeholder="Trắng" className={adminInputClassName} />
                  </label>
                </ActionForm>
              </div>
            );
          })}
          {variantOptions.length === 0 && (
            <EmptyState
              title="Chưa có tùy chọn biến thể nào"
              reason="Thêm một tùy chọn ở trên — ví dụ Màu hoặc Size — rồi thêm giá trị cho nó trước khi tạo biến thể sản phẩm từ đó."
            />
          )}
        </div>
      </details>
    </div>
  );
}
