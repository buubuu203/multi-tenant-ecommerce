'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { useOverlayA11y } from '@/components/useOverlayA11y';
import { HELP_SECTIONS, type HelpSection } from './help/help-content';

function matches(section: HelpSection, query: string): boolean {
  const haystack = [
    section.title,
    section.purpose,
    section.use,
    ...section.canDo,
    ...section.concepts.flatMap((c) => [c.term, c.meaning]),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query.toLowerCase());
}

/**
 * Contextual help — board 27, section 7: "Ngăn trợ giúp theo ngữ cảnh".
 * A right-side panel on desktop, a bottom sheet on a phone (the SAME
 * element: only its position/sizing changes at the `lg` breakpoint, so
 * there is one implementation to keep correct, not two). Opened by a ⓘ
 * button on a page's header; closing it never navigates the admin away
 * from whatever the merchant was doing.
 *
 * Content is `HELP_SECTIONS` from help-content.ts — the one source for
 * this content, the full /tenant-admin/help page, and PageGuide. Search
 * is a plain client-side substring match; there is no dataset here large
 * enough to earn more than that.
 *
 * Esc and the Tab-trap come from `useOverlayA11y`, shared with
 * ConfirmDialog — this is the component the brief specifically names as
 * needing a focus trap, so this is where keyboard behaviour mattered
 * most to get right.
 */
export function HelpDrawer({
  open,
  onClose,
  sectionId,
}: {
  open: boolean;
  onClose: () => void;
  /** The current page's own help-content section, shown by default. */
  sectionId?: string;
}) {
  const dict = useDictionary();
  const containerRef = useRef<HTMLDivElement>(null);
  useOverlayA11y(open, onClose, containerRef);
  const [query, setQuery] = useState('');

  const currentSection = useMemo(
    () => HELP_SECTIONS.find((section) => section.id === sectionId),
    [sectionId],
  );

  const results = useMemo(() => {
    if (!query.trim()) return [];
    return HELP_SECTIONS.filter((section) => matches(section, query));
  }, [query]);

  if (!open) return null;

  const fullGuideHref = sectionId ? `/tenant-admin/help#${sectionId}` : '/tenant-admin/help';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={
          currentSection
            ? `${dict.admin.helpDrawerTitle} · ${currentSection.title}`
            : dict.admin.helpDrawerTitle
        }
        className="relative z-10 flex max-h-[70vh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl border border-border bg-surface/90 p-5 shadow-2xl backdrop-blur-xl lg:h-full lg:max-h-none lg:w-full lg:max-w-sm lg:rounded-t-none lg:rounded-l-3xl"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {currentSection ? `${dict.admin.helpDrawerTitle} · ${currentSection.title}` : dict.admin.helpDrawerTitle}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.common.close}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:size-9"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="sr-only">{dict.admin.helpDrawerSearchPlaceholder}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={dict.admin.helpDrawerSearchPlaceholder}
            className="min-h-11 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 lg:min-h-9"
          />
        </label>

        {query.trim() ? (
          <ul className="flex flex-col gap-1">
            {results.length === 0 && (
              <li className="text-sm text-muted-foreground">
                Không tìm thấy mục nào khớp &ldquo;{query}&rdquo;.
              </li>
            )}
            {results.map((section) => (
              <li key={section.id}>
                <Link
                  href={`/tenant-admin/help#${section.id}`}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-md px-2 py-2 text-sm transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9"
                >
                  {section.title}
                  <span aria-hidden="true" className="text-muted-foreground">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : currentSection ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold text-foreground">Bạn có thể làm gì</p>
              <p className="text-xs text-muted-foreground">{currentSection.canDo[0]}</p>
            </div>
            {currentSection.workflow[0] && (
              <div className="flex flex-col gap-1">
                <p className="text-xs font-semibold text-foreground">Quy trình thường dùng</p>
                <p className="text-xs text-muted-foreground">
                  {currentSection.workflow.join(' · ')}
                </p>
              </div>
            )}
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold text-foreground">Giới hạn cần biết</p>
              <p className="text-xs text-muted-foreground">{currentSection.limits[0]}</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Gõ để tìm trong hướng dẫn, hoặc mở hướng dẫn đầy đủ bên dưới.
          </p>
        )}

        <Link
          href={fullGuideHref}
          className="mt-auto inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium text-foreground underline transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9"
        >
          {dict.admin.helpDrawerOpenFull}
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
