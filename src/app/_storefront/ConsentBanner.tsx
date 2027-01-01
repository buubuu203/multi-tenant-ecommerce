'use client';

import Link from 'next/link';
import { useConsent } from './consent-context';
import { useDictionary } from '@/lib/i18n/use-dictionary';

export function ConsentBanner() {
  const { consent, grant, decline } = useConsent();
  const dict = useDictionary();

  if (consent !== 'unknown') return null;

  return (
    <>
      {/* Spacer so the fixed banner doesn't cover the footer — taller on mobile where the banner stacks vertically */}
      <div className="h-[100px] sm:h-[72px]" />
      <div
        className="fixed bottom-0 left-0 right-0 z-40"
        style={{
          background: 'var(--bg, #fff)',
          borderTop: '1px solid var(--border)',
          boxShadow: '0 -4px 12px rgba(0,0,0,0.08)',
          padding: '14px max(16px, env(safe-area-inset-left, 0px)) calc(14px + env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-right, 0px))',
        }}
        role="dialog"
        aria-label={dict.consent?.title ?? 'Đo lường hành vi'}
      >
        <div className="mx-auto flex max-w-[1344px] flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <p className="flex-1 text-sm" style={{ color: 'var(--ink-1)', lineHeight: 1.5 }}>
            {dict.consent?.message ?? 'Chúng tôi đo lường hành vi duyệt web để cải thiện trải nghiệm mua sắm. Không thu thập thông tin cá nhân.'}
            {' '}
            <Link href="/policy" className="underline" style={{ color: 'var(--accent)' }}>
              {dict.consent?.learnMore ?? 'Tìm hiểu thêm'}
            </Link>
          </p>
          <div className="flex gap-2" style={{ flexShrink: 0 }}>
            <button
              onClick={grant}
              style={{
                padding: '8px 20px',
                borderRadius: '9999px',
                background: 'var(--ink)',
                color: 'var(--bg, #fff)',
                fontSize: 14,
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {dict.consent?.accept ?? 'Đồng ý'}
            </button>
            <button
              onClick={decline}
              style={{
                padding: '8px 20px',
                borderRadius: '9999px',
                background: 'transparent',
                color: 'var(--ink)',
                fontSize: 14,
                fontWeight: 600,
                border: '1px solid var(--border)',
                cursor: 'pointer',
              }}
            >
              {dict.consent?.decline ?? 'Từ chối'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
