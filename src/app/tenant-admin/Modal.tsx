'use client';

import { useId, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useOverlayA11y } from '@/components/useOverlayA11y';
import { adminPanelTitleClassName } from './styles';

/**
 * A generic modal overlay for content a page wants to keep OUT of its
 * main vertical flow (Payments' full transaction table, Shipping's edit
 * form, Catalog's category manager) without inventing a second piece of
 * client state per page.
 *
 * Deliberately URL-driven rather than local useState: the caller renders
 * <Modal> only when its own `?modal=...` search param is present (see
 * payments/page.tsx), so the modal's content — often itself an async
 * Server Component reading the database — is fetched only while the
 * modal is actually open, and the open/closed state survives a reload,
 * a back button and a shared link exactly like every other admin filter
 * in this codebase.
 *
 * `closeHref` is the URL to return to; Escape, the backdrop and the ✕
 * button all resolve to the same navigation, so there is exactly one
 * definition of "closed" rather than three.
 *
 * Esc-to-close and the Tab focus trap come from useOverlayA11y, shared
 * with HelpDrawer and ConfirmDialog — this is the same shape, just
 * driven by a route change instead of a state setter.
 */
export function Modal({
  title,
  closeHref,
  children,
  widthClassName = 'max-w-2xl',
}: {
  title: string;
  closeHref: string;
  children: React.ReactNode;
  widthClassName?: string;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  function close() {
    router.push(closeHref);
  }
  useOverlayA11y(true, close, containerRef);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center">
      <Link
        href={closeHref}
        aria-hidden="true"
        tabIndex={-1}
        scroll={false}
        className="absolute inset-0"
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`admin-glass relative my-8 flex w-full ${widthClassName} flex-col gap-4 rounded-2xl bg-surface p-5 shadow-sm sm:p-6`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <h2 id={titleId} className={`${adminPanelTitleClassName} text-lg`}>
            {title}
          </h2>
          <Link
            href={closeHref}
            scroll={false}
            aria-label="Đóng"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            <span aria-hidden="true">✕</span>
          </Link>
        </div>
        <div className="flex max-h-[75vh] flex-col gap-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
