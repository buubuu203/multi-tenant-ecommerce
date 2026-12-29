'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Icon } from './Icon';

export type TopReview = {
  id: string;
  rating: number;
  comment: string | null;
  customerName: string;
  productId: string;
  productName: string;
  productImage: string | null;
  createdAt: string;
};

export function ReviewCarousel({
  reviews,
  title,
  subtitle,
}: {
  reviews: TopReview[];
  title: string;
  subtitle: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  if (reviews.length === 0) return null;

  function updateScrollState() {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  }

  function scroll(dir: 1 | -1) {
    scrollRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="eyebrow">{subtitle}</span>
          <h2 className="display-section" style={{ fontSize: 'clamp(22px, 3.5vw, 30px)', margin: 0 }}>
            {title}
          </h2>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => scroll(-1)}
            disabled={!canScrollLeft}
            aria-label="Trước"
            style={{ padding: '8px', minHeight: 'unset', opacity: canScrollLeft ? 1 : 0.3 }}
          >
            <Icon name="chevron" size={18} style={{ transform: 'rotate(180deg)' }} />
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => scroll(1)}
            disabled={!canScrollRight}
            aria-label="Sau"
            style={{ padding: '8px', minHeight: 'unset', opacity: canScrollRight ? 1 : 0.3 }}
          >
            <Icon name="chevron" size={18} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex gap-4 overflow-x-auto pb-2"
        style={{ scrollSnapType: 'x mandatory', scrollbarWidth: 'none' }}
      >
        {reviews.map((r) => (
          <article
            key={r.id}
            className="glass flex w-72 flex-shrink-0 flex-col gap-3 p-5"
            style={{ borderRadius: 'var(--radius-card)', scrollSnapAlign: 'start' }}
          >
            <div className="flex items-center gap-2">
              <div className="flex">
                {[1, 2, 3, 4, 5].map((i) => (
                  <span key={i} style={{ color: i <= r.rating ? '#f59e0b' : 'var(--ink-3)', fontSize: '16px' }}>★</span>
                ))}
              </div>
              <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                {new Date(r.createdAt).toLocaleDateString('vi-VN')}
              </span>
            </div>

            {r.comment && (
              <p className="line-clamp-3 text-sm" style={{ margin: 0, lineHeight: 1.6 }}>
                "{r.comment}"
              </p>
            )}

            <p className="text-sm font-medium" style={{ margin: 0 }}>
              — {r.customerName}
            </p>

            <Link
              href={`/products/${r.productId}`}
              className="mt-auto flex items-center gap-2.5 border-t pt-3"
              style={{ borderColor: 'var(--divider)', textDecoration: 'none', color: 'inherit' }}
            >
              {r.productImage ? (
                <img src={r.productImage} alt="" className="size-9 rounded-lg object-cover" />
              ) : (
                <span
                  className="flex size-9 items-center justify-center rounded-lg"
                  style={{ background: 'var(--chip-fill)' }}
                >
                  <Icon name="box" size={14} />
                </span>
              )}
              <span className="truncate text-sm" style={{ color: 'var(--ink-2)' }}>{r.productName}</span>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
