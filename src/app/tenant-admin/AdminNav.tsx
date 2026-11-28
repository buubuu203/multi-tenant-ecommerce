"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useDictionary } from "@/lib/i18n/use-dictionary";
import { useOverlayA11y } from "./useOverlayA11y";

/**
 * The Tenant Admin information architecture (board 10, "10 mục + Hướng dẫn
 * ghim cuối").
 *
 * Ten destinations, grouped the way a merchant actually works rather than
 * by data table: "Kinh doanh" (the day-to-day selling loop) and "Thiết lập"
 * (storefront + checkout configuration). "Hướng dẫn" is pinned last and is
 * deliberately NOT part of either group — it is help, not a business area.
 *
 * Four routes that used to be separate nav destinations are now reached as
 * TABS inside the section that absorbed them, and their old URLs redirect
 * rather than disappearing (see each route's page.tsx):
 *  - /tenant-admin/fulfillment        -> Đơn hàng, tab "Cần chuẩn bị"
 *  - /tenant-admin/payment-operations -> Thanh toán, tab "Giao dịch"
 *  - /tenant-admin/bank-transfer      -> Thanh toán, tab "Phương thức"
 *  - /tenant-admin/banners            -> Giao diện, tab "Banner"
 * Removing a route from this list is therefore not a loss of function —
 * ADMIN_INVENTORY.md's board-10 table is the audit trail for each one.
 *
 * Two deliberate omissions remain, because inventing a route would be worse
 * than an imperfect menu:
 *
 *  - There is no Discounts route. Discounts are configured per product
 *    inside the Catalog product editor, so Catalog is where they live.
 *  - /tenant-admin/products/new is an ACTION, not a destination. It is
 *    reached from Catalog's primary button and deliberately kept out of
 *    the sidebar, which lists places rather than verbs.
 */
type NavGroupKey = "business" | "settings";
type AdminNavLabelKey =
  | "overview"
  | "orders"
  | "customers"
  | "catalog"
  | "promotions"
  | "analytics"
  | "interface"
  | "payments"
  | "shipping"
  | "privacy";
const NAV_ITEMS: readonly { group: NavGroupKey; href: string; key: AdminNavLabelKey }[] = [
  // Kinh doanh
  { group: "business", href: "/tenant-admin", key: "overview" },
  { group: "business", href: "/tenant-admin/orders", key: "orders" },
  { group: "business", href: "/tenant-admin/customers", key: "customers" },
  { group: "business", href: "/tenant-admin/catalog", key: "catalog" },
  { group: "business", href: "/tenant-admin/vouchers", key: "promotions" },
  { group: "business", href: "/tenant-admin/analytics", key: "analytics" },
  // Thiết lập
  { group: "settings", href: "/tenant-admin/branding", key: "interface" },
  { group: "settings", href: "/tenant-admin/payments", key: "payments" },
  { group: "settings", href: "/tenant-admin/shipping", key: "shipping" },
  { group: "settings", href: "/tenant-admin/privacy", key: "privacy" },
] as const;

/** Pinned separately below the two groups — see module comment. */
const GUIDE_ITEM = { href: "/tenant-admin/help", key: "guide" } as const;

const GROUP_ORDER: { group: NavGroupKey; labelKey: string }[] = [
  { group: "business", labelKey: "commerce" },
  { group: "settings", labelKey: "settingsGroup" },
];

/**
 * One glyph per destination, drawn inline.
 *
 * Inline rather than an icon package: the admin needs eleven shapes, and a
 * dependency would ship a whole set to every page to draw them. Each is
 * decorative — `aria-hidden`, because the link's own text is already its
 * accessible name, and an icon that repeats that name just makes a screen
 * reader say everything twice.
 */
const ICON_PATHS: Record<string, string> = {
  "/tenant-admin": "M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5",
  "/tenant-admin/orders": "M4 7h16M4 12h16M4 17h10",
  "/tenant-admin/customers":
    "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm11.5 9v-1a4 4 0 0 0-3-3.9",
  "/tenant-admin/catalog": "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
  "/tenant-admin/vouchers": "M2 9.5 12 4l10 5.5M4.5 20V11m15 9V11M9 20v-5a3 3 0 1 1 6 0v5",
  "/tenant-admin/analytics": "M4 20V10m5 10V4m5 16v-7m5 7V8",
  "/tenant-admin/branding":
    "M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.6-1.4-.3-.4-.4-.8-.4-1.1 0-.8.7-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8Z",
  "/tenant-admin/payments": "M3 7h18v10H3V7Zm0 4h18",
  "/tenant-admin/shipping":
    "M3 7h11v9H3V7Zm11 3h4l3 3v3h-7v-6ZM7 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
  "/tenant-admin/privacy": "M12 3 5 6v5c0 4.5 2.9 8.3 7 10 4.1-1.7 7-5.5 7-10V6l-7-3Zm-3 9 2 2 4-4",
  "/tenant-admin/help": "M9.1 9a3 3 0 0 1 5.82 1c0 2-3 2-3 4M12 17h.01",
};

