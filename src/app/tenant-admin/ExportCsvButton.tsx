"use client";

import { useState } from "react";
import { showToast } from "@/components/Toast";

/**
 * Downloads a tenant-scoped CSV export.
 *
 * Why a fetch + Blob rather than a plain <a download> or a Server Action:
 *
 *  - A plain link cannot report progress or failure. The download would
 *    either happen or silently not, and an authorization redirect would
 *    land the browser on a sign-in page instead of telling the merchant.
 *  - A Server Action cannot set Content-Disposition, so it cannot make the
 *    browser save a file; returning the CSV through the RSC payload and
 *    building the Blob here is the same work with an extra hop.
 *
 * So this calls the authorized GET route, which does its own
 * requireTenantAdmin(), and turns the response into a download. Credentials
 * ride along because it is a same-origin request. Nothing about the request
 * is attacker-controlled from this component: `dataset` is a literal passed
 * by the server-rendered page, never user input.
 */
/**
 * How long the object URL is kept alive after the click that starts the
 * download. One second is far longer than any browser needs to begin
 * reading the blob, and short enough that the CSV is not held in memory
 * in any meaningful way.
 */
const REVOKE_DELAY_MS = 1000;

export function ExportCsvButton({
  dataset,
  label,
  confirmMessage,
}: {
  dataset: "products" | "orders" | "customers";
  label: string;
  /** Board 10/30: "xác nhận xuất CSV nêu dữ liệu cá nhân" — shown via a
   * plain confirm() before the download starts, for the two datasets that
   * carry customer personal data (orders, customers). Omitted entirely
   * for products, which has none (admin-ui.test.ts's "Contains no
   * customer data" note on Catalog already says so). */
  confirmMessage?: string;
}) {
  const [pending, setPending] = useState(false);

  async function handleExport() {
    // Second layer against a double-click; the button is also disabled.
    if (pending) return;
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setPending(true);
    try {
      const response = await fetch(`/tenant-admin/exports/${dataset}`, {
        // Same-origin so the session cookie is sent; the route authorizes.
        credentials: "same-origin",
        headers: { Accept: "text/csv" },
      });

      if (!response.ok) {
        // Explicit, not a silent no-op: a merchant must know the export
        // did not happen. 404 here means the route declined, which for a
        // signed-in user means they are not this store's admin.
        showToast(
          response.status === 404
            ? "Không thể xuất với tài khoản này."
            : `Xuất thất bại (${response.status}). Vui lòng thử lại.`,
          "error",
        );
        return;
      }

      const blob = await response.blob();
      // Prefer the server's filename; fall back to a locally composed safe
      // one rather than trusting anything arbitrary.
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] ?? `${dataset}.csv`;

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Revoked on a LATER task, never in this one. anchor.click() only
      // queues the download; Chrome tolerates an immediate revoke, but
      // Firefox and older Safari can still be resolving the blob URL when
      // the current task ends, and revoking under them aborts the download
      // silently — the worst failure mode, because the merchant sees a
      // success toast and no file. Deferring costs nothing and is the
      // documented way to do this.
      //
      // Not a leak: the timer always fires and revokes exactly once, so the
      // blob is released whether or not this component is still mounted.
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);

      showToast(`Đã xuất ${label}.`, "success");
    } catch {
      showToast("Xuất thất bại. Vui lòng kiểm tra kết nối và thử lại.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={pending}
      aria-busy={pending}
      className="w-fit rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-surface-muted disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      {pending ? "Đang chuẩn bị…" : `Xuất ${label} (CSV)`}
    </button>
  );
}
