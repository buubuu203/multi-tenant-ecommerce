'use client';

import { useDictionary } from '@/lib/i18n/use-dictionary';

const STEPS = ['pending', 'confirmed', 'fulfilled'] as const;

function resolveStep(orderStatus: string, paymentStatus: string | null): number {
  if (orderStatus === 'cancelled') return -1;
  if (orderStatus === 'fulfilled') return 2;
  if (paymentStatus === 'succeeded') return 1;
  return 0;
}

export function OrderTimeline({
  orderStatus,
  paymentStatus,
  createdAt,
}: {
  orderStatus: string;
  paymentStatus: string | null;
  createdAt: Date;
}) {
  const dict = useDictionary();
  const labels = dict.orderTimeline as Record<string, string>;
  const currentStep = resolveStep(orderStatus, paymentStatus);

  if (orderStatus === 'cancelled') {
    return (
      <div
        className="flex items-center gap-3 rounded-2xl px-4 py-3"
        style={{ background: 'var(--field-fill)' }}
      >
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-sm"
          style={{ background: '#ef4444', color: '#fff' }}
        >
          ✕
        </span>
        <div className="flex flex-col">
          <span className="text-sm font-medium">{labels.cancelled}</span>
          <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
            {createdAt.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
          </span>
        </div>
      </div>
    );
  }

  const stepLabels = [labels.ordered, labels.confirmed, labels.fulfilled];
  const stepIcons = ['📦', '✓', '🚚'];

  return (
    <div className="flex items-center gap-0 py-3" role="list" aria-label={labels.progress}>
      {STEPS.map((_, i) => {
        const done = i <= currentStep;
        const active = i === currentStep;
        return (
          <div key={i} className="flex flex-1 items-center" role="listitem">
            <div className="flex flex-col items-center gap-1.5" style={{ width: '100%' }}>
              <div className="flex w-full items-center">
                {i > 0 && (
                  <div
                    className="h-0.5 flex-1"
                    style={{
                      background: i <= currentStep ? 'var(--ink)' : 'var(--divider)',
                      transition: 'background 300ms',
                    }}
                  />
                )}
                <span
                  className="flex shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                  style={{
                    width: active ? '36px' : '28px',
                    height: active ? '36px' : '28px',
                    background: done ? 'var(--ink)' : 'var(--field-fill)',
                    color: done ? 'var(--on-ink)' : 'var(--ink-3)',
                    transition: 'all 300ms',
                    border: done ? 'none' : '2px solid var(--divider)',
                  }}
                >
                  {done ? stepIcons[i] : i + 1}
                </span>
                {i < STEPS.length - 1 && (
                  <div
                    className="h-0.5 flex-1"
                    style={{
                      background: i < currentStep ? 'var(--ink)' : 'var(--divider)',
                      transition: 'background 300ms',
                    }}
                  />
                )}
              </div>
              <span
                className="text-center text-[11px] leading-tight"
                style={{
                  color: done ? 'var(--ink)' : 'var(--ink-3)',
                  fontWeight: active ? 600 : 400,
                }}
              >
                {stepLabels[i]}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
