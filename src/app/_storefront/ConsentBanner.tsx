'use client';

import Link from 'next/link';
import { useConsent } from './consent-context';
import { useDictionary } from '@/lib/i18n/use-dictionary';

export function ConsentBanner() {
  const { consent, grant, decline } = useConsent();
  const dict = useDictionary();

  if (consent !== 'unknown') return null;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface px-4 py-3 shadow-lg"
      role="dialog"
      aria-label={dict.consent?.title ?? 'Đo lường hành vi'}
    >
      <div className="mx-auto flex max-w-[1344px] flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <p className="flex-1 text-sm" style={{ color: 'var(--ink-1)' }}>
          {dict.consent?.message ?? 'Chúng tôi đo lường hành vi duyệt web để cải thiện trải nghiệm mua sắm. Không thu thập thông tin cá nhân.'}
          {' '}
          <Link href="/policy" className="underline" style={{ color: 'var(--accent)' }}>
            {dict.consent?.learnMore ?? 'Tìm hiểu thêm'}
          </Link>
        </p>
        <div className="flex gap-2">
          <button
            onClick={grant}
            className="flex-1 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90 sm:flex-none"
          >
            {dict.consent?.accept ?? 'Đồng ý'}
          </button>
          <button
            onClick={decline}
            className="flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted sm:flex-none"
          >
            {dict.consent?.decline ?? 'Từ chối'}
          </button>
        </div>
      </div>
    </div>
  );
}
