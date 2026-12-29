'use client';

import { useEffect, useRef, useState } from 'react';
import { getRecentPurchases, type RecentPurchase } from './social-proof-actions';

type SocialProofDict = {
  justBought: string;
  justNow: string;
  minutesAgo: string;
  hoursAgo: string;
  daysAgo: string;
  close: string;
};

export function SocialProofToast({ dict }: { dict: SocialProofDict }) {
  const [purchases, setPurchases] = useState<RecentPurchase[]>([]);
  const [current, setCurrent] = useState<RecentPurchase | null>(null);
  const [visible, setVisible] = useState(false);
  const indexRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    getRecentPurchases().then((data) => {
      if (data.length > 0) setPurchases(data);
    });
  }, []);

  useEffect(() => {
    if (purchases.length === 0) return;

    function showNext() {
      setCurrent(purchases[indexRef.current % purchases.length]);
      setVisible(true);
      indexRef.current++;

      timerRef.current = setTimeout(() => {
        setVisible(false);
        timerRef.current = setTimeout(showNext, 15000 + Math.random() * 15000);
      }, 5000);
    }

    timerRef.current = setTimeout(showNext, 8000 + Math.random() * 7000);
    return () => clearTimeout(timerRef.current);
  }, [purchases]);

  if (!current) return null;

  return (
    <div
      className="social-proof-toast"
      style={{
        position: 'fixed',
        bottom: '20px',
        left: '20px',
        zIndex: 90,
        maxWidth: '320px',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
        transition: 'opacity 0.4s, transform 0.4s',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <div
        className="glass flex items-center gap-3 p-3"
        style={{
          borderRadius: 'var(--radius-card)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
        }}
      >
        {current.imageUrl ? (
          <img
            src={current.imageUrl}
            alt=""
            className="size-11 flex-shrink-0 rounded-lg object-cover"
          />
        ) : (
          <span
            className="flex size-11 flex-shrink-0 items-center justify-center rounded-lg"
            style={{ background: 'var(--chip-fill)', fontSize: '20px' }}
          >
            🛒
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium" style={{ margin: 0 }}>
            {dict.justBought.replace('{name}', current.customerName)}
          </p>
          <p className="truncate text-sm" style={{ margin: 0, color: 'var(--ink-2)' }}>
            {current.productName}
          </p>
          <p className="text-xs" style={{ margin: 0, color: 'var(--ink-3)' }}>
            {current.minutesAgo < 1
              ? dict.justNow
              : current.minutesAgo < 60
                ? dict.minutesAgo.replace('{n}', String(current.minutesAgo))
                : current.minutesAgo < 1440
                  ? dict.hoursAgo.replace('{n}', String(Math.floor(current.minutesAgo / 60)))
                  : dict.daysAgo.replace('{n}', String(Math.floor(current.minutesAgo / 1440)))}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="btn-ghost flex-shrink-0"
          style={{ padding: '4px', minHeight: 'unset', minWidth: 'unset' }}
          aria-label={dict.close}
        >
          ✕
        </button>
      </div>
    </div>
  );
}
