'use client';

import { useWishlist } from '../../_storefront/wishlist-context';
import { ProductRow } from '../../_storefront/ProductList';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { Icon } from '../../_storefront/Icon';
import type { TenantProduct } from '../../_storefront/get-tenant-products';

export function WishlistGrid({ products }: { products: TenantProduct[] }) {
  const { ids } = useWishlist();
  const dict = useDictionary();

  const wishlistProducts = ids
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is TenantProduct => p != null);

  if (wishlistProducts.length === 0) {
    return (
      <div
        className="glass flex flex-col items-center gap-3 py-16"
        style={{ borderRadius: 'var(--radius-card)' }}
      >
        <Icon name="heart" size={40} style={{ color: 'var(--ink-3)' }} />
        <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
          {dict.wishlist.empty}
        </p>
        <p className="text-xs" style={{ color: 'var(--ink-3)' }}>
          {dict.wishlist.emptyHint}
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
        {dict.wishlist.count.replace('{count}', String(wishlistProducts.length))}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
        {wishlistProducts.map((product) => (
          <ProductRow key={product.id} product={product} />
        ))}
      </ul>
    </>
  );
}
