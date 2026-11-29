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

  const cardClass = 'admin-glass flex flex-col gap-4 p-5 sm:p-6';
  const cardTitleClass = 'text-[22px] font-semibold tracking-tight';
  const noteClass = 'rounded-2xl bg-surface-muted p-3.5 text-sm text-muted-foreground';

  return (
    <ActionForm
      action={createProductAction}
      submitLabel="Thêm sản phẩm"
      successMessage="Đã tạo sản phẩm."
      className="flex flex-col gap-5 pb-4"
      disabled={uploading}
      stickyFooter
      footerNote={uploading ? 'Còn file đang tải' : undefined}
    >
      <section className={cardClass} aria-labelledby="create-basic">
        <h2 id="create-basic" className={cardTitleClass}>
          Thông tin cơ bản
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className={`${productLabelClassName} lg:col-span-2`}>
            Tên sản phẩm
            <input name="name" placeholder="Giá treo tường 3D" className={productInputClassName} />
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
          <label className={productLabelClassName}>
            Trạng thái
            <select name="status" defaultValue="draft" className={productInputClassName}>
              {PRODUCT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PRODUCT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
            <FieldHint>Nháp: không hiện ở cửa hàng · Đang bán · Lưu trữ</FieldHint>
          </label>
          <label className={productLabelClassName}>
            Giá bán (₫)
            <input
              name="price"
              inputMode="numeric"
              placeholder="180000"
              className={productInputClassName}
            />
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
              placeholder="320"
              className={productInputClassName}
            />
            <FieldHint>{dict.products.weightInputHint}</FieldHint>
          </label>
          {/* Not real inputs — see the file's own doc comment for why SKU
              and stock are not fields on THIS form. */}
          <p className={`${noteClass} sm:col-span-2`}>
            <strong className="font-medium text-foreground">SKU và tồn kho</strong> được nhập ngay
            sau khi tạo xong, ở trang sửa sản phẩm — tạo xong là chuyển tới đó luôn.
          </p>
        </div>
      </section>

      <section className={cardClass} aria-labelledby="create-media">
        {/* ProductMediaGallery carries its own heading ("Ảnh và video sản
            phẩm"); a second outer heading would duplicate it. */}
        <ProductMediaGallery onUploadingChange={setUploading} />
        {uploading && (
          <p className="text-sm text-muted-foreground">Đang chờ ảnh/video tải lên xong…</p>
        )}
      </section>

      <section className={cardClass} aria-labelledby="create-variants">
        <div>
          <h2 id="create-variants" className={cardTitleClass}>
            Biến thể
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Thêm tùy chọn (màu, size…) rồi tạo biến thể ở trang sửa sản phẩm, ngay sau khi tạo
            xong. Mỗi biến thể có SKU, giá, tồn kho riêng.
          </p>
        </div>
      </section>

      <section className={cardClass} aria-labelledby="create-discount">
        <div>
          <h2 id="create-discount" className={cardTitleClass}>
            Giảm giá theo sản phẩm
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cấu hình giảm giá ở trang sửa sản phẩm sau khi tạo xong. Mã giảm giá theo đơn
            (voucher) nằm ở trang Khuyến mãi, không liên quan tới đây.
          </p>
        </div>
      </section>

      <section className={cardClass} aria-labelledby="create-desc">
        <div>
          <h2 id="create-desc" className={cardTitleClass}>
            Mô tả
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Không bắt buộc — soạn thảo có định dạng Markdown. Khách thấy y như bạn soạn.
          </p>
        </div>
        <DescriptionEditor />
      </section>
    </ActionForm>
  );
}
