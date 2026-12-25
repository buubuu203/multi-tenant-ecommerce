'use client';

const FREE_SHIPPING_THRESHOLD_VND = 300_000;

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  if (subtotal <= 0) return null;

  const remaining = FREE_SHIPPING_THRESHOLD_VND - subtotal;
  const progress = Math.min(1, subtotal / FREE_SHIPPING_THRESHOLD_VND);

  return (
    <div className="free-shipping-bar">
      <div className="free-shipping-track">
        <div
          className="free-shipping-fill"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <p className="free-shipping-text">
        {remaining <= 0
          ? '🎉 Bạn được miễn phí vận chuyển!'
          : `Mua thêm ${remaining.toLocaleString('vi-VN')}₫ để được miễn phí vận chuyển`}
      </p>
    </div>
  );
}
