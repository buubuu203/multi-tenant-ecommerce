'use client';

import Link from 'next/link';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { Icon } from './Icon';
import { iconForCategory } from './category-icon';

export function CategoryGrid({
  categories,
}: {
  categories: { name: string; count: number }[];
}) {
  const dict = useDictionary();

  if (categories.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="title-card" style={{ margin: 0 }}>
        {dict.products?.shopByCategory ?? 'Mua theo phân loại'}
      </h2>
      <div
        className="grid gap-3"
        style={{
          gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
        }}
      >
        {categories.map((cat) => (
          <Link
            key={cat.name}
            href={`/danh-muc/${encodeURIComponent(cat.name)}`}
            className="glass group flex flex-col items-center gap-2 px-4 py-5 text-center"
            style={{
              borderRadius: 'var(--radius-card, 12px)',
              textDecoration: 'none',
              color: 'inherit',
              transition: 'transform 0.15s ease',
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: 'var(--accent-bg, rgba(99,102,241,0.1))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background 0.15s ease',
              }}
            >
              <Icon
                name={iconForCategory(cat.name)}
                size={22}
                style={{ color: 'var(--accent)' }}
              />
            </div>
            <span className="text-sm font-semibold" style={{ lineHeight: 1.3 }}>
              {cat.name}
            </span>
            <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
              {cat.count} {dict.products?.productCount ?? 'sản phẩm'}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
