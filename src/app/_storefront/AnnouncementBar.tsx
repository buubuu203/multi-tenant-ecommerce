'use client';

import { useState } from 'react';
import Link from 'next/link';

export function AnnouncementBar({
  text,
  url,
}: {
  text: string;
  url: string | null;
}) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const content = (
    <span className="text-xs font-medium sm:text-sm">{text}</span>
  );

  return (
    <div
      className="announcement-bar flex items-center justify-center gap-2 px-4 py-2 text-center"
      role="banner"
      style={{
        background: 'var(--accent)',
        color: '#fff',
        borderRadius: 'var(--radius-pill)',
        position: 'relative',
      }}
    >
      {url ? (
        <Link href={url} className="underline underline-offset-2 hover:opacity-90">
          {content}
        </Link>
      ) : (
        content
      )}
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Đóng thông báo"
        className="absolute right-2 flex size-6 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100"
        style={{ background: 'rgba(255,255,255,0.2)' }}
      >
        ✕
      </button>
    </div>
  );
}
