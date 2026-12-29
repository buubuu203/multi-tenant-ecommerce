'use client';

import { useDictionary } from '@/lib/i18n/use-dictionary';

const FREE_SHIPPING_THRESHOLD_VND = 300_000;

function formatVnd(n: number) {
  return `${n.toLocaleString('vi-VN')}₫`;
}

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const dict = useDictionary();
  if (subtotal <= 0) return null;

  const remaining = FREE_SHIPPING_THRESHOLD_VND - subtotal;
  const progress = Math.min(1, subtotal / FREE_SHIPPING_THRESHOLD_VND);

  return (
    <div className="free-shipping-bar" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="free-shipping-track">
        <div
          className="free-shipping-fill"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <p className="free-shipping-text">
        {remaining <= 0
          ? dict.cart.freeShippingReached
          : dict.cart.freeShippingRemaining.replace('{amount}', formatVnd(remaining))}
      </p>
    </div>
  );
}
