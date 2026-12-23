'use client';

import { useRef, useState } from 'react';
import { useActionState } from 'react';
import { showToast } from '@/components/Toast';
import { deleteProductsAction } from './actions';
import { ConfirmDialog } from './ConfirmDialog';

/**
 * Shared between this file and the Server Component catalog page: each
 * product's checkbox lives OUTSIDE this form's own DOM subtree (next to
 * that product's own per-row forms, which cannot nest inside this one),
 * and associates itself via the standard HTML `form` attribute instead.
 */
export const BULK_DELETE_PRODUCTS_FORM_ID = 'bulk-delete-products';

/**
 * The submit button and confirmation for batch product deletion — board
 * 30: a real ConfirmDialog (impact / reversible / a lighter alternative)
 * instead of window.confirm().
 *
 * "Chuyển sang Lưu trữ" is shown because the design calls for it, but it
 * is deliberately NOT wired to a real mutation. Two independent reasons,
 * confirmed by reading the schema and the action, not assumed:
 *  1. `ProductStatus` (prisma/schema.prisma) is only `draft | active` —
 *     "archived" is not a valid Product status at all (it exists only on
 *     ProductVariantStatus, a different enum on a different model). Any
 *     real bulk-archive would need a migration adding that value, which
 *     is a schema change — explicitly out of this revamp's scope.
 *  2. Even if the enum allowed it, updateProductAction (the only existing
 *     per-product update) always submits name/price/weightGrams together
 *     with status — calling it with just an id and a status would post
 *     empty strings for the others and risk silently blanking a real
 *     product's name and price.
 * See OPEN_QUESTIONS.md. So the button is real and explains itself rather
 * than either silently doing nothing or risking real data.
 */
export function BulkDeleteProductsForm() {
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(deleteProductsAction, null);
  const bypassRef = useRef(false);

  function selectedCount(): number {
    // Called during render for the dialog title, which also runs on the server.
    if (typeof document === 'undefined') return 0;
    const form = document.getElementById(BULK_DELETE_PRODUCTS_FORM_ID);
    if (!(form instanceof HTMLFormElement)) return 0;
    return new FormData(form).getAll('productIds').filter((id) => String(id).trim()).length;
  }

  return (
    <>
      <form
        id={BULK_DELETE_PRODUCTS_FORM_ID}
        ref={formRef}
        action={formAction}
        onSubmit={(event) => {
          if (bypassRef.current) {
            bypassRef.current = false;
            return;
          }
          event.preventDefault();
          if (selectedCount() === 0) {
            showToast('Chọn ít nhất một sản phẩm bên dưới trước.', 'error');
            return;
          }
          setOpen(true);
        }}
        className="contents"
      >
        <button
          type="submit"
          disabled={pending}
          className="rounded-md border border-red-300 px-3.5 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
        >
          {pending ? 'Đang xóa…' : 'Xóa đã chọn'}
        </button>
        {state && !state.success && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
      </form>

      <ConfirmDialog
        open={open}
        title={`Xóa ${selectedCount()} sản phẩm đã chọn?`}
        impact="Sản phẩm biến khỏi cửa hàng và danh mục, gồm cả biến thể, ảnh/video và tồn kho của chúng. Đơn đã đặt vẫn giữ nguyên tên và giá lúc đặt. Nếu một trong các sản phẩm đã chọn từng được đặt hàng, CẢ LÔ bị chặn — không gì bị xóa."
        reversible="Không thể hoàn tác."
        lighterAction={{
          label: 'Chuyển sang Lưu trữ',
          onClick: () => {
            setOpen(false);
            showToast(
              'Lưu trữ sản phẩm chưa tồn tại trong hệ thống — cần bổ sung ở cơ sở dữ liệu, ngoài phạm vi đợt chỉnh sửa giao diện này. Hãy chọn Xóa vĩnh viễn hoặc Hủy.',
              'error',
            );
          },
        }}
        confirmLabel="Xóa vĩnh viễn"
        cancelLabel="Hủy"
        pending={pending}
        onConfirm={() => {
          setOpen(false);
          bypassRef.current = true;
          formRef.current?.requestSubmit();
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
