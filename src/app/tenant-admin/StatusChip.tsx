'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { type BadgeTone } from './StatusBadge';

// Same tone-to-colour map as StatusBadge, so a chip and a badge for the
// same status never disagree — duplicated rather than imported because
// StatusBadge's TONE map is private to that module (not exported) and
// this needs the border/background pairing, not just the badge shape.
const TONE: Record<BadgeTone, string> = {
  success:
    'border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-400',
  warning:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-400',
  danger: 'border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400',
  info: 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300',
  neutral: 'border-border bg-surface-muted text-muted-foreground',
};

/**
 * A status chip that carries its own definition (board 27, section 3:
 * "Trạng thái có định nghĩa") — e.g. "COD · chờ thanh toán" explaining
 * that COD always sits in "pending" until the merchant acts, because the
 * system never observes cash changing hands.
 *
 * Unlike StatusBadge (a static label, used wherever a row just needs to
 * show a state), this is a real `<button>`: the definition opens on
 * click AND on keyboard activation (Enter/Space, for free, since it is a
 * native button), closes on Escape or on an outside click, and the open
 * definition is linked to the button via `aria-describedby` so a screen
 * reader announces it together with the chip, not as an unrelated aside.
 * StatusBadge is not replaced by this — most rows only need the plain
 * label, and turning every one of them into a button would make the page
 * noisier to tab through, not more accessible.
 */
export function StatusChip({
  label,
  definition,
  tone = 'neutral',
}: {
  label: string;
  definition: string;
  tone?: BadgeTone;
}) {
  const [open, setOpen] = useState(false);
  const definitionId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-describedby={open ? definitionId : undefined}
        // No `capitalize`: StatusBadge uses it because its labels are
        // single English status words ("pending", "fulfilled"), where
        // capitalize and sentence-case are the same transform. StatusChip's
        // labels are whole Vietnamese phrases ("Cần xem lại"); CSS
        // `capitalize` title-cases EVERY word, which would wrongly render
        // that as "Cần Xem Lại". Callers pass the label already cased the
        // way it should display.
        className={`inline-flex min-h-11 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9 ${TONE[tone]}`}
      >
        {label}
        <span aria-hidden="true" className="opacity-70">
          ⓘ
        </span>
      </button>
      {open && (
        <div
          id={definitionId}
          role="status"
          className="absolute top-full left-0 z-30 mt-1.5 w-64 rounded-xl border border-border bg-surface p-3 text-xs leading-relaxed text-foreground shadow-lg"
        >
          {definition}
        </div>
      )}
    </div>
  );
}
