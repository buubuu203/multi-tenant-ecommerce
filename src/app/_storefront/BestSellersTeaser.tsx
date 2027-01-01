'use client';

import Link from 'next/link';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import type { TenantProduct } from './get-tenant-products';

export function BestSellersTeaser({ products }: { products: TenantProduct[] }) {
  const dict = useDictionary();
  const bestSellers = [...products]
    .filter((p) => (p.soldCount ?? 0) > 0)
    .sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0))
    .slice(0, 4);

  if (bestSellers.length < 2) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="title-card" style={{ margin: 0 }}>
          🔥 {dict.products?.bestSellers ?? 'Bán chạy nhất'}
        </h2>
        <Link
          href="/ban-chay"
          className="text-sm font-medium"
          style={{ color: 'var(--accent)' }}
        >
          Xem tất cả →
        </Link>
      </div>
      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}
      >
        {bestSellers.map((p) => {
          const img = p.media[0]?.url;
          const price = p.variants[0]?.price ?? 0;
          return (
            <Link
              key={p.id}
              href={`/products/${p.id}`}
              className="glass group flex flex-col overflow-hidden"
              style={{
                borderRadius: 'var(--radius-card, 12px)',
                textDecoration: 'none',
                color: 'inherit',
              }}
            >
              {img && (
                <div
                  style={{
                    aspectRatio: '1',
                    background: `url(${img}) center/cover no-repeat`,
                  }}
                />
              )}
              <div className="flex flex-col gap-1 p-3">
                <span className="text-sm font-medium line-clamp-2" style={{ lineHeight: 1.3 }}>
                  {p.name}
                </span>
                <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  {price.toLocaleString('vi-VN')}₫
                </span>
                {(p.soldCount ?? 0) > 0 && (
                  <span className="text-[11px]" style={{ color: 'var(--ink-2)' }}>
                    Đã bán {(p.soldCount ?? 0).toLocaleString('vi-VN')}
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
