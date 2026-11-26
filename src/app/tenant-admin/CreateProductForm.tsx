'use client';

import { useState } from 'react';
import { ActionForm } from '@/components/ActionForm';
import { ProductMediaGallery } from './ProductMediaGallery';
import { DescriptionEditor } from './DescriptionEditor';
import { FieldHint } from './FieldHint';
import { createProductAction } from './actions';
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABELS } from './product-status';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import {
  productInputClassName,
  productLabelClassName,
  productFieldGroupClassName,
  productSectionHeadingClassName,
} from './styles';

// Step 50 (revised): now rendered on its own page
// (/tenant-admin/products/new) rather than inline on the dashboard, so it
// can afford the more spacious, grouped-by-section layout below — holds
// client state for whether ProductMediaGallery has an upload still in
// flight, used to disable ActionForm's Save button. Without this,
// submitting while an upload is pending sends the local `blob:` preview
// URL instead of the real Blob URL (validateMedia() now also rejects that
// server-side, but blocking submission here means the admin never sees
// the round-trip error at all).
//
// Board 31 asks for FieldHint on giá/SKU/tồn kho/trọng lượng, plus a
// per-product discount block, right in this form. createProductAction only
// ever accepted name/price/weightGrams/status/description/categoryId/media
// — adding real SKU, stock or discount INPUTS here would mean this form
// submits fields the action silently cannot use, or changing the create
// transaction to accept them (business logic, out of this revamp's scope
// — see OPEN_QUESTIONS.md). So: a real FieldHint on the two fields that
// already exist (price, weight), and a plain, honest note — not a fake
// field — pointing at where SKU/stock/variants/discount are actually set:
// the product edit page, immediately after this one creates the product.
export function CreateProductForm({
  categories,
}: {
  categories: { id: string; name: string }[];
}) {
  const [uploading, setUploading] = useState(false);
  const dict = useDictionary();

  return (
    <ActionForm
      action={createProductAction}
      submitLabel="Thêm sản phẩm"
      successMessage="Đã tạo sản phẩm."
      className="flex max-w-3xl flex-col gap-6 pb-4"
      disabled={uploading}
      stickyFooter
      footerNote={uploading ? 'Còn file đang tải' : undefined}
    >
      <div className={productFieldGroupClassName}>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Danh mục
          </p>
          <h2 className={productSectionHeadingClassName}>Thông tin cơ bản</h2>
        </div>
        <label className={productLabelClassName}>
          Tên sản phẩm
          <input name="name" className={productInputClassName} />
        </label>
        <label className={productLabelClassName}>
          Giá bán (₫)
          <input name="price" inputMode="numeric" className={productInputClassName} />
          <FieldHint>Giá niêm yết, chưa trừ giảm giá.</FieldHint>
        </label>
        <label className={productLabelClassName}>
          {dict.products.weightInputLabel}
          <input
            name="weightGrams"
            type="number"
            min="1"
            step="1"
            required
            className={productInputClassName}
          />
          <FieldHint>{dict.products.weightInputHint}</FieldHint>
        </label>
        <label className={productLabelClassName}>
          Phân loại
          <select name="categoryId" defaultValue="" className={productInputClassName}>
            <option value="">Chưa phân loại</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        {/* Not real inputs — see the file's own doc comment for why SKU,
            stock and discount are not fields on THIS form. */}
        <div className="flex flex-col gap-1 rounded-lg bg-surface-muted p-3 text-xs text-muted-foreground">
          <p>
            <strong className="font-medium text-foreground">SKU, tồn kho và biến thể</strong> được
            thêm ngay sau khi tạo xong, ở trang sửa sản phẩm — tạo xong là chuyển tới đó luôn.
          </p>
        </div>
      </div>

      <div className={productFieldGroupClassName}>
        <h2 className={productSectionHeadingClassName}>Giảm giá theo sản phẩm</h2>
        <div className="flex flex-col gap-1 rounded-lg bg-surface-muted p-3 text-xs text-muted-foreground">
          <p>
            Chưa cấu hình được ở bước tạo — thêm giảm giá sau khi tạo xong, ở trang sửa sản phẩm.
            Mã giảm giá theo đơn (voucher) nằm ở trang Khuyến mãi, không liên quan tới đây.
          </p>
        </div>
      </div>

      <div className={productFieldGroupClassName}>
        <h2 className={productSectionHeadingClassName}>Mô tả</h2>
        <label className={productLabelClassName}>
          Không bắt buộc — hỗ trợ định dạng Markdown
          <DescriptionEditor />
        </label>
      </div>

      <div className={productFieldGroupClassName}>
        {/* No section <h2> here — ProductMediaGallery carries its own
            heading ("Ảnh và video sản phẩm") now that it is translated,
            and a second, near-identical Vietnamese heading stacked
            directly above it read as a duplicated section (board 31 QA,
            caught in this pass's own screenshot review). Catalog's
            per-product editor already relies on that same internal
            heading with no outer one either. */}
        <ProductMediaGallery onUploadingChange={setUploading} />
        {uploading && (
          <p className="text-sm text-muted-foreground">Đang chờ ảnh/video tải lên xong…</p>
        )}
      </div>

      <div className={productFieldGroupClassName}>
        <h2 className={productSectionHeadingClassName}>Trạng thái</h2>
        <label className={productLabelClassName}>
          Hiển thị
          <select name="status" defaultValue="draft" className={productInputClassName}>
            {PRODUCT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {PRODUCT_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </ActionForm>
  );
}
