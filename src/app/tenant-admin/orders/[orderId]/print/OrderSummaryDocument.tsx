import { formatVnd } from '../../../format';
import { statusLabel } from '../../../StatusBadge';

const PAYMENT_METHOD_VI: Record<string, string> = {
  cod: 'Thanh toán khi nhận hàng (COD)',
  bank_transfer: 'Chuyển khoản ngân hàng',
  momo: 'MoMo',
};
import type { PrintableOrder } from '@/lib/order-print';
import { DocumentHeader, RecipientBlock, documentSheetClassName } from './DocumentChrome';

/**
 * Phiếu tóm tắt đơn — an operational sales document.
 *
 * Explicitly NOT a VAT or electronic tax invoice, and it says so on the
 * page so a merchant cannot hand it to a customer believing otherwise.
 */
export function OrderSummaryDocument({ order }: { order: PrintableOrder }) {
  return (
    <article className={documentSheetClassName} aria-label="Phiếu tóm tắt đơn">
      <DocumentHeader order={order} documentTitle="Phiếu tóm tắt đơn" />

      <div className="grid gap-5 sm:grid-cols-2">
        <RecipientBlock order={order} />
        <section aria-labelledby="order-state" className="flex flex-col gap-1">
          <h2 id="order-state" className="text-xs font-semibold tracking-wide uppercase">
            Đơn hàng
          </h2>
          {/* Words, not colour: this prints in monochrome. */}
          <p>
            <span className="text-muted-foreground">Trạng thái: </span>
            <span className="font-medium">{statusLabel(order.status)}</span>
          </p>
          <p>
            <span className="text-muted-foreground">Phương thức thanh toán: </span>
            <span className="font-medium">{PAYMENT_METHOD_VI[order.paymentMethod] ?? order.paymentMethod}</span>
          </p>
          <p>
            <span className="text-muted-foreground">Trạng thái thanh toán: </span>
            <span className="font-medium">{order.paymentStatus ? statusLabel(order.paymentStatus) : 'chưa ghi nhận'}</span>
          </p>
          {order.shipping.methodName && (
            <p>
              <span className="text-muted-foreground">Vận chuyển: </span>
              <span className="font-medium">{order.shipping.methodName}</span>
            </p>
          )}
          {order.customer.email && (
            <p className="break-all">
              <span className="text-muted-foreground">Email: </span>
              {order.customer.email}
            </p>
          )}
        </section>
      </div>

      {/* Five columns (Sản phẩm/SKU/SL/Đơn giá/Thành tiền) can get tight at
          a 390px screen width before printing — overflow-x-auto matches
          OrderDetailView's own item table, so the page scrolls the table
          alone instead of the whole sheet overflowing horizontally. */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-foreground">
              <th scope="col" className="py-1.5 pr-2 font-semibold">
                Sản phẩm
              </th>
              <th scope="col" className="py-1.5 pr-2 font-semibold">
                SKU
              </th>
              <th scope="col" className="py-1.5 pr-2 text-right font-semibold">
                SL
              </th>
              <th scope="col" className="py-1.5 pr-2 text-right font-semibold">
                Đơn giá
              </th>
              <th scope="col" className="py-1.5 text-right font-semibold">
                Thành tiền
              </th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, index) => (
              <tr key={index} className="order-print-row border-b border-border">
                <td className="py-1.5 pr-2 align-top break-words">
                  <span className="font-medium">{item.productName}</span>
                  {item.combinationLabel && (
                    <span className="block text-muted-foreground">{item.combinationLabel}</span>
                  )}
                </td>
                <td className="py-1.5 pr-2 align-top font-mono break-all">{item.sku ?? '—'}</td>
                <td className="py-1.5 pr-2 text-right align-top tabular-nums">{item.quantity}</td>
                <td className="py-1.5 pr-2 text-right align-top tabular-nums">
                  {formatVnd(item.unitPrice)}
                </td>
                <td className="py-1.5 text-right align-top tabular-nums">
                  {formatVnd(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals stay together across a page break. */}
      <section aria-labelledby="totals" className="order-print-totals ml-auto w-full sm:w-72">
        <h2 id="totals" className="sr-only">
          Tổng cộng
        </h2>
        <dl className="flex flex-col gap-1 text-xs">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Tạm tính</dt>
            <dd className="tabular-nums">{formatVnd(order.totals.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Phí giao hàng</dt>
            <dd className="tabular-nums">{formatVnd(order.totals.shipping)}</dd>
          </div>
          {order.voucher && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{order.voucher.code ? `Mã giảm giá (${order.voucher.code})` : 'Giảm giá'}</dt>
              <dd className="tabular-nums">−{formatVnd(order.voucher.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4 border-t border-foreground pt-1 text-sm font-semibold">
            <dt>Tổng ({order.totals.currency})</dt>
            <dd className="tabular-nums">{formatVnd(order.totals.total)}</dd>
          </div>
        </dl>
      </section>

      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        Đây không phải hoá đơn điện tử/hoá đơn VAT.
      </p>
    </article>
  );
}
