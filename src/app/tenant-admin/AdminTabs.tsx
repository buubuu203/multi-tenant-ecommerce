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
    <nav aria-label={ariaLabel} className="flex flex-wrap gap-1 border-b border-border">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.active ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9 ${
            tab.active
              ? 'border-foreground text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          {tab.label}
          {typeof tab.count === 'number' && (
            <span className="tabular-nums opacity-70">{tab.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
