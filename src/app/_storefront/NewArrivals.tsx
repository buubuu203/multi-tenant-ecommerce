'use client';

import Link from 'next/link';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import type { TenantProduct } from './get-tenant-products';

function formatPrice(price: number): string {
  return price.toLocaleString('vi-VN') + '₫';
}

const MAX_ITEMS = 8;
const NEW_DAYS = 14;

export function NewArrivals({ products }: { products: TenantProduct[] }) {
  const dict = useDictionary();
  const newArrivalsDict = dict.newArrivals as Record<string, string> | undefined;

  const cutoff = Date.now() - NEW_DAYS * 24 * 60 * 60 * 1000;
  const newProducts = products
    .filter((p) => new Date(p.createdAt).getTime() > cutoff)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, MAX_ITEMS);

  if (newProducts.length < 3) return null;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="title-section" style={{ margin: 0 }}>
          {newArrivalsDict?.title ?? 'Mới về'}
        </h2>
        <Link
          href="/products"
          className="text-sm font-medium"
          style={{ color: 'var(--accent)' }}
        >
          {newArrivalsDict?.viewAll ?? 'Xem tất cả'}
        </Link>
      </div>
      <div
        className="flex gap-3 overflow-x-auto pb-2"
        style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}
      >
        {newProducts.map((product) => {
          const variant = product.variants[0];
          const image = product.media.find((m) => m.type === 'image');
          return (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              className="glass flex-shrink-0 overflow-hidden transition-transform hover:scale-[1.02]"
              style={{
                width: '180px',
                borderRadius: 'var(--radius-card)',
                scrollSnapAlign: 'start',
              }}
            >
              <div
                className="relative overflow-hidden"
                style={{ aspectRatio: '1', background: 'var(--surface-2, #f5f5f5)' }}
              >
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image.url}
                    alt={product.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center" style={{ color: 'var(--ink-3)' }}>
                    —
                  </div>
                )}
                <span
                  className="absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                  style={{
                    background: 'var(--accent)',
                    color: 'var(--on-accent, #fff)',
                  }}
                >
                  {newArrivalsDict?.badge ?? 'Mới'}
                </span>
              </div>
              <div className="flex flex-col gap-1 p-3">
                <span className="line-clamp-2 text-sm font-medium leading-tight">
                  {product.name}
                </span>
                {variant && (
                  <span className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>
                    {variant.originalPrice ? (
                      <>
                        <span
                          className="mr-1 line-through"
                          style={{ color: 'var(--ink-3)', fontSize: '11px', fontWeight: 400 }}
                        >
                          {formatPrice(variant.originalPrice)}
                        </span>
                        {formatPrice(variant.price)}
                      </>
                    ) : (
                      formatPrice(variant.price)
                    )}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
