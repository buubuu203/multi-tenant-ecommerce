import Link from 'next/link';
import type { OrderDetail } from '@/lib/order-detail';
import { actorLabel, eventTypeLabel, type OrderEventType } from '@/lib/order-events';
import { markManualPaymentReceivedAction, updateOrderStatusAction, saveOrderNoteAction } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { OrderStatusForm } from '../OrderStatusForm';
import { formatVnd, formatOrderDateTime } from '../format';
import { statusLabel } from '../StatusBadge';
import { DOCUMENT_TITLE } from '@/lib/order-print';
import {
  adminPanelClassName,
  adminButtonSecondaryClassName,
  adminPanelTitleClassName,
  adminHelpTextClassName,
  adminEyebrowClassName,
} from '../styles';

/**
 * Everything about one order below its title, used by the full page at
 * /tenant-admin/orders/[orderId].
 *
 * The wording here is load-bearing — several lines exist to stop a
 * reader inferring a shipment, a delivery or a settled payment that
 * this application cannot observe.
 */

const PAYMENT_METHOD_VI: Record<string, string> = {
  cod: 'Thanh toán khi nhận hàng (COD)',
  momo: 'MoMo',
  bank_transfer: 'Chuyển khoản ngân hàng',
  bank_transfer_manual: 'Chuyển khoản ngân hàng',
};

const ACTOR_VI: Record<string, string> = {
  'Store admin': 'Chủ cửa hàng',
  'Platform admin': 'Quản trị nền tảng',
  System: 'Hệ thống',
};

const EVENT_LABEL_VI: Record<string, string> = {
  'Order created': 'Đơn được tạo',
  'Status changed': 'Đổi trạng thái',
  'Payment updated': 'Cập nhật thanh toán',
  'Stock released': 'Hoàn lại tồn kho',
};

/** Summaries are stored as written at the time; older rows are English. */
function localizeSummary(summary: string): string {
  const placed = /^Order placed with (\d+) item\(s\) · (\S+?)(?: · voucher −(.+))?$/.exec(summary);
  if (placed) {
    const method = PAYMENT_METHOD_VI[placed[2]] ?? placed[2];
    return `${placed[1]} sản phẩm · ${method.toLowerCase()}${placed[3] ? ` · mã giảm −${placed[3]}` : ''}`;
  }
  const status = /^Status changed from (\w+) to (\w+)$/.exec(summary);
  if (status)
    return `Đổi trạng thái từ ${statusLabel(status[1]).toLowerCase()} sang ${statusLabel(status[2]).toLowerCase()}`;
  const released = /^Released reserved stock for (\d+) item\(s\) after cancellation$/.exec(summary);
  if (released) return `Đã hoàn lại tồn kho giữ chỗ cho ${released[1]} sản phẩm sau khi hủy đơn`;
  return summary;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
      <dt className="shrink-0 text-muted-foreground sm:w-40">{label}</dt>
      <dd className="min-w-0 font-medium break-words">{children}</dd>
    </div>
  );
}

