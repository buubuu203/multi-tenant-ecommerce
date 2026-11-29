import { formatVnd } from '../../../format';
import type { PrintableOrder } from '@/lib/order-print';
import { formatPlacedAt } from './DocumentChrome';
import { formatAddress } from '@/lib/order-print';
import { documentSheetClassName } from './DocumentChrome';

/**
 * Phiếu giao và đóng gói — board 28's merge of the previous Packing slip +
 * Shipping note into one sheet: a merchant picks, packs AND hands off from
 * the same page, instead of printing two documents that said half of the
 * same thing each.
 *
 * Still not a carrier label: no tracking number, no barcode, no carrier
 * name, no delivery/pickup status — the schema has none of these and no
 * carrier integration exists, so inventing any of them would be printing a
 * number that proves nothing (docs/notifications.md's "no delivery
 * evidence" principle). No prices are shown either — the person packing
 * and the courier handling the box do not need them, and a sheet that
 * travels inside or on the parcel is one more place money can be read by
 * the wrong eyes; "Phiếu tóm tắt đơn" is the document that carries them.
 */
export function PackingAndShippingDocument({ order }: { order: PrintableOrder }) {
  const hasCod = order.codAmount !== null;

  return (
    <article className={documentSheetClassName} aria-label="Phiếu giao và đóng gói">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-foreground pb-3">
        <div className="flex min-w-0 items-center gap-3">
          {order.store.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- deliberate: no image-optimization infra, see ProductList.tsx
            <img
              src={order.store.logoUrl}
              alt=""
              className="h-10 w-auto max-w-[8rem] object-contain"
            />
          )}
          <span className="text-base font-semibold break-words">{order.store.name}</span>
        </div>
        {/* Mã đơn lớn — the one thing a packer and a courier both scan for
            first, per board 28's layout. */}
        <div className="text-right">
          <p className="text-xs text-muted-foreground uppercase">Mã đơn</p>
          <p className="font-mono text-2xl font-bold break-all">{order.reference.slice(0, 8)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {formatPlacedAt(order.placedAt)}
          </p>
        </div>
      </header>

      <section aria-labelledby="recipient" className="flex flex-col gap-1">
        <h2 id="recipient" className="text-xs font-semibold tracking-wide uppercase">
          Người nhận
        </h2>
        <p className="font-medium break-words">
          {order.customer.name} · {order.customer.phone}
        </p>
        <p className="break-words">{formatAddress(order.shipping)}</p>
        {order.shipping.note && (
          <p className="break-words">
            <span className="font-medium">Ghi chú khách: </span>
            {order.shipping.note}
          </p>
        )}
        {order.shipping.methodName && (
          <p className="text-muted-foreground">Phương thức giao: {order.shipping.methodName}</p>
        )}
      </section>

      {/* Thu hộ (COD) cỡ lớn — the one number a courier acts on. */}
      <section
        aria-labelledby="cod"
        className="order-print-totals flex items-baseline justify-between gap-4 border-2 border-foreground p-3"
      >
        <h2 id="cod" className="text-sm font-semibold">
          Thu hộ (COD)
        </h2>
        <p className="text-2xl font-bold tabular-nums">
          {hasCod ? `${formatVnd(order.codAmount!)}` : '0 ₫'}
        </p>
      </section>
      {!hasCod && (
        <p className="-mt-3 text-xs text-muted-foreground">
          Đã thanh toán trước, người giao không thu tiền.
        </p>
      )}

      {/* Danh sách soát hàng — a box to tick on paper for each line. */}
      <section aria-labelledby="checklist" className="flex flex-col gap-1">
        <h2 id="checklist" className="text-xs font-semibold tracking-wide uppercase">
          Danh sách soát hàng
        </h2>
        <ul className="flex flex-col gap-1.5 text-sm">
          {order.items.map((item, index) => (
            <li key={index} className="order-print-row flex items-start gap-2 break-words">
              <span
                className="mt-0.5 inline-block h-4 w-4 shrink-0 border border-foreground"
                aria-hidden="true"
              />
              <span className="sr-only">Ô tích đã soát</span>
              {item.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- print document, no image-optimization infra
                <img
                  src={item.imageUrl}
                  alt=""
                  className="size-12 shrink-0 rounded border border-border object-cover"
                />
              )}
              <span>
                <span className="font-medium">{item.productName}</span>
                {item.combinationLabel && (
                  <span className="text-muted-foreground"> · {item.combinationLabel}</span>
                )}
                {item.sku && <span className="font-mono text-muted-foreground"> · {item.sku}</span>}
                <span className="tabular-nums"> × {item.quantity}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="order-print-totals flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
        <span>
          Trọng lượng ước tính · <span className="tabular-nums">{order.totalWeightGrams} g</span>
        </span>
        <span>
          {order.totalUnits} sản phẩm · {order.items.length} dòng
        </span>
      </p>

      <p className="border-t border-border pt-3 text-xs text-muted-foreground">
        Đây là phiếu giao và đóng gói của cửa hàng, không phải vận đơn chính thức của hãng vận
        chuyển — không có mã vận đơn hay mã vạch nào được cấp bởi cửa hàng này.
      </p>
    </article>
  );
}
