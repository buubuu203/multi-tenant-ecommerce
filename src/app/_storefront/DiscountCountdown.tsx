'use client';

import { useEffect, useState } from 'react';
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

export function DiscountCountdown({
  endsAt,
  label,
}: {
  endsAt: string;
  label: string;
}) {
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
      className="flex items-center gap-2.5 rounded-xl px-3 py-2"
      style={{
        background: urgent
          ? 'linear-gradient(135deg, #fef2f2, #fee2e2)'
          : 'linear-gradient(135deg, #fff7ed, #ffedd5)',
        border: `1px solid ${urgent ? '#fecaca' : '#fed7aa'}`,
      }}
    >
      <Icon name="clock" size={14} style={{ color: urgent ? '#dc2626' : '#ea580c', flexShrink: 0 }} />
      <div className="flex items-center gap-1.5 text-xs" style={{ color: urgent ? '#b91c1c' : '#9a3412' }}>
        <span className="font-medium">{label}</span>
        <div className="flex items-center gap-0.5 font-mono font-bold">
          {showDays && (
            <>
              <span>{remaining.days}d</span>
              <span> </span>
            </>
          )}
          <span>{String(remaining.hours).padStart(2, '0')}</span>
          <span>:</span>
          <span>{String(remaining.minutes).padStart(2, '0')}</span>
          <span>:</span>
          <span>{String(remaining.seconds).padStart(2, '0')}</span>
        </div>
      </div>
    </div>
  );
}
