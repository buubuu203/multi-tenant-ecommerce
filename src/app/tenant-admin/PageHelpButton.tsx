'use client';

import { useState } from 'react';
import { HelpDrawer } from './HelpDrawer';

/**
 * The ⓘ button every page header shows — board 27, section 7: "Ngăn trợ
 * giúp theo ngữ cảnh". A thin client wrapper so `AdminPageHeader` (and
 * every Server Component page that renders it) doesn't itself need to
 * become a client component just to hold one boolean of state.
 */
export function PageHelpButton({ sectionId }: { sectionId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Trợ giúp trang này"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:size-9"
      >
        <span aria-hidden="true">ⓘ</span>
      </button>
      <HelpDrawer open={open} onClose={() => setOpen(false)} sectionId={sectionId} />
    </>
  );
}
