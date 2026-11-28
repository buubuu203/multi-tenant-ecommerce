'use client';

import { useEffect, useState } from 'react';
import { useDictionary } from '@/lib/i18n/use-dictionary';

const STORAGE_PREFIX = 'tenant-admin:page-guide-hidden:';

function readHidden(pageId: string): boolean {
  try {
    return window.localStorage.getItem(`${STORAGE_PREFIX}${pageId}`) === '1';
  } catch {
    // Private browsing / storage blocked: default to shown, same as a
    // first visit. Never let a storage error break the page.
    return false;
  }
}

function writeHidden(pageId: string, hidden: boolean) {
  try {
    if (hidden) window.localStorage.setItem(`${STORAGE_PREFIX}${pageId}`, '1');
    else window.localStorage.removeItem(`${STORAGE_PREFIX}${pageId}`);
  } catch {
    // Nothing to do — the dismiss still works for this visit, it just
    // will not be remembered on the next one.
  }
}

/**
 * The "Dùng để / Không dùng để" strip at the top of a page (board 27,
 * section 1: "Dải giới thiệu trang").
 *
 * Content comes from `use`/`notUse` on the page's own `HelpSection` in
 * help-content.ts — never written twice. Dismissing it is remembered
 * PER PAGE (keyed by `pageId`, e.g. a route) via localStorage, so a
 * merchant who has already read it does not see it again on every visit,
 * but a ⓘ affordance stays in its place so it is never gone for good.
 *
 * Deliberately does not read `window.localStorage` during render — the
 * banner starts visible on the server and on first paint, then hides
 * itself in an effect if this page was previously dismissed. That one
 * frame of "briefly visible" is preferable to a hook that throws on the
 * server or a hydration mismatch warning.
 */
export function PageGuide({
  pageId,
  use,
  notUse,
}: {
  /** Stable per-page key, e.g. "tong-quan" or the route itself. */
  pageId: string;
  use: string;
  notUse: string;
}) {
  const dict = useDictionary();
  const [hidden, setHidden] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Reading localStorage is a read of an external, browser-only system
    // (same category as ImageCropModal's URL.createObjectURL) — it has no
    // synchronous, render-safe form, because `window` does not exist
    // during the server render this client component also goes through.
    // There is no way to know the real value before mount, so this effect
    // exists specifically to set it once that becomes possible.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    setHidden(readHidden(pageId));
  }, [pageId]);

  function hide() {
    setHidden(true);
    writeHidden(pageId, true);
  }

  function reopen() {
    setHidden(false);
    writeHidden(pageId, false);
  }

  // Avoids a one-frame flash of the full banner on a repeat visit that
  // had already dismissed it: before the effect above has run, render
  // nothing rather than guessing. This is the one deliberate exception
  // to "always render something on the server" in this component — an
  // empty fragment is a safe, inert default either way.
  if (!mounted) return null;

  if (hidden) {
    return (
      <button
        type="button"
        onClick={reopen}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9"
      >
        <span aria-hidden="true">ⓘ</span>
        {dict.admin.pageGuideReopenButton}
      </button>
    );
  }

  return (
    <section
      aria-label={dict.admin.pageGuideReopenButton}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-muted admin-glass p-4 sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {dict.admin.pageGuideUseLabel}
          </p>
          <p className="text-sm text-foreground">{use}</p>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {dict.admin.pageGuideNotUseLabel}
          </p>
          <p className="text-sm text-foreground">{notUse}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={hide}
        className="inline-flex min-h-11 w-fit items-center rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9"
      >
        {dict.admin.pageGuideHideButton}
      </button>
    </section>
  );
}
