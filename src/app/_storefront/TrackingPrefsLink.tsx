'use client';

import { useConsent } from './consent-context';
import { useDictionary } from '@/lib/i18n/use-dictionary';

export function TrackingPrefsLink() {
  const { withdraw, consent } = useConsent();
  const dict = useDictionary();

  return (
    <button
      onClick={withdraw}
      className="small text-left"
      style={{ minHeight: '36px', display: 'inline-flex', alignItems: 'center', background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'inherit', font: 'inherit' }}
    >
      {dict.consent?.trackingPrefs ?? 'Tuỳ chọn đo lường'}
      {consent === 'granted' && ' ✓'}
    </button>
  );
}
