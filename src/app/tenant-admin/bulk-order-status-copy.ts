// Confirmation copy for the BULK order status action, kept out of the
// component so the wording and the count arithmetic are unit-testable
// without a DOM — the same reason platform-admin/tenant-status-copy.ts
// exists for the tenant status form.
//
// Why this needed to exist at all: the bulk form previously submitted with
// no confirmation, so one click could irreversibly fulfil or cancel many
// orders at once — consuming or releasing inventory across all of them —
// while doing the same thing to a SINGLE order required confirming. The
// bulk path was the more dangerous of the two and the only unguarded one.

export type BulkOrderStatus = 'fulfilled' | 'cancelled';

export function isBulkOrderStatus(value: unknown): value is BulkOrderStatus {
  return value === 'fulfilled' || value === 'cancelled';
}

/** Shown when the operator submits with nothing ticked. */
export const NO_SELECTION_ERROR = 'Chọn ít nhất một đơn trước.';

/**
 * Board 10/28: ORDER_STATUS_TRANSITIONS (order-mutations.ts) only allows
 * pending -> fulfilled and pending -> cancelled — both terminal, neither
 * reversible, and nothing transitions OUT of fulfilled or cancelled. So
 * "pending" is the only status either bulk action can validly apply to;
 * this is the same rule the server already enforces, surfaced here so the
 * UI can say so BEFORE a submit the server would reject per-row anyway.
 */
export function isValidForBulkAction(status: string): boolean {
  return status === 'pending';
}

/** Why the bulk buttons are disabled, when the selection includes a
 * non-pending order — read by both action buttons' shared helper text. */
export function bulkActionBlockedReason(invalidCount: number): string {
  const noun = invalidCount === 1 ? 'đơn' : 'đơn';
  return `${invalidCount} ${noun} đã chọn không ở trạng thái chờ xử lý — bỏ chọn ${invalidCount === 1 ? 'đơn đó' : 'các đơn đó'} trước khi xử lý hàng loạt.`;
}

/**
 * The confirm() text for a bulk transition.
 *
 * Deliberately names the COUNT: the whole hazard of this control is that
 * it acts on an unseen number of rows, so "3 đơn" is the single most
 * important word in the sentence.
 *
 * The consequence clause mirrors the single-order wording in
 * OrderStatusForm so the two paths read consistently: fulfilment consumes
 * reserved stock, cancellation releases it, and neither can be undone —
 * ORDER_STATUS_TRANSITIONS offers no route back to pending.
 */
export function bulkOrderStatusConfirmMessage(status: BulkOrderStatus, count: number): string {
  if (status === 'fulfilled') {
    return `Đánh dấu ${count} đơn là đã hoàn tất? Thao tác này trừ kho đã giữ chỗ của các đơn này và không thể hoàn tác.`;
  }
  return `Hủy ${count} đơn? Thao tác này trả lại kho đã giữ chỗ của các đơn này và không thể hoàn tác.`;
}
