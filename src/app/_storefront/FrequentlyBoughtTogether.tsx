'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icon';
import { getFrequentlyBoughtTogether, type FrequentlyBoughtProduct } from './frequently-bought-together-actions';

function formatPrice(n: number) {
  return n.toLocaleString('vi-VN') + ' ₫';
}

export function FrequentlyBoughtTogether({
  productId,
  title,
  subtitle,
}: {
  productId: string;
  title: string;
  subtitle: string;
}) {
  const [products, setProducts] = useState<FrequentlyBoughtProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getFrequentlyBoughtTogether(productId).then((data) => {
      if (!cancelled) {
        setProducts(data);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [productId]);

  if (!loading && products.length === 0) return null;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <span className="eyebrow">{subtitle}</span>
        <h2
          className="display-section"
          style={{ fontSize: 'clamp(20px, 3vw, 26px)', margin: 0 }}
        >
          {title}
        </h2>
      </div>

      {loading ? (
        <div className="flex gap-3 overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="glass flex-shrink-0 animate-pulse"
              style={{
                width: '160px',
                height: '220px',
                borderRadius: 'var(--radius-card)',
              }}
            />
          ))}
        </div>
      ) : (
        <div
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${Math.min(products.length, 4)}, minmax(0, 1fr))`,
          }}
        >
          {products.map((p) => (
            <Link
              key={p.id}
              href={`/products/${p.id}`}
              className="glass group flex flex-col gap-2 overflow-hidden"
              style={{
                borderRadius: 'var(--radius-card)',
                textDecoration: 'none',
                color: 'inherit',
              }}
            >
              <div
                className="relative aspect-square w-full overflow-hidden"
                style={{ background: 'var(--chip-fill)' }}
              >
                {p.imageUrl ? (
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center">
                    <Icon name="box" size={32} style={{ color: 'var(--ink-3)' }} />
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1 px-3 pb-3">
                <span className="line-clamp-2 text-sm font-medium leading-snug">
                  {p.name}
                </span>
                <div className="flex items-baseline gap-2">
                  <span
                    className="text-sm font-semibold"
                    style={{ color: 'var(--accent, var(--ink))' }}
                  >
                    {formatPrice(p.price)}
                  </span>
                  {p.originalPrice && (
                    <span
                      className="text-xs line-through"
                      style={{ color: 'var(--ink-3)' }}
                    >
                      {formatPrice(p.originalPrice)}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
