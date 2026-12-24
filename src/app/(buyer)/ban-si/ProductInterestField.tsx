'use client';

import { useState } from 'react';

type Category = { id: string; name: string };

export function ProductInterestField({ categories }: { categories: Category[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggle(name: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  const value = Array.from(selected).join(', ');

  return (
    <>
      <input type="hidden" name="productInterest" value={value} />

      {categories.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const checked = selected.has(cat.name);
            return (
              <label
                key={cat.id}
                className="chip cursor-pointer select-none"
                style={{
                  minHeight: '36px',
                  padding: '6px 14px',
                  ...(checked
                    ? {
                        background: 'var(--accent)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent-on, #fff)',
                        fontWeight: 600,
                      }
                    : {}),
                }}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => toggle(cat.name)}
                />
                {cat.name}
              </label>
            );
          })}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--ink-2)' }}>
          Chưa có danh mục sản phẩm. Vui lòng mô tả ở phần ghi chú bên dưới.
        </p>
      )}

      <label className="flex flex-col gap-1.5 text-sm" htmlFor="wholesale-note">
        Ghi chú thêm {categories.length > 0 ? '(tùy chọn)' : '*'}
        <textarea
          id="wholesale-note"
          name="note"
          maxLength={500}
          rows={2}
          required={categories.length === 0 && selected.size === 0}
          placeholder="VD: cần số lượng lớn, thiết kế riêng, hoặc sản phẩm cụ thể..."
          className="field-glass field-glass-lg"
        />
      </label>
    </>
  );
}