export function OrderDetailView({
  order,
  twoColumn = false,
}: {
  order: OrderDetail;
  /** Full page: left = what was ordered and what happened, right = who/where/how paid. */
  twoColumn?: boolean;
}) {
  const canTransition = order.status === 'pending';
  const canConfirmTransfer =
    order.payment?.provider === 'bank_transfer_manual' && order.payment.status === 'pending';

  return (
    <>
      {(canTransition || canConfirmTransfer) && (
        <section aria-labelledby="actions" className={adminPanelClassName}>
          <h3 id="actions" className={adminPanelTitleClassName}>
            Thao tác
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {canConfirmTransfer && (
              <ActionForm
                action={markManualPaymentReceivedAction}
                submitLabel="Đánh dấu đã nhận tiền"
                successMessage="Đã đánh dấu thanh toán nhận được."
                className="inline-flex"
              >
                <input type="hidden" name="orderId" value={order.id} />
              </ActionForm>
            )}
            {canTransition && (
              <>
                <OrderStatusForm
                  action={updateOrderStatusAction}
                  orderId={order.id}
                  nextStatus="fulfilled"
                  label="Đánh dấu hoàn tất"
                />
                <OrderStatusForm
                  action={updateOrderStatusAction}
                  orderId={order.id}
                  nextStatus="cancelled"
                  label="Hủy đơn"
                />
              </>
            )}
          </div>
        </section>
      )}

      <div
        className={
          twoColumn
            ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'
            : 'contents'
        }
      >
        <div className={twoColumn ? 'flex min-w-0 flex-col gap-4' : 'contents'}>
          <section aria-labelledby="items" className={adminPanelClassName}>
            <h3 id="items" className={adminPanelTitleClassName}>
              Sản phẩm
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Sản phẩm trong đơn này</caption>
                <thead>
                  <tr className="border-b border-border text-left">
                    <th scope="col" className="py-1.5 font-medium">
                      Sản phẩm
                    </th>
                    <th
                      scope="col"
                      className="py-1.5 pl-4 text-right font-medium whitespace-nowrap"
                    >
                      SL
                    </th>
                    <th
                      scope="col"
                      className="py-1.5 pl-4 text-right font-medium whitespace-nowrap"
                    >
                      Đơn giá
                    </th>
                    <th
                      scope="col"
                      className="py-1.5 pl-4 text-right font-medium whitespace-nowrap"
                    >
                      Thành tiền
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {order.items.map((line, index) => (
                    <tr key={index}>
                      <th scope="row" className="py-2 pr-3 text-left font-normal">
                        <div className="flex items-center gap-3">
                          <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-muted">
                            {line.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- deliberate: no image-optimization infra
                              <img
                                src={line.imageUrl}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </span>
                          <div className="min-w-0">
                            {/* The link the list never had: straight to the product. */}
                            <Link
                              href={`/tenant-admin/catalog?product=${line.productId}`}
                              className="font-medium break-words underline"
                            >
                              {line.productName}
                            </Link>
                            {line.combinationLabel && (
                              <span className="block text-xs text-muted-foreground">
                                {line.combinationLabel}
                              </span>
                            )}
                            {line.sku && (
                              <span className="block font-mono text-xs text-muted-foreground">
                                {line.sku}
                              </span>
                            )}
                          </div>
                        </div>
                      </th>
                      <td className="py-2 pl-4 text-right whitespace-nowrap tabular-nums">
                        {line.quantity}
                      </td>
                      <td className="py-2 pl-4 text-right whitespace-nowrap tabular-nums">
                        {formatVnd(line.unitPrice)}
                      </td>
                      <td className="py-2 pl-4 text-right whitespace-nowrap tabular-nums">
                        {formatVnd(line.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-border">
                  <tr>
                    <th scope="row" colSpan={3} className="py-1.5 text-right font-normal">
                      Tạm tính
                    </th>
                    <td className="py-1.5 pl-4 text-right whitespace-nowrap tabular-nums">
                      {formatVnd(order.totals.subtotal)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" colSpan={3} className="py-1.5 text-right font-normal">
                      Vận chuyển
                    </th>
                    <td className="py-1.5 pl-4 text-right whitespace-nowrap tabular-nums">
                      {formatVnd(order.totals.shipping)}
                    </td>
                  </tr>
                  {order.voucher && (
                    <tr>
                      <th
                        scope="row"
                        colSpan={3}
                        className="py-1.5 text-right font-normal text-green-700 dark:text-green-400"
                      >
                        {order.voucher.code ? `Giảm giá (${order.voucher.code})` : 'Giảm giá'}
                      </th>
                      <td className="py-1.5 text-right tabular-nums text-green-700 dark:text-green-400">
                        −{formatVnd(order.voucher.discount)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <th scope="row" colSpan={3} className="py-1.5 text-right font-semibold">
                      Tổng cộng
                    </th>
                    <td className="py-1.5 pl-4 text-right font-semibold whitespace-nowrap tabular-nums">
                      {formatVnd(order.totals.total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <section aria-labelledby="timeline" className={adminPanelClassName}>
            <h3 id="timeline" className={adminPanelTitleClassName}>
              Lịch sử
            </h3>
            {order.timeline.length === 0 ? (
              <p className={adminHelpTextClassName}>
                Chưa có hoạt động nào được ghi nhận cho đơn này.
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                {order.timeline.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-0.5 border-l-2 border-border pl-3"
                  >
                    <p className={adminEyebrowClassName}>
                      {(() => {
                        const label = eventTypeLabel(entry.type as OrderEventType);
                        return EVENT_LABEL_VI[label] ?? label;
                      })()}
                    </p>
                    <p className="text-sm break-words">{localizeSummary(entry.summary)}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatOrderDateTime(entry.createdAt)} ·{' '}
                      {ACTOR_VI[actorLabel(entry.actorType)] ?? actorLabel(entry.actorType)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
        <div className={twoColumn ? 'flex min-w-0 flex-col gap-4' : 'contents'}>
          {/* Who and where, in ONE card. They were two, which left the
          customer column half empty while the address column wrapped a
          street onto three lines. They are also one question in
          practice: who is this going to, and to what address. */}
          <section aria-labelledby="recipient" className={adminPanelClassName}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 id="recipient" className={adminPanelTitleClassName}>
                Người nhận
              </h3>
              <Link
                href={`/tenant-admin/customers/${order.customer.id}`}
                className={`${adminHelpTextClassName} underline`}
              >
                Xem lịch sử khách hàng này
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                <p className="font-medium break-words">{order.customer.name}</p>
                <p className="break-all text-muted-foreground">{order.customer.email}</p>
                <p className="text-muted-foreground">{order.customer.phone}</p>
              </div>

              {/* An address is one block of text, not five labelled rows.
              Labelling each line made a street address read as a form
              and pushed it into three wrapped lines inside a narrow
              column. */}
              <address className="flex min-w-0 flex-col gap-0.5 text-sm not-italic">
                <span className="break-words">{order.shipping.address}</span>
                <span className="break-words text-muted-foreground">
                  {[order.shipping.ward, order.shipping.district].filter(Boolean).join(', ')}
                </span>
                <span className="break-words text-muted-foreground">{order.shipping.city}</span>
              </address>
            </div>

            {/* Shipping method and its cost together. The method used to sit
            here and the fee in the totals table, so neither place
            answered "how is it going and what did that cost". */}
            <dl className="flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-3 text-sm">
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Vận chuyển</dt>
                <dd className="font-medium">
                  {order.shipping.methodName ?? 'chưa ghi nhận'} ·{' '}
                  {formatVnd(order.shipping.amount)}
                </dd>
              </div>
            </dl>

            {order.shipping.note && (
              <p className="rounded-md bg-surface-muted p-3 text-sm break-words">
                <span className="text-muted-foreground">Ghi chú của khách: </span>
                {order.shipping.note}
              </p>
            )}
          </section>

          <section aria-labelledby="payment" className={adminPanelClassName}>
            <h3 id="payment" className={adminPanelTitleClassName}>
              Thanh toán
            </h3>
            {order.payment ? (
              <dl className="flex flex-col gap-2 text-sm">
                <Row label="Phương thức">
                  {PAYMENT_METHOD_VI[order.paymentMethod] ?? order.paymentMethod}
                </Row>
                {/* Status and the order total are already in the header and
                the totals table. Repeating them here filled the card
                with things the reader had just passed. What is left is
                what only this card can say. */}
                {order.payment.amount !== order.totals.total && (
                  // Shown ONLY when it disagrees with the order total, which
                  // is a real discrepancy worth surfacing rather than a
                  // second copy of a number already on the page.
                  <Row label="Số tiền đã thu">
                    {formatVnd(order.payment.amount)}{' '}
                    <span className="font-normal text-amber-700 dark:text-amber-500">
                      — khác với tổng đơn là {formatVnd(order.totals.total)}
                    </span>
                  </Row>
                )}
                {order.payment.expiresAt && (
                  <Row label="Hết hạn">{formatOrderDateTime(order.payment.expiresAt)}</Row>
                )}
                {order.payment.failureReason && (
                  <Row label="Lý do">{order.payment.failureReason}</Row>
                )}
              </dl>
            ) : (
              <p className={adminHelpTextClassName}>
                Không có bản ghi thanh toán. Đơn này có từ trước khi hệ thống thanh toán hiện tại ra
                đời.
              </p>
            )}
          </section>

          {/* Board 28: two DOCUMENTS now, not three — PRINT_DOCUMENTS still has
          three query values ('packing-slip' and 'shipping-note' both keep
          working, per the brief's "route cũ vẫn chạy"), but showing both
          here would be two identical-looking buttons for what is now one
          merged document. 'packing-slip' is the canonical link; the old
          'shipping-note' value stays reachable by URL only. Links, not
          forms: printing mutates nothing. Each carries which document AND
          which order, because "In" alone tells a screen-reader user
          neither. */}
          <section aria-labelledby="admin-note" className={adminPanelClassName}>
            <h3 id="admin-note" className={adminPanelTitleClassName}>
              Ghi chú nội bộ
            </h3>
            <ActionForm action={saveOrderNoteAction} submitLabel="Lưu ghi chú" className="flex flex-col gap-2">
              <input type="hidden" name="orderId" value={order.id} />
              <textarea
                name="adminNote"
                rows={3}
                defaultValue={order.adminNote ?? ''}
                placeholder="Thêm ghi chú nội bộ cho đơn hàng này..."
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-foreground/20"
                style={{ resize: 'vertical' }}
              />
            </ActionForm>
          </section>

          <section aria-labelledby="print" className={adminPanelClassName}>
            <h3 id="print" className={adminPanelTitleClassName}>
              In chứng từ
            </h3>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {(['order-summary', 'packing-slip', 'shipping-label'] as const).map((documentType) => (
                <Link
                  key={documentType}
                  href={`/tenant-admin/orders/${order.id}/print?document=${documentType}`}
                  aria-label={`In ${DOCUMENT_TITLE[documentType].toLowerCase()} cho đơn ${order.id}`}
                  className={`${adminButtonSecondaryClassName} min-h-11 justify-center sm:w-auto lg:min-h-9`}
                >
                  {DOCUMENT_TITLE[documentType]}
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
