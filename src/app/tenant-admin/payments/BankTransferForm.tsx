'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import type { ActionResult } from '@/lib/action-result';
import { showToast } from '@/components/Toast';
import { shouldRequestConfirmation } from '@/components/confirm-policy';
import { ConfirmDialog } from '../ConfirmDialog';
import { mergeFormClassName } from '@/components/ActionForm';

/**
 * Board 29: "ConfirmDialog khi đổi Manual ↔ SePay" — the one spot in this
 * admin where the brief names ConfirmDialog specifically, rather than the
 * existing window.confirm()-based ConfirmActionForm every other
 * destructive/risky form in this admin uses. Scoped to this one form
 * rather than changing ConfirmActionForm itself (which ~10 other call
 * sites — banners, catalog, shipping, platform-admin — all still rely on
 * unchanged), so this is additive, not a replacement.
 *
 * Reuses confirm-policy.ts's shouldRequestConfirmation (the exact same
 * decision ConfirmActionForm makes) rather than a second copy of the rule
 * — only the PRESENTATION differs (a real dialog instead of a native
 * confirm()), not when a dialog is shown.
 */
export function BankTransferForm<T>({
  action,
  bankProvider,
  hasStoredBankConfig,
  className,
  children,
}: {
  action: (prevState: ActionResult<T> | null, formData: FormData) => Promise<ActionResult<T>>;
  /** The provider currently stored on the server — the value a submit is
   * compared against to decide whether anything would actually be lost. */
  bankProvider: string;
  hasStoredBankConfig: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  // Set right before a programmatic re-submit, so the SAME onSubmit
  // handler lets that one through instead of re-opening the dialog.
  const bypassConfirmRef = useRef(false);

  useEffect(() => {
    if (state?.success) showToast('Đã lưu chuyển khoản.', 'success');
  }, [state]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (bypassConfirmRef.current) {
      bypassConfirmRef.current = false;
      return;
    }
    const formData = new FormData(event.currentTarget);
    const needsConfirmation = shouldRequestConfirmation({
      skipConfirmation: !hasStoredBankConfig,
      confirmWhen: { field: 'provider', differsFrom: bankProvider },
      readField: (name) => String(formData.get(name) ?? ''),
    });
    if (!needsConfirmation) return;
    event.preventDefault();
    setConfirmOpen(true);
  }

  return (
    <>
      <form
        ref={formRef}
        action={formAction}
        onSubmit={handleSubmit}
        className={mergeFormClassName(className)}
        aria-busy={pending}
      >
        {children}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-foreground px-3.5 py-1.5 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            {pending ? 'Đang lưu…' : 'Lưu chuyển khoản'}
          </button>
          {state && !state.success && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {state.error}
            </p>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title="Đổi phương thức chuyển khoản?"
        impact="Cấu hình đã lưu cho phương thức hiện tại sẽ bị thay bằng các trường của phương thức bạn vừa chọn."
        reversible="Không khôi phục lại được từ đây — phải nhập lại thông tin của phương thức cũ nếu muốn quay lại."
        confirmLabel="Đổi phương thức"
        cancelLabel="Hủy"
        pending={pending}
        onConfirm={() => {
          setConfirmOpen(false);
          bypassConfirmRef.current = true;
          formRef.current?.requestSubmit();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
