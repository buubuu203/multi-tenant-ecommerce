'use client';

import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useDictionary } from '@/lib/i18n/use-dictionary';
import { useOverlayA11y } from '@/components/useOverlayA11y';
import { adminButtonDangerClassName, adminButtonSecondaryClassName } from './styles';

/**
 * A real confirmation dialog — board 27, section 4: "Xác nhận nói rõ hậu
 * quả". Every destructive/irreversible action in this admin already
 * confirms (ConfirmActionForm, via `window.confirm()`), but a native
 * confirm() can only show one block of plain text: it cannot separate
 * "what is affected" from "can this be undone" from a lighter
 * alternative sitting right beside the destructive button, which is what
 * the design calls for (e.g. "Tắt banner thay vì xóa" next to "Xóa vĩnh
 * viễn"). This is that richer surface, for a caller that wants it.
 *
 * It does not replace ConfirmActionForm — that component's job (gate a
 * Server Action's submit behind a decision) is unchanged, and simple
 * cases should keep using it. ConfirmDialog is for the cases the design
 * explicitly calls out as needing more than one sentence: a destructive
 * batch action, a provider switch, publishing a new privacy version.
 *
 * Controlled, like every dialog in this codebase that needs to: the
 * caller owns `open` and decides what onConfirm actually does (call a
 * Server Action, submit a form, whatever) — this component only renders
 * the decision and reports which button was pressed.
 */
export function ConfirmDialog({
  open,
  title,
  impact,
  reversible,
  lighterAction,
  confirmLabel,
  cancelLabel,
  danger = true,
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  /** What is affected if the operator goes ahead. */
  impact: ReactNode;
  /** Whether this can be undone, stated plainly either way. */
  reversible: ReactNode;
  /** A lighter alternative shown beside Cancel, e.g. "Chuyển sang Lưu trữ". */
  lighterAction?: { label: string; onClick: () => void };
  confirmLabel: string;
  cancelLabel?: string;
  /** Whether the confirm button reads as destructive. Most callers do. */
  danger?: boolean;
  /** Disables every button while the confirmed action is in flight. */
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dict = useDictionary();
  const containerRef = useRef<HTMLDivElement>(null);
  useOverlayA11y(open, onCancel, containerRef);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-border bg-surface/90 p-6 shadow-2xl backdrop-blur-xl"
      >
        <h2 id="confirm-dialog-title" className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        <div className="flex flex-col gap-2 text-sm text-muted-foreground">
          <p>{impact}</p>
          <p>{reversible}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          {lighterAction && (
            <button
              type="button"
              onClick={lighterAction.onClick}
              disabled={pending}
              className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
            >
              {lighterAction.label}
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
          >
            {cancelLabel ?? dict.common.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className={
              danger
                ? `${adminButtonDangerClassName} min-h-11 lg:min-h-9`
                : 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9'
            }
          >
            {pending ? dict.common.working : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
