/**
 * A status pill for order, payment and product states.
 *
 * Replaces the per-page Record<string, string> colour maps that each page
 * previously defined for itself. Three reasons it is one component:
 *
 *  - the same status meant the same thing on three pages but could be
 *    styled differently on each;
 *  - colour alone must never carry meaning (WCAG 1.4.1), so every badge
 *    renders its LABEL as text and uses colour only to reinforce it;
 *  - a status nobody has styled yet falls back to a readable neutral
 *    rather than to invisible text.
 */
export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

export const TONE: Record<BadgeTone, string> = {
  success:
    "border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-400",
  warning:
    "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-400",
  danger:
    "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400",
  info: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300",
  neutral: "border-border bg-surface-muted text-muted-foreground",
};

/**
 * The shared meaning of each status across the admin. Centralised so
 * "cancelled" cannot read as a warning on one page and a failure on
 * another.
 */
const STATUS_TONE: Record<string, BadgeTone> = {
  // Order lifecycle
  pending: "warning",
  fulfilled: "success",
  cancelled: "neutral",
  // Payment lifecycle
  succeeded: "success",
  failed: "danger",
  expired: "neutral",
  // Product / variant lifecycle
  active: "success",
  draft: "warning",
  archived: "neutral",
};


/**
 * Vietnamese labels for the raw status tokens stored in the database.
 * Admin is Vietnamese-first (design board 10): a "Pending" / "Fulfilled"
 * badge was one of the last English strings on every order screen. A
 * prefixed label ("Thanh toán: pending", "payment: failed") has only its
 * tail translated, and an unknown token falls back to itself with its
 * first letter upper-cased.
 */
const STATUS_VI: Record<string, string> = {
  pending: "Chờ xử lý",
  fulfilled: "Đã hoàn tất",
  cancelled: "Đã hủy",
  canceled: "Đã hủy",
  succeeded: "Đã thanh toán",
  paid: "Đã thanh toán",
  failed: "Thất bại",
  expired: "Hết hạn",
  active: "Đang bán",
  draft: "Bản nháp",
  archived: "Lưu trữ",
};
const PREFIX_VI: Record<string, string> = { payment: "Thanh toán", order: "Đơn" };

export function statusLabel(raw: string): string {
  const i = raw.indexOf(": ");
  if (i > 0) {
    const head = raw.slice(0, i);
    return `${PREFIX_VI[head.toLowerCase()] ?? head}: ${statusLabel(raw.slice(i + 2))}`;
  }
  const hit = STATUS_VI[raw.trim().toLowerCase()];
  if (hit) return hit;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function toneForStatus(status: string | null | undefined): BadgeTone {
  if (!status) return "neutral";
  return STATUS_TONE[status.toLowerCase()] ?? "neutral";
}

export function StatusBadge({
  status,
  tone,
  className = "",
}: {
  /** Rendered as the visible label — never conveyed by colour alone. */
  status: string;
  /** Override the shared mapping only when a surface genuinely differs. */
  tone?: BadgeTone;
  className?: string;
}) {
  const resolved = tone ?? toneForStatus(status);
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE[resolved]} ${className}`}
    >
      {statusLabel(status)}
    </span>
  );
}
