'use client';

import { useActionState, useEffect } from 'react';
import type { ActionResult } from '@/lib/action-result';
import { showToast } from './Toast';

// Generic form + Server Action wrapper shared by Platform Admin and Tenant
// Admin — contains no area-specific behavior, just useActionState wiring,
// typed inline error display, and (new) a success toast + pending label.
//
// Success feedback: `successMessage` fires a toast exactly once per actual
// action completion — the effect is keyed on the `state` object itself,
// which useActionState only replaces when a real result comes back (never
// on an unrelated re-render), so this can't double-fire or fire on mount.
// Omitting `successMessage` keeps a form silent on success, same as
// before this change — no existing caller's behavior changes unless it
// opts in.
/**
 * The default vertical rhythm for a form that does not bring its own
 * layout. Children previously rendered as bare siblings of the submit
 * button, so a form with no `className` had NO spacing at all between
 * its labels, fields, checkboxes and that button — which is what made
 * Payments and the shipping-method forms read as one dense block.
 */
export const actionFormLayoutClassName = 'flex flex-col gap-3';

/**
 * Whether the caller has already taken responsibility for laying the
 * form out. Several callers deliberately use a ROW (`flex items-end
 * gap-2` for an inline stock control, `inline-flex` inside a table
 * cell); adding `flex flex-col` to those would rotate them. So the base
 * layout is applied only when the caller names no display utility of its
 * own, and the caller's classes are always preserved either way.
 */
export function callerOwnsFormLayout(className?: string): boolean {
  return /\b(flex|inline-flex|grid|inline-grid|block|inline-block|contents)\b/.test(
    className ?? '',
  );
}

export function mergeFormClassName(className?: string): string {
  if (callerOwnsFormLayout(className)) return className ?? '';
  return [actionFormLayoutClassName, className].filter(Boolean).join(' ');
}

export function ActionForm<T>({
  action,
  children,
  submitLabel,
  pendingLabel = 'Đang xử lý…',
  successMessage,
  className,
  disabled = false,
  variant = 'default',
  submitAriaLabel,
  submitButtonClassName,
  stickyFooter = false,
  footerNote,
}: {
  action: (prevState: ActionResult<T> | null, formData: FormData) => Promise<ActionResult<T>>;
  children: React.ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  successMessage?: string;
  className?: string;
  // Step 50: lets a caller block submission for a reason ActionForm itself
  // has no visibility into (e.g. a child upload still in flight) — kept as
  // a plain boolean rather than anything media-specific, since this
  // component is shared by both Tenant Admin and Platform Admin forms with
  // no media concept at all.
  disabled?: boolean;
  /**
   * "danger" gives a destructive action the same visual weight it has on
   * ConfirmActionForm, so a Remove/Delete control never renders as a filled
   * primary competing with the Save beside it. Default is unchanged, so no
   * existing caller is affected.
   */
  variant?: 'default' | 'danger';
  /**
   * Overrides the submit button's accessible name while leaving its visible
   * text alone. Needed where the same action repeats per row: a column of
   * buttons all named "Save variant" is indistinguishable to a screen
   * reader listing them out of context.
   */
  submitAriaLabel?: string;
  /** Allows a caller to use its own design-system button without changing form layout. */
  submitButtonClassName?: string;
  /**
   * Board 31: "thanh lưu dính đáy" — a long form (product creation, with
   * media still uploading) keeps Save reachable without scrolling.
   * Defaults to false, so every other existing caller is byte-identical
   * to before this prop existed.
   */
  stickyFooter?: boolean;
  /**
   * Shown beside the submit button whenever the form owns its own
   * layout — e.g. a status note ("Còn file đang tải"), or a real
   * `<button type="reset">` that discards edits back to their loaded
   * values (native form reset, no JS, no extra request). Omitted by
   * every existing caller, so this is additive only.
   */
  footerNote?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);

  useEffect(() => {
    if (state?.success && successMessage) {
      showToast(successMessage, 'success');
    }
  }, [state, successMessage]);

  // When ActionForm owns the layout it also owns the separation before the
  // submit button: a rule and real space, so Save never sits flush against
  // the last field. Row-layout callers keep the previous flat structure.
  const ownsLayout = !callerOwnsFormLayout(className);

  const submit = (
    <>
      <button
        type="submit"
        aria-label={submitAriaLabel}
        // `pending` alone already prevents a second submission while one
        // is in flight (React ignores further calls to a pending action,
        // but disabling the button is the visible half of that guarantee
        // — a user should never see a clickable button do nothing).
        disabled={pending || disabled}
        className={
          submitButtonClassName ??
          (variant === 'danger'
            ? 'rounded-md border border-red-300 px-3.5 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950'
            : 'rounded-md bg-foreground px-3.5 py-1.5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground')
        }
      >
        {pending ? pendingLabel : submitLabel}
      </button>
      {state && !state.success && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
    </>
  );

  const footer = stickyFooter ? (
    <div className="sticky bottom-4 z-10 flex justify-end">
      <div className="flex flex-wrap items-center gap-3 rounded-full bg-surface px-4 py-2 shadow-lg ring-1 ring-border">
        {footerNote && <span className="text-xs text-muted-foreground">{footerNote}</span>}
        {submit}
      </div>
    </div>
  ) : ownsLayout ? (
    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
      {footerNote}
      {submit}
    </div>
  ) : (
    // A caller that already owns its layout (its className names `flex`,
    // `grid`, etc. for its OWN fields) skips the border-t row above, so
    // footerNote has to ride along here too — otherwise a caller whose
    // field wrapper happens to say `flex` (e.g. a tall product form using
    // `flex flex-col gap-8` for its own spacing) would silently lose a
    // footerNote it passed, with no error and no visual sign why.
    <>
      {footerNote}
      {submit}
    </>
  );

  return (
    <form action={formAction} className={mergeFormClassName(className)} aria-busy={pending}>
      {children}
      {footer}
    </form>
  );
}
