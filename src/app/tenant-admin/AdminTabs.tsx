import Link from 'next/link';

/**
 * Shared tab strip for a page that merges several destinations into one
 * (board 10: Đơn hàng's "Cần chuẩn bị", Thanh toán's "Phương thức" /
 * "Giao dịch", Giao diện's four tabs).
 *
 * Plain links, not client state: each tab is its own URL (`?tab=…`), so
 * the back button works, a tab can be bookmarked or shared, and the page
 * stays a Server Component that fetches only what the selected tab needs.
 * This mirrors the status-filter tabs the Orders page already uses
 * (`aria-current`, not colour alone, for the selected one).
 */
export function AdminTabs({
  tabs,
  ariaLabel,
}: {
  tabs: readonly { key: string; label: string; href: string; active: boolean; count?: number }[];
  ariaLabel: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.active ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-10 ${
            tab.active
              ? 'border-transparent bg-foreground text-background'
              : 'border-border bg-surface hover:bg-surface-muted'
          }`}
        >
          {tab.label}
          {typeof tab.count === 'number' && (
            <span className="tabular-nums opacity-70">· {tab.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
