'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCompare } from './compare-context';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { Icon } from './Icon';

function formatVnd(price: number): string {
  return `${price.toLocaleString('vi-VN')} ₫`;
}

function formatWeight(grams: number): string {
  if (grams >= 1000) return `${(grams / 1000).toFixed(1)} kg`;
  return `${grams} g`;
}

function startingPrice(variants: { price: number; available: number }[]): number | null {
  const inStock = variants.filter((v) => v.available > 0);
  if (inStock.length === 0) return variants[0]?.price ?? null;
  return Math.min(...inStock.map((v) => v.price));
}

export function CompareDrawer() {
  const { products, count, clear, toggle } = useCompare();
  const dict = useDictionary();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = ''; };
    }
  }, [open]);

  if (count === 0) return null;

  const optionNames = new Set<string>();
  for (const p of products) {
    for (const v of p.variants) {
      for (const o of v.options) {
        optionNames.add(o.optionName);
      }
    }
  }

  return (
    <>
      {/* Floating bar — z-30 to stay below consent banner (z-40) */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          background: 'var(--glass-bg, rgba(255,255,255,0.92))',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          borderTop: '1px solid var(--border)',
          padding: '10px max(16px, env(safe-area-inset-left, 0px)) calc(10px + env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-right, 0px))',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <Icon name="scale" size={18} />
          <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>
            {dict.compare?.title ?? 'So sánh'} ({count})
          </span>
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            {products.map((p) => (
              <div
                key={p.id}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 'var(--radius-xs, 6px)',
                  overflow: 'hidden',
                  border: '1px solid var(--border)',
                }}
              >
                {p.media[0] ? (
                  <img
                    src={p.media[0].url}
                    alt={p.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: 'var(--ink-4, #e5e7eb)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon name="box" size={14} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            className="btn-ghost"
            style={{ fontSize: 13, padding: '6px 12px' }}
            onClick={clear}
          >
            {dict.compare?.clear ?? 'Xóa tất cả'}
          </button>
          <button
            type="button"
            className="btn-primary"
            style={{ fontSize: 13, padding: '8px 20px' }}
            disabled={count < 2}
            onClick={() => setOpen(true)}
          >
            {dict.compare?.compareNow ?? 'So sánh ngay'}
          </button>
        </div>
      </div>

      {/* Comparison modal */}
      {open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            style={{
              background: 'var(--bg, #fff)',
              borderRadius: 'var(--radius-card, 12px) var(--radius-card, 12px) 0 0',
              width: '100%',
              maxWidth: 960,
              maxHeight: '85vh',
              overflowY: 'auto',
              padding: '20px 16px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
                {dict.compare?.title ?? 'So sánh sản phẩm'}
              </h2>
              <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
                <Icon name="x" size={20} />
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid var(--border)', width: 100, minWidth: 80 }} />
                    {products.map((p) => (
                      <th
                        key={p.id}
                        style={{
                          padding: '8px 12px',
                          borderBottom: '1px solid var(--border)',
                          textAlign: 'center',
                          verticalAlign: 'top',
                          minWidth: 140,
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                          <Link href={`/products/${p.id}`} onClick={() => setOpen(false)}>
                            {p.media[0] ? (
                              <img
                                src={p.media[0].url}
                                alt={p.name}
                                style={{
                                  width: 80,
                                  height: 80,
                                  objectFit: 'cover',
                                  borderRadius: 'var(--radius-xs, 6px)',
                                }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: 80,
                                  height: 80,
                                  borderRadius: 'var(--radius-xs, 6px)',
                                  background: 'var(--ink-4, #e5e7eb)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <Icon name="box" size={24} />
                              </div>
                            )}
                          </Link>
                          <Link
                            href={`/products/${p.id}`}
                            onClick={() => setOpen(false)}
                            style={{ fontWeight: 600, fontSize: 13, color: 'inherit', textDecoration: 'none' }}
                            className="hover:underline"
                          >
                            {p.name}
                          </Link>
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ fontSize: 11, color: 'var(--ink-3)' }}
                            onClick={() => toggle(p.id)}
                          >
                            <Icon name="x" size={12} /> {dict.compare?.remove ?? 'Bỏ'}
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* Price */}
                  <tr>
                    <td style={cellLabel}>{dict.compare?.price ?? 'Giá'}</td>
                    {products.map((p) => {
                      const price = startingPrice(p.variants);
                      return (
                        <td key={p.id} style={cellValue}>
                          {price != null ? (
                            <span style={{ fontWeight: 600, color: 'var(--accent)' }}>
                              {formatVnd(price)}
                            </span>
                          ) : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Category */}
                  <tr>
                    <td style={cellLabel}>{dict.compare?.category ?? 'Phân loại'}</td>
                    {products.map((p) => (
                      <td key={p.id} style={cellValue}>{p.category ?? '—'}</td>
                    ))}
                  </tr>

                  {/* Availability */}
                  <tr>
                    <td style={cellLabel}>{dict.compare?.availability ?? 'Tình trạng'}</td>
                    {products.map((p) => {
                      const totalAvail = p.variants.reduce((s, v) => s + v.available, 0);
                      return (
                        <td key={p.id} style={cellValue}>
                          {totalAvail > 0 ? (
                            <span style={{ color: 'var(--success, #16a34a)' }}>
                              {dict.compare?.inStock ?? 'Còn hàng'}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--danger, #dc2626)' }}>
                              {dict.products?.outOfStock ?? 'Hết hàng'}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Weight */}
                  <tr>
                    <td style={cellLabel}>{dict.compare?.weight ?? 'Trọng lượng'}</td>
                    {products.map((p) => (
                      <td key={p.id} style={cellValue}>
                        {p.weightGrams ? formatWeight(p.weightGrams) : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* Variants count */}
                  <tr>
                    <td style={cellLabel}>{dict.compare?.variants ?? 'Phiên bản'}</td>
                    {products.map((p) => (
                      <td key={p.id} style={cellValue}>{p.variants.length}</td>
                    ))}
                  </tr>

                  {/* Option values per option name */}
                  {[...optionNames].map((optName) => (
                    <tr key={optName}>
                      <td style={cellLabel}>{optName}</td>
                      {products.map((p) => {
                        const values = new Set<string>();
                        for (const v of p.variants) {
                          for (const o of v.options) {
                            if (o.optionName === optName) values.add(o.valueLabel);
                          }
                        }
                        return (
                          <td key={p.id} style={cellValue}>
                            {values.size > 0 ? [...values].join(', ') : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                  {/* Description excerpt */}
                  <tr>
                    <td style={cellLabel}>{dict.compare?.description ?? 'Mô tả'}</td>
                    {products.map((p) => (
                      <td key={p.id} style={{ ...cellValue, fontSize: 12, color: 'var(--ink-2)' }}>
                        {p.descriptionExcerpt
                          ? p.descriptionExcerpt.length > 120
                            ? `${p.descriptionExcerpt.slice(0, 120)}…`
                            : p.descriptionExcerpt
                          : '—'}
                      </td>
                    ))}
                  </tr>

                  {/* View product links */}
                  <tr>
                    <td style={cellLabel} />
                    {products.map((p) => (
                      <td key={p.id} style={{ ...cellValue, paddingTop: 16, paddingBottom: 16 }}>
                        <Link
                          href={`/products/${p.id}`}
                          onClick={() => setOpen(false)}
                          className="btn-primary"
                          style={{ fontSize: 13, padding: '8px 20px', display: 'inline-block', textDecoration: 'none' }}
                        >
                          {dict.compare?.viewProduct ?? 'Xem sản phẩm'}
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const cellLabel: React.CSSProperties = {
  textAlign: 'left',
  padding: '10px 12px',
  borderBottom: '1px solid var(--border)',
  fontWeight: 500,
  color: 'var(--ink-2)',
  fontSize: 13,
};

const cellValue: React.CSSProperties = {
  textAlign: 'center',
  padding: '10px 12px',
  borderBottom: '1px solid var(--border)',
};
