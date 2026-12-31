'use client';

import { useState } from 'react';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import type { TenantProductVariant } from './get-tenant-products';

function formatPrice(price: number): string {
  return price.toLocaleString('vi-VN') + '₫';
}

export function VariantTable({ variants }: { variants: TenantProductVariant[] }) {
  const dict = useDictionary();
  const [expanded, setExpanded] = useState(false);
  const variantTableDict = dict.variantTable as Record<string, string> | undefined;

  if (variants.length <= 1) return null;

  const hasOptions = variants.some((v) => v.options.length > 0);
  if (!hasOptions) return null;

  const optionNames = [...new Set(variants.flatMap((v) => v.options.map((o) => o.optionName)))];

  return (
    <details
      open={expanded}
      onToggle={(e) => setExpanded((e.target as HTMLDetailsElement).open)}
      className="glass"
      style={{ borderRadius: 'var(--radius-card)', overflow: 'hidden' }}
    >
      <summary
        className="flex cursor-pointer items-center justify-between px-4 py-3 text-sm font-medium"
        style={{ listStyle: 'none' }}
      >
        <span>{variantTableDict?.title ?? 'Bảng giá tất cả phiên bản'}</span>
        <span
          className="text-xs transition-transform"
          style={{
            color: 'var(--ink-2)',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        >
          ▼
        </span>
      </summary>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderTop: '1px solid var(--divider)' }}>
              {optionNames.map((name) => (
                <th
                  key={name}
                  className="px-4 py-2 text-left text-xs font-medium"
                  style={{ color: 'var(--ink-2)' }}
                >
                  {name}
                </th>
              ))}
              <th
                className="px-4 py-2 text-right text-xs font-medium"
                style={{ color: 'var(--ink-2)' }}
              >
                {variantTableDict?.price ?? 'Giá'}
              </th>
              <th
                className="px-4 py-2 text-right text-xs font-medium"
                style={{ color: 'var(--ink-2)' }}
              >
                {variantTableDict?.stock ?? 'Tồn kho'}
              </th>
            </tr>
          </thead>
          <tbody>
            {variants.map((v) => {
              const outOfStock = v.available <= 0;
              return (
                <tr
                  key={v.id}
                  style={{
                    borderTop: '1px solid var(--divider)',
                    opacity: outOfStock ? 0.5 : 1,
                  }}
                >
                  {optionNames.map((name) => {
                    const opt = v.options.find((o) => o.optionName === name);
                    return (
                      <td key={name} className="px-4 py-2">
                        {opt?.valueLabel ?? '—'}
                      </td>
                    );
                  })}
                  <td className="px-4 py-2 text-right tabular-nums font-medium">
                    {v.originalPrice ? (
                      <>
                        <span
                          className="mr-1.5 line-through"
                          style={{ color: 'var(--ink-3)', fontSize: '12px' }}
                        >
                          {formatPrice(v.originalPrice)}
                        </span>
                        <span style={{ color: 'var(--error, #ef4444)' }}>
                          {formatPrice(v.price)}
                        </span>
                      </>
                    ) : (
                      formatPrice(v.price)
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {outOfStock ? (
                      <span style={{ color: 'var(--error, #ef4444)' }}>
                        {variantTableDict?.outOfStock ?? 'Hết hàng'}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--success, #22c55e)' }}>
                        {variantTableDict?.inStock ?? 'Còn hàng'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
