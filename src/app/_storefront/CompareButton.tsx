'use client';

import { useCompare } from './compare-context';
import { Icon } from './Icon';

export function CompareButton({
  productId,
  size = 15,
  className = '',
}: {
  productId: string;
  size?: number;
  className?: string;
}) {
  const { has, toggle, isFull } = useCompare();
  const active = has(productId);

  return (
    <button
      type="button"
      className={`wishlist-btn ${active ? 'wishlist-btn-active' : ''} ${className}`}
      style={{
        width: size + 16,
        height: size + 16,
        color: active ? 'var(--accent)' : undefined,
      }}
      aria-label={active ? 'Bỏ so sánh' : 'So sánh'}
      aria-pressed={active}
      disabled={!active && isFull}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(productId);
      }}
    >
      <Icon name="scale" size={size} />
    </button>
  );
}
