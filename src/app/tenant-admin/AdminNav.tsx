"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useDictionary } from "@/lib/i18n/use-dictionary";
import { useOverlayA11y } from "@/components/useOverlayA11y";
import { NAV_ICON_MARKUP } from "./admin-icons";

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
  | "reviews"
  | "questions"
  | "restock"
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
  { group: "business", href: "/tenant-admin/reviews", key: "reviews" },
  { group: "business", href: "/tenant-admin/questions", key: "questions" },
  { group: "business", href: "/tenant-admin/restock", key: "restock" },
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
function NavIcon({ href }: { href: string }) {
  const markup = NAV_ICON_MARKUP[href];
  if (!markup) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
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
