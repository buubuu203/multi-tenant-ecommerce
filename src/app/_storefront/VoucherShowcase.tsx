'use client';

import { useState } from 'react';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { Icon } from './Icon';
import type { PublicVoucher } from '@/lib/public-vouchers';

function formatVnd(price: number): string {
  return `${price.toLocaleString('vi-VN')} ₫`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function VoucherCard({ voucher }: { voucher: PublicVoucher }) {
  const dict = useDictionary();
  const [copied, setCopied] = useState(false);

  const discountLabel =
    voucher.discountType === 'percentage'
      ? `${voucher.discountValue}%`
      : formatVnd(voucher.discountValue);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: select the text
    }
  };

  return (
    <div
      className="glass flex flex-col gap-2"
      style={{
        borderRadius: 'var(--radius-card, 12px)',
        overflow: 'hidden',
        minWidth: 220,
        flexShrink: 0,
        scrollSnapAlign: 'start',
        border: '1px dashed var(--accent, #6366f1)',
      }}
    >
      <div
        style={{
          background: 'var(--accent, #6366f1)',
          color: '#fff',
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <Icon name="ticket" size={20} />
        <span style={{ fontSize: 20, fontWeight: 800 }}>{discountLabel}</span>
        <span style={{ fontSize: 12, opacity: 0.9 }}>
          {voucher.discountType === 'percentage'
            ? (dict.voucher?.off ?? 'giảm')
            : (dict.voucher?.off ?? 'giảm')}
        </span>
      </div>

      <div className="flex flex-col gap-1" style={{ padding: '8px 14px 12px' }}>
        {voucher.minOrderAmount && (
          <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
            {dict.voucher?.minOrder ?? 'Đơn tối thiểu'}: {formatVnd(voucher.minOrderAmount)}
          </span>
        )}
        {voucher.maxDiscount && voucher.discountType === 'percentage' && (
          <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
            {dict.voucher?.maxDiscount ?? 'Giảm tối đa'}: {formatVnd(voucher.maxDiscount)}
          </span>
        )}
        {voucher.endsAt && (
          <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
            {dict.voucher?.expires ?? 'HSD'}: {formatDate(voucher.endsAt)}
          </span>
        )}

        <button
          type="button"
          className="btn-primary"
          style={{
            marginTop: 6,
            fontSize: 13,
            padding: '6px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
          onClick={handleCopy}
        >
          {copied ? (
            <>
              <Icon name="check" size={14} /> {dict.voucher?.copied ?? 'Đã sao chép!'}
            </>
          ) : (
            <>
              <span
                style={{
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                }}
              >
                {voucher.code}
              </span>
              {' · '}{dict.voucher?.copy ?? 'Sao chép'}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function VoucherShowcase({ vouchers }: { vouchers: PublicVoucher[] }) {
  const dict = useDictionary();

  if (vouchers.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="title-card" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Icon name="ticket" size={20} style={{ color: 'var(--accent)' }} />
        {dict.voucher?.available ?? 'Ưu đãi đang có'}
      </h2>
      <div
        className="flex gap-3 overflow-x-auto pb-2"
        style={{ scrollSnapType: 'x mandatory' }}
      >
        {vouchers.map((v) => (
          <VoucherCard key={v.id} voucher={v} />
        ))}
      </div>
    </section>
  );
}
