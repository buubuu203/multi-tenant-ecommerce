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
      className={`btn-ghost ${className}`}
      style={{
        padding: 4,
        borderRadius: 'var(--radius-xs, 6px)',
        background: active ? 'var(--accent)' : 'rgba(255,255,255,0.85)',
        color: active ? '#fff' : 'var(--ink-2)',
        transition: 'all 0.15s ease',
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
