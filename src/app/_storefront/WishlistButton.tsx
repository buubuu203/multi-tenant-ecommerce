'use client';

import { useWishlist } from './wishlist-context';
import { useDictionary } from '@/lib/i18n/use-dictionary';

export function WishlistButton({
  productId,
  size = 18,
  className = '',
}: {
  productId: string;
  size?: number;
  className?: string;
}) {
  const { has, toggle } = useWishlist();
  const dict = useDictionary();
  const active = has(productId);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(productId);
      }}
      aria-label={active ? dict.wishlist.remove : dict.wishlist.add}
      aria-pressed={active}
      className={`wishlist-btn ${active ? 'wishlist-btn-active' : ''} ${className}`}
      style={{ width: size + 16, height: size + 16 }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19.5 12.6 12 20l-7.5-7.4a4.8 4.8 0 0 1 0-6.8 4.9 4.9 0 0 1 6.9 0l.6.6.6-.6a4.9 4.9 0 0 1 6.9 0 4.8 4.8 0 0 1 0 6.8Z" />
      </svg>
    </button>
  );
}
