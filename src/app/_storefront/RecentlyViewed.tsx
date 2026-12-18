'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { TenantProduct } from './get-tenant-products';
import { MediaThumbnail } from './ProductList';
import { useDictionary } from '@/lib/i18n/use-dictionary';

const STORAGE_KEY = 'poprint_recently_viewed';
const MAX_ITEMS = 10;
const DISPLAY_COUNT = 4;

function readIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function recordView(productId: string) {
  try {
    const ids = readIds().filter((id) => id !== productId);
    ids.unshift(productId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_ITEMS)));
  } catch {
    // localStorage unavailable (private browsing, quota exceeded)
  }
}

function formatVnd(price: number): string {
  return `${price.toLocaleString('vi-VN')} ₫`;
}

export function RecentlyViewed({
  products,
  currentProductId,
}: {
  products: TenantProduct[];
  currentProductId: string;
}) {
  const dict = useDictionary();
  const [recentProducts, setRecentProducts] = useState<TenantProduct[]>([]);

  useEffect(() => {
    recordView(currentProductId);
    const ids = readIds().filter((id) => id !== currentProductId);
    const productMap = new Map(products.map((p) => [p.id, p]));
    const matched = ids
      .map((id) => productMap.get(id))
      .filter((p): p is TenantProduct => p != null)
      .slice(0, DISPLAY_COUNT);
    setRecentProducts(matched);
  }, [currentProductId, products]);

  if (recentProducts.length === 0) return null;

  return (
    <section
      className="flex flex-col gap-5 border-t pt-8"
      style={{ borderColor: 'var(--divider)' }}
    >
      <h2 className="title-card" style={{ fontSize: '22px', margin: 0 }}>
        {dict.products.recentlyViewed}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
        {recentProducts.map((product) => {
          const primaryMedia = product.media[0];
          const minPrice = Math.min(...product.variants.map((v) => v.price));
          return (
            <li key={product.id}>
              <Link
                href={`/products/${product.id}`}
                className="glass flex flex-col gap-2 overflow-hidden p-2"
                style={{ borderRadius: 'var(--radius-card)' }}
              >
                <div className="overflow-hidden" style={{ borderRadius: 'var(--radius-card)' }}>
                  {primaryMedia ? (
                    <MediaThumbnail media={primaryMedia} alt={product.name} />
                  ) : (
                    <span
                      className="flex aspect-square items-center justify-center text-xs"
                      style={{ background: 'var(--field-fill)', color: 'var(--ink-2)' }}
                    >
                      {dict.products.noImage}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-0.5 px-1 pb-1">
                  <span className="line-clamp-2 text-sm font-medium">{product.name}</span>
                  <span className="text-sm font-semibold" style={{ color: 'var(--accent)' }}>
                    {formatVnd(minPrice)}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
