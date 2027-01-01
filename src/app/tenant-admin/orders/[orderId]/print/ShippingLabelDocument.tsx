import type { PrintableOrder } from '@/lib/order-print';
import { formatAddress } from '@/lib/order-print';
import { formatVnd } from '../../../format';

export function ShippingLabelDocument({ order }: { order: PrintableOrder }) {
  const fullAddress = formatAddress(order.shipping);

  return (
    <article
      style={{
        width: '100mm',
        minHeight: '60mm',
        margin: '0 auto',
        border: '2px solid #000',
        borderRadius: 4,
        padding: '12px 16px',
        fontFamily: 'sans-serif',
        fontSize: 13,
        lineHeight: 1.5,
        pageBreakInside: 'avoid',
      }}
    >
      {/* Store / sender */}
      <div
        style={{
          borderBottom: '1px dashed #999',
          paddingBottom: 8,
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <div>
          <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#666' }}>
            Người gửi
          </div>
          <div style={{ fontWeight: 700 }}>{order.store.name}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 11 }}>
          <span style={{ fontWeight: 600 }}>#{order.reference.slice(-8).toUpperCase()}</span>
        </div>
      </div>

      {/* Receiver */}
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#666' }}>
          Người nhận
        </div>
        <div style={{ fontSize: 16, fontWeight: 800 }}>{order.customer.name}</div>
        <div style={{ fontWeight: 600 }}>{order.customer.phone}</div>
        <div style={{ marginTop: 4 }}>{fullAddress}</div>
        {order.shipping.note && (
          <div style={{ marginTop: 4, fontSize: 12, fontStyle: 'italic', color: '#555' }}>
            Ghi chú: {order.shipping.note}
          </div>
        )}
      </div>

      {/* Order info */}
      <div
        style={{
          borderTop: '1px dashed #999',
          paddingTop: 8,
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
        }}
      >
        <span>{order.totalUnits} sản phẩm · ~{Math.round(order.totalWeightGrams / 10) * 10}g</span>
        {order.shipping.methodName && (
          <span>{order.shipping.methodName}</span>
        )}
        {order.codAmount !== null && (
          <span style={{ fontWeight: 700, color: '#b91c1c' }}>
            COD: {formatVnd(order.codAmount)}
          </span>
        )}
      </div>
    </article>
  );
}