function NavIcon({ href }: { href: string }) {
  const d = ICON_PATHS[href];
  if (!d) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
      {href === "/tenant-admin/help" && <circle cx="12" cy="12" r="9" />}
    </svg>
  );
}

function isActive(href: string, pathname: string | null): boolean {
  // Overview is the index route, so it must match EXACTLY — every other
  // admin path begins with "/tenant-admin/", so a startsWith check would
  // mark Overview current on all of them.
  if (href === "/tenant-admin") return pathname === href;
  return pathname === href || Boolean(pathname?.startsWith(`${href}/`));
}

/**
 * Primary navigation: a persistent sidebar on desktop, a focus-trapped
 * drawer on small screens (board 10 + board 35: "Mobile nav là drawer có
 * focus trap, không đẩy nội dung").
 *
 * Unlike the previous inline disclosure (which pushed content down and
 * therefore needed no dialog semantics), a DRAWER overlays the page, so it
 * must behave as one: aria-modal, a labelled dialog role, a real focus
 * trap, and Escape/backdrop-click to close. useOverlayA11y is the same
 * hook HelpDrawer and ConfirmDialog already use for exactly this, so the
 * three overlays in this admin share one tested implementation rather than
 * three subtly different ones.
 */
export function AdminNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const dict = useDictionary();
  const adminDict = dict.admin as Record<string, string>;
  const drawerRef = useRef<HTMLDivElement>(null);
  useOverlayA11y(open, () => setOpen(false), drawerRef);

  // Every link's own onClick (below) closes the drawer on navigation —
  // the same mechanism the previous non-modal disclosure used. No extra
  // effect keyed on pathname: that would be a setState-during-effect
  // cascade for a case already handled at the moment of the click.

  const groups = GROUP_ORDER.map(({ group, labelKey }) => ({
    group,
    labelKey,
    label: adminDict[labelKey],
    items: NAV_ITEMS.filter((item) => item.group === group),
  }));

  const renderLink = (href: string, label: string, onNavigate?: () => void) => {
    const active = isActive(href, pathname);
    return (
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-11 items-center gap-2.5 rounded-full px-4 py-2 text-[15px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:min-h-9 ${
          active
            ? "bg-foreground font-semibold text-background"
            : "font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
        }`}
      >
        <NavIcon href={href} />
        {label}
      </Link>
    );
  };

  const navBody = (onNavigate?: () => void) => (
    <>
      {groups.map(({ group, label, items }) => (
        <div key={group} className="flex flex-col gap-1">
          <p
            id={`${panelId}-${group}`}
            className="px-3 pt-1 text-xs font-medium tracking-wide text-muted-foreground uppercase"
          >
            {label}
          </p>
          <ul aria-labelledby={`${panelId}-${group}`} className="flex flex-col gap-0.5">
            {items.map(({ href, key }) => (
              <li key={href}>{renderLink(href, adminDict[key], onNavigate)}</li>
            ))}
          </ul>
        </div>
      ))}
      {/* Ghim cuối: help, not a business area, so it sits below a rule
          rather than inside either group. */}
      <div className="mt-2 flex flex-col gap-0.5 border-t border-border pt-2">
        {renderLink(GUIDE_ITEM.href, adminDict[GUIDE_ITEM.key], onNavigate)}
      </div>
    </>
  );

  return (
    <nav aria-label={adminDict.navLabel ?? "Admin sections"} className="flex flex-col gap-2">
      {/* Desktop: always-visible sidebar, rendered once. */}
      <div className="hidden flex-col gap-4 lg:flex">{navBody()}</div>

      {/* Mobile: a real button that opens a focus-trapped drawer overlay —
          hidden on desktop, where the sidebar above is always visible and
          a trigger would be a control with nothing to do. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls={panelId}
        className="inline-flex min-h-11 items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:hidden"
      >
        <span>{dict.common.menu}</span>
        <span aria-hidden="true" className="text-muted-foreground">
          ☰
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          {/* Backdrop: click to close, decorative otherwise. */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            ref={drawerRef}
            id={panelId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col gap-4 overflow-y-auto bg-surface p-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span id={titleId} className="text-sm font-semibold">
                {dict.admin.tenantAdmin}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={dict.common.closeMenu}
                className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
            {navBody(() => setOpen(false))}
          </div>
        </div>
      )}
    </nav>
  );
}
