'use client';

import { useState } from 'react';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { Icon } from './Icon';

export function ShareButton({
  productName,
  productUrl,
}: {
  productName: string;
  productUrl: string;
}) {
  const dict = useDictionary();
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const fullUrl = `${window.location.origin}${productUrl}`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: productName, url: fullUrl });
        return;
      } catch {
        // User cancelled or share failed — fall through to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="btn-ghost ml-auto flex items-center gap-1.5"
      style={{ minHeight: '36px', padding: '6px 12px' }}
      aria-label={dict.products.shareProduct}
    >
      <Icon name="share" size={15} />
      <span className="text-sm">
        {copied ? dict.common.copied : dict.products.shareProduct}
      </span>
    </button>
  );
}
