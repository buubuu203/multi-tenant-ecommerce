'use client';

import { useEffect, useState } from 'react';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { Icon } from './Icon';

function computeRemaining(endsAt: string) {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return null;
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return { days, hours, minutes, seconds };
}

export function VoucherCountdown({
  label,
  discountValue,
  endsAt,
}: {
  label: string | null;
  discountValue: number;
  endsAt: string;
}) {
  const dict = useDictionary();
  const countdownDict = dict.voucherCountdown as Record<string, string>;
  const [remaining, setRemaining] = useState(() => computeRemaining(endsAt));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(computeRemaining(endsAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  if (!remaining) return null;

  const showDays = remaining.days > 0;
  const urgent = remaining.days === 0 && remaining.hours < 6;

  return (
    <div
      className="flex items-center gap-3 rounded-2xl px-4 py-2.5"
      style={{
        background: urgent
          ? 'linear-gradient(135deg, #fef2f2, #fee2e2)'
          : 'linear-gradient(135deg, #fefce8, #fef9c3)',
        border: `1px solid ${urgent ? '#fecaca' : '#fde68a'}`,
      }}
    >
      <Icon name="tag" size={16} style={{ color: urgent ? '#dc2626' : '#d97706', flexShrink: 0 }} />
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-xs font-semibold" style={{ color: urgent ? '#dc2626' : '#92400e' }}>
          {label ?? 'Voucher'} −{discountValue}%
        </span>
        <div className="flex items-center gap-1 text-[11px]" style={{ color: urgent ? '#b91c1c' : '#78350f' }}>
          <span>{countdownDict.endsIn}</span>
          <div className="flex items-center gap-0.5 font-mono font-semibold">
            {showDays && (
              <>
                <span className="countdown-unit">{remaining.days}</span>
                <span>{countdownDict.days}</span>
              </>
            )}
            <span className="countdown-unit">{String(remaining.hours).padStart(2, '0')}</span>
            <span>:</span>
            <span className="countdown-unit">{String(remaining.minutes).padStart(2, '0')}</span>
            <span>:</span>
            <span className="countdown-unit">{String(remaining.seconds).padStart(2, '0')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
