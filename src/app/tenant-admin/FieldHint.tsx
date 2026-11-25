import type { ReactNode } from 'react';

/**
 * The text under a field that states a limit, or — in the error variant —
 * why a value is rejected and what to do about it (board 27, section 2:
 * "Gợi ý cạnh ô nhập").
 *
 * Two ways to use it:
 *  - `<FieldHint>Dùng để tính phí giao, cân lại sản phẩm nếu chưa chắc.</FieldHint>`
 *    for an ordinary limit/explanation, in the same tone as the `xh`
 *    helper lines throughout the design boards.
 *  - `<FieldHint tone="error" reason="..." fix="...">` for a rejected
 *    value — rendered as one sentence, reason then fix, which is how
 *    every error hint in the design canvas is actually written (e.g.
 *    "Trùng SKU với dòng 7. Mỗi SKU chỉ xuất hiện một lần."). Plain
 *    `children` still works with `tone="error"` for a caller that
 *    already composed the sentence itself.
 *
 * Not a live region by itself: a hint that is present from first render
 * (most of them) must not interrupt a screen reader on page load, so only
 * the error tone carries `role="alert"` — matching the convention already
 * used for rejected rows in ImportProductsForm and failed actions in
 * ConfirmActionForm, so a field-level error reads the same way those do.
 */
export function FieldHint({
  tone = 'default',
  reason,
  fix,
  children,
  id,
}: {
  tone?: 'default' | 'error';
  /** Error tone only: why the value was rejected. */
  reason?: ReactNode;
  /** Error tone only: what to do about it. */
  fix?: ReactNode;
  children?: ReactNode;
  id?: string;
}) {
  const content = reason != null || fix != null ? (
    <>
      {reason}
      {reason != null && fix != null ? ' ' : null}
      {fix}
    </>
  ) : (
    children
  );

  if (tone === 'error') {
    return (
      <p id={id} role="alert" className="text-xs text-red-600 dark:text-red-400">
        {content}
      </p>
    );
  }

  return (
    <p id={id} className="text-xs text-muted-foreground">
      {content}
    </p>
  );
}
