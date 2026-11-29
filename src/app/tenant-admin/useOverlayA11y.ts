'use client';

import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared overlay accessibility behaviour for HelpDrawer and ConfirmDialog.
 *
 * Both are real modal overlays (unlike AdminNav's mobile disclosure, which
 * deliberately stays non-modal — see its own comment), so both owe a
 * focus trap, an Escape-to-close, and restoring focus to whatever was
 * focused before they opened. Written once so the two components cannot
 * drift: a dialog that silently loses its trap on one of them would be a
 * keyboard dead-end found only by someone actually tabbing through it.
 *
 * Deliberately NOT a focus-trap npm dependency: the behaviour needed here
 * (contain Tab/Shift+Tab within one container, close on Escape, restore
 * focus on unmount) is the same small shape ImageCropModal already
 * hand-rolls for Escape alone — this just completes it.
 */
export function useOverlayA11y(
  open: boolean,
  onClose: () => void,
  containerRef: React.RefObject<HTMLElement | null>,
) {
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Focus moves INTO the overlay on open — never left on the trigger
    // that opened it, which is what a real modal implies and what lets
    // Escape and Tab below act on the right subtree immediately.
    const container = containerRef.current;
    const firstFocusable = container?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (firstFocusable ?? container)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const current = containerRef.current;
      if (!current) return;
      const items = Array.from(current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null,
      );
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    // Capture phase: this overlay's own Escape must win over anything
    // else listening on the page while it is open.
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      // Restored on every close, including unmount — a merchant who
      // opened this from a button never loses their place on the page.
      previouslyFocused.current?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- containerRef is a ref object, stable by contract
  }, [open, onClose]);
}
