'use client';

import { useEffect, useState } from 'react';

export function StickyAddToCart({
  productName,
  price,
  imageUrl,
  outOfStock,
  onAddToCart,
}: {
  productName: string;
  price: number;
  imageUrl: string | null;
  outOfStock: boolean;
  onAddToCart: () => void;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const sentinel = document.querySelector('[data-sticky-sentinel]');
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(!entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  return (
    <div className="sticky-add-to-cart">
      <div className="sticky-add-inner">
        {imageUrl && (
          <img
            src={imageUrl}
            alt=""
            className="sticky-add-img"
          />
        )}
        <div className="sticky-add-info">
          <span className="sticky-add-name">{productName}</span>
          <span className="sticky-add-price">{price.toLocaleString('vi-VN')}₫</span>
        </div>
        <button
          type="button"
          className="btn-primary cta sticky-add-btn"
          disabled={outOfStock}
          onClick={onAddToCart}
        >
          {outOfStock ? 'Hết hàng' : 'Thêm vào giỏ'}
        </button>
      </div>
    </div>
  );
}
