'use client';

import { useState } from 'react';

export function CopyOrderLink({
  orderId,
  className,
}: {
  orderId: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = `${window.location.origin}/orders/${orderId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <button type="button" onClick={handleCopy} className={className}>
      {copied ? '✓ Đã sao chép' : 'Sao chép link tra cứu'}
    </button>
  );
}
