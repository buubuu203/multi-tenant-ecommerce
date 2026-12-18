import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { StatusBadge, toneForStatus } from '../src/app/tenant-admin/StatusBadge';
import { callerOwnsFormLayout, mergeFormClassName } from '../src/components/ActionForm';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Source with comments stripped — line comments FIRST, so a // comment
 *  mentioning a path cannot be read as an opening block comment. */
function readCode(relativePath: string): string {
  return readFileSync(join(root, relativePath), 'utf8')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}
function adminPages(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(root, dir))) {
    const rel = `${dir}/${entry}`;
    if (statSync(join(root, rel)).isDirectory()) out.push(...adminPages(rel));
    else if (entry === 'page.tsx') out.push(rel);
  }
  return out;
}

const TENANT_PAGES = adminPages('src/app/tenant-admin');

// ---------- StatusBadge ----------

test('a status renders its LABEL as text, never colour alone', () => {
  // WCAG 1.4.1: colour must not be the only way meaning is conveyed.
  const el = StatusBadge({ status: 'fulfilled' });
  assert.equal(el.props.children, 'Đã hoàn tất', 'the (Vietnamese) label itself must be rendered');
});

test('the status-to-tone mapping is shared, so one status reads the same everywhere', () => {
  assert.equal(toneForStatus('fulfilled'), 'success');
  assert.equal(toneForStatus('succeeded'), 'success');
  assert.equal(toneForStatus('active'), 'success');
  assert.equal(toneForStatus('pending'), 'warning');
  assert.equal(toneForStatus('draft'), 'warning');
  assert.equal(toneForStatus('failed'), 'danger');
  assert.equal(toneForStatus('cancelled'), 'neutral');
  assert.equal(toneForStatus('archived'), 'neutral');
});

test('an unmapped or missing status degrades to a readable neutral', () => {
  // Never an unstyled/invisible badge for a status nobody has mapped yet.
  assert.equal(toneForStatus('something-new'), 'neutral');
  assert.equal(toneForStatus(null), 'neutral');
  assert.equal(toneForStatus(undefined), 'neutral');
  assert.equal(toneForStatus(''), 'neutral');
});

test('status matching is case-insensitive', () => {
  assert.equal(toneForStatus('Fulfilled'), 'success');
  assert.equal(toneForStatus('PENDING'), 'warning');
});

test('an explicit tone can override the shared mapping', () => {
  const el = StatusBadge({ status: 'Default', tone: 'info' });
  assert.match(String(el.props.className), /blue/);
});

// ---------- AdminPageHeader ----------

test('the page header owns the single h1 of each page', () => {
  // The sidebar card carries the store name as plain text, so the page title
  // in AdminPageHeader is the page's one h1.
  const src = readCode('src/app/tenant-admin/AdminPageHeader.tsx');
  assert.equal((src.match(/<h1/g) ?? []).length, 1);
});

test('the page header wraps rather than overflowing on narrow screens', () => {
  const src = readCode('src/app/tenant-admin/AdminPageHeader.tsx');
  assert.match(src, /flex-col/, 'stacks by default');
  assert.match(src, /sm:flex-row/, 'only goes horizontal when there is room');
  assert.match(src, /flex-wrap/, 'actions wrap rather than overflow');
});

const REDIRECT_ONLY_ROUTES = [
  '/fulfillment/',
  '/payment-operations/',
  '/bank-transfer/',
  '/banners/',
];

test('every Tenant Admin page uses the shared header', () => {
  for (const page of TENANT_PAGES) {
    // A print route renders a DOCUMENT, not an admin screen: the admin
    // header is deliberately absent so it never reaches paper. It has its
    // own heading structure, asserted in tests/order-print.test.ts.
    if (page.includes('/print/')) continue;
    // Board 10: these four routes now render nothing but a redirect() —
    // their content (and its AdminPageHeader) moved to the tab that
    // absorbed them, asserted against the new file paths below.
    if (REDIRECT_ONLY_ROUTES.some((route) => page.includes(route))) continue;
    assert.match(readCode(page), /<AdminPageHeader/, `${page} must use AdminPageHeader`);
  }
});

test('a redirect-only compatibility route authorizes, then redirects, and renders nothing else', () => {
  for (const route of REDIRECT_ONLY_ROUTES) {
    const page = TENANT_PAGES.find((p) => p.includes(route));
    assert.ok(page, `expected a page.tsx under ${route}`);
    const src = readCode(page!);
    assert.match(src, /requireTenantAdmin\(/, `${page} must still authorize itself`);
    assert.match(src, /redirect\(/, `${page} must redirect`);
    assert.doesNotMatch(src, /<AdminPageHeader/, `${page} renders nothing of its own any more`);
  }
});

test("no route renders its own shell inside the layout's", () => {
  // products/new used to wrap itself in its own <TenantTheme> and <main>,
  // which under the dashboard shell meant a <main> nested inside the
  // layout's <main> — two main landmarks on one page — plus a second theme
  // provider and two branding queries that existed only to feed it.
  for (const page of TENANT_PAGES) {
    const code = readCode(page);
    assert.doesNotMatch(code, /<main/, `${page} must not render a second main landmark`);
    assert.doesNotMatch(code, /<TenantTheme/, `${page} must not render a second theme provider`);
  }
  // The layout is the one place that owns them.
  const layout = readCode('src/app/tenant-admin/layout.tsx');
  assert.equal((layout.match(/<main/g) ?? []).length, 1);
  assert.match(layout, /<TenantTheme/);
});

// ---------- heading hierarchy and landmarks ----------

test('exactly one h1 per page, owned by AdminPageHeader, and no page adds another', () => {
  const layout = readCode('src/app/tenant-admin/layout.tsx');
  assert.equal((layout.match(/<h1/g) ?? []).length, 0, 'the layout renders no h1');
  for (const page of TENANT_PAGES) {
    assert.doesNotMatch(readCode(page), /<h1/, `${page} must not render a second h1`);
  }
});

test('the admin layout provides header, nav and main landmarks', () => {
  const layout = readCode('src/app/tenant-admin/layout.tsx');
  assert.match(layout, /<aside|<header/, 'sidebar/header landmark');
  assert.match(layout, /<main/, 'main landmark');
  const nav = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(nav, /<nav/, 'nav landmark');
  assert.match(nav, /aria-label=/, 'the nav is named, since a page may have several');
});

// ---------- navigation ----------

test('the active nav link is marked with aria-current', () => {
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /aria-current=\{active \? "page" : undefined\}/);
});

test('Overview matches exactly, so it does not light up on every sub-route', () => {
  // Every other admin path begins with "/tenant-admin/", so a startsWith
  // check would mark Overview current on all of them.
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /href === "\/tenant-admin"\) return pathname === href/);
});

test('navigation never scrolls horizontally', () => {
  // WCAG 1.4.10 Reflow: content should not require two-dimensional
  // scrolling. The sidebar stacks vertically; nothing here may reintroduce
  // a horizontal strip that hides destinations off-screen.
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.doesNotMatch(src, /overflow-x-auto/);
  assert.match(src, /flex-col/);
});

test('every admin route is reachable from the navigation', () => {
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  for (const page of TENANT_PAGES) {
    const route = page
      .replace('src/app', '')
      .replace('/page.tsx', '')
      .replace(/^\/tenant-admin$/, '/tenant-admin');
    // products/new is reached from the Catalog page's primary action, not
    // from the top-level nav, which stays at section level. Print routes
    // belong to one order and are reached from that order's own row, and
    // a single order's detail page is reached from the list and from
    // Fulfillment — the nav lists sections, not individual records.
    // Board 10: fulfillment/payment-operations/bank-transfer/banners are
    // each now a redirect-only compatibility route into a tab elsewhere
    // (Đơn hàng, Thanh toán, Giao diện) — reachable, just not from the nav.
    if (
      route.includes('/products/new') ||
      route.includes('/print') ||
      route.includes('/customers/[') ||
      route.includes('/orders/[') ||
      route.includes('/help') ||
      route.includes('/fulfillment') ||
      route.includes('/payment-operations') ||
      route.includes('/bank-transfer') ||
      route.includes('/banners')
    ) {
      continue;
    }
    assert.ok(src.includes(`"${route}"`), `${route} must appear in the nav`);
  }
});

// ---------- orders list ----------

test('the orders list has no horizontally-scrolling wide table', () => {
  // The 790px min-width table was the reflow problem at 375px.
  const src = readCode('src/app/tenant-admin/orders/page.tsx');
  assert.doesNotMatch(src, /min-w-\[790px\]/);
});

test('each order is rendered once, as a table row that opens its own page', () => {
  const src = readCode('src/app/tenant-admin/orders/page.tsx');

  // One pass renders the list (the page once mapped `orders` twice).
  const listRenders = (src.match(/orders\.map\(/g) ?? []).length;
  assert.equal(listRenders, 1, 'exactly one pass renders the list');

  // Board 10: a table (Mã đơn / Khách hàng / Ngày đặt / Tổng / Thanh toán /
  // Giao hàng) whose rows link to /tenant-admin/orders/[id], not a side panel.
  assert.match(src, /<table/);
  assert.match(src, /href=\{`\/tenant-admin\/orders\/\$\{order\.id\}`\}/);
  assert.doesNotMatch(src, /params\.selected/);
  assert.doesNotMatch(src, /OrderDetailView/);
});

test('the selection checkbox keeps its accessible name and bulk-form wiring', () => {
  const src = readCode('src/app/tenant-admin/orders/page.tsx');
  assert.match(src, /aria-label=\{`Chọn đơn \$\{order\.id\}`\}/);
  assert.match(src, /form="bulk-orders-form"/);
  assert.match(src, /name="orderIds"/);
  // Board 10/28: each checkbox also carries its own order status, so
  // BulkOrderStatusForm can tell a valid selection from an invalid one
  // without a second fetch.
  assert.match(src, /data-status=\{order\.status\}/);
});

test('money uses .money and identifiers use monospace, not the reverse', () => {
  const src = readCode('src/app/tenant-admin/orders/page.tsx');
  assert.match(src, /className="money/, 'monetary values carry .money');
  assert.match(src, /font-mono/, 'order ids stay monospace');
  // The id is secondary: shortened in the summary, full value in detail.
  assert.match(src, /order\.id\.slice\(0, 8\)/);
});

test('dates are machine-readable and unambiguous', () => {
  const src = readCode('src/app/tenant-admin/orders/page.tsx');
  assert.match(src, /<time\s+dateTime=/, 'a machine-readable value is exposed');
  // A US numeric format on a Vietnamese store is a real misreading risk.
  assert.doesNotMatch(src, /toLocaleDateString\("en-US"\)/);
});

test("the orders list distinguishes 'none yet' from 'none matching'", () => {
  const src = readCode('src/app/tenant-admin/orders/page.tsx');
  assert.match(src, /Không có đơn nào khớp với bộ lọc này/);
  assert.match(src, /Chưa có đơn hàng nào/);
});

// ---------- catalog ----------

test('the catalog has no horizontally-scrolling product table', () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.doesNotMatch(src, /min-w-\[620px\]/);
});

test('the catalog keeps its export copy and its no-customer-data note', () => {
  // Board 14 requires every admin label be Vietnamese — the GUARANTEE (no
  // customer data in the export) is what must survive translation, not
  // the literal English sentence. See the orders-export test below for
  // the same pattern.
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.match(src, /Không chứa dữ liệu khách hàng/);
});

test("the catalog distinguishes 'none yet' from 'none matching'", () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.match(src, /Không có sản phẩm khớp với bộ lọc này/);
  assert.match(src, /Chưa có sản phẩm nào/);
});

// ---------- regressions the redesign must not undo ----------

test('the orders export keeps its personal-data warning (in the confirm step), translated', () => {
  // Board 10 requires every admin label be Vietnamese — the GUARANTEE
  // (customer personal data is named before export) is what must survive
  // the redesign, not the literal English sentence.
  const src = readFileSync(join(root, 'src/app/tenant-admin/orders/page.tsx'), 'utf8');
  assert.match(src, /File chứa dữ liệu cá nhân của khách/);
  for (const field of ['tên', 'email', 'điện thoại', 'địa chỉ giao hàng']) {
    assert.ok(src.includes(field), `the warning must still name ${field}`);
  }
  assert.match(src, /không còn được bảo vệ bởi đăng nhập/);
  // Board 10: "xác nhận xuất CSV nêu dữ liệu cá nhân" — a confirm(), not
  // just adjacent static text, now gates the export itself.
  assert.match(src, /confirmMessage=/);
});

test('bulk confirmation from 664bac2 survives the redesign', () => {
  const src = readCode('src/app/tenant-admin/BulkOrderStatusForm.tsx');
  assert.match(src, /onSubmit=/);
  assert.match(src, /window\.confirm\(/);
  assert.match(src, /bulkOrderStatusConfirmMessage\(/);
  assert.match(src, /NO_SELECTION_ERROR/);
  // Board 10/28 adds a second disable condition (an invalid order in the
  // selection) alongside `pending` — see bulk-order-status.test.ts.
  assert.equal((src.match(/disabled=\{pending \|\| blocked\}/g) ?? []).length, 2);
});

test('the destructive bulk action is styled differently from the safe one', () => {
  // Cancelling releases inventory and cannot be undone; it must not look
  // identical to the harmless action beside it.
  const src = readCode('src/app/tenant-admin/BulkOrderStatusForm.tsx');
  assert.match(src, /adminButtonDangerClassName/);
  assert.match(src, /adminButtonSecondaryClassName/);
});

test('the bulk toolbar announces the selection count', () => {
  const src = readCode('src/app/tenant-admin/BulkOrderStatusForm.tsx');
  assert.match(src, /role="status"/, 'the count change is announced, not just drawn');
  assert.match(src, /selectedCount/);
});

test('the danger button variant carries its own focus ring', () => {
  // So the distinction from a safe action survives keyboard navigation.
  const styles = readCode('src/app/tenant-admin/styles.ts');
  assert.match(styles, /adminButtonDangerClassName[\s\S]*?focus-visible:outline-red-600/);
});

// ---------- dashboard shell: sidebar + mobile disclosure ----------

test('navigation is grouped, and every group is named for assistive tech', () => {
  // Board 10: two groups — "Kinh doanh" (business) and "Thiết lập"
  // (settings) — named via the shared dictionary (commerce/settingsGroup),
  // not hardcoded English, now that AdminNav is i18n-driven.
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /labelKey: "commerce"/, 'the Kinh doanh group must exist');
  assert.match(src, /labelKey: "settingsGroup"/, 'the Thiết lập group must exist');
  // A visible label that also names the list, rather than a heading that
  // would compete with the page's own h1/h2 outline.
  assert.match(src, /aria-labelledby=\{`\$\{panelId\}-\$\{group\}`\}/);
});

test('the mobile menu is a real drawer with a focus trap, not a non-modal disclosure', () => {
  // Board 10 + board 35: "Mobile nav là drawer có focus trap, không đẩy
  // nội dung" — the previous non-overlay disclosure (which deliberately
  // avoided dialog semantics) is replaced by a real overlay, so it now
  // OWES a focus trap, aria-modal and a labelled dialog role — sharing
  // useOverlayA11y with HelpDrawer and ConfirmDialog rather than a fourth,
  // subtly different implementation.
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /aria-expanded=\{open\}/, 'the trigger reports its state');
  assert.match(src, /aria-controls=\{panelId\}/, 'the trigger names what it controls');
  assert.match(src, /role="dialog"/, 'a real overlay now owns dialog semantics');
  assert.match(src, /aria-modal="true"/);
  assert.match(
    src,
    /import \{ useOverlayA11y \} from "@\/components\/useOverlayA11y"/,
    'shares the one focus-trap implementation',
  );
  assert.match(src, /useOverlayA11y\(open, \(\) => setOpen\(false\), drawerRef\)/);
  // It does not push content down any more — it overlays it.
  assert.match(src, /fixed inset-0/);
});

test('the menu trigger is a real button that opens the drawer', () => {
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /<button\s+type="button"/, 'a real button, not a div');
  assert.match(src, /onClick=\{\(\) => setOpen\(true\)\}/, 'it opens the drawer');
  // Closing has its own control inside the drawer (a labelled ✕ button),
  // so the trigger's name does not need to flip between two states.
  assert.match(src, /aria-label=\{dict\.common\.closeMenu\}/);
});

test('Escape closes the mobile menu', () => {
  // Handled by the shared useOverlayA11y hook (see useOverlayA11y.ts),
  // not reimplemented inline here.
  const hook = readCode('src/components/useOverlayA11y.ts');
  assert.match(hook, /event\.key === 'Escape'/);
  assert.match(hook, /addEventListener\('keydown'/);
  assert.match(hook, /removeEventListener\('keydown'/, 'the listener is cleaned up');
  const nav = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(nav, /useOverlayA11y\(open, \(\) => setOpen\(false\), drawerRef\)/);
});

test('navigating closes the mobile menu without a state write during render', () => {
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /onClick=\{\(\) => setOpen\(false\)\}/);
});

test('the nav list is rendered once, so no duplicate links reach assistive tech', () => {
  // Shown or hidden with CSS rather than rendered twice for two
  // breakpoints — a second copy of every link would be a second set of
  // tab stops and duplicate accessible names.
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.equal((src.match(/groups\.map\(/g) ?? []).length, 1, 'one render of the groups');
  // Desktop sidebar is hidden (display:none) below lg; the drawer only
  // mounts while open, so the two copies are never exposed together.
  assert.match(src, /className="hidden flex-col gap-4 lg:flex"/);
  assert.match(src, /\{open && \(|\{open \?/);
});

test('the active route is not signalled by colour alone', () => {
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /aria-current=\{active \? "page" : undefined\}/, 'exposed to assistive tech');
  assert.match(src, /font-semibold/, 'and a weight change, not just a hue');
});

test('touch targets meet the minimum size', () => {
  // WCAG 2.2 SC 2.5.8 asks for 24x24 CSS px; 44px is the long-standing
  // touch guidance, so the mobile links and trigger use min-h-11 (44px)
  // and relax to min-h-9 only on desktop where a pointer is precise.
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(src, /min-h-11/);
  assert.match(src, /lg:min-h-9/);
});

test('the shell lays out as a grid that cannot overflow horizontally', () => {
  const layout = readCode('src/app/tenant-admin/layout.tsx');
  assert.match(layout, /grid-cols-1/, 'single column on small screens');
  assert.match(layout, /lg:grid-cols-\[260px_minmax\(0,1fr\)\]/, 'sidebar only at lg and up');
  // minmax(0,1fr) is load-bearing: a plain 1fr lets a wide child force the
  // column past the viewport and reintroduce horizontal scrolling.
  assert.match(layout, /minmax\(0,1fr\)/);
  assert.match(layout, /min-w-0/, 'the main region may shrink below its content');
});

test('the sidebar is page furniture, never an overlay that traps focus', () => {
  const layout = readCode('src/app/tenant-admin/layout.tsx');
  assert.match(layout, /<aside/);
  assert.match(layout, /lg:sticky/, 'sticky so it stays reachable down a long list');
  assert.doesNotMatch(layout, /fixed inset-0/, 'never covers the page');
});

test('every navigable route appears in the grouped navigation', () => {
  const src = readCode('src/app/tenant-admin/AdminNav.tsx');
  for (const page of TENANT_PAGES) {
    const route = page.replace('src/app', '').replace('/page.tsx', '');
    // products/new is an action reached from Catalog's primary button, not
    // a destination; the sidebar lists places rather than verbs. A print
    // route is per-order and is reached from the order itself.
    // A per-customer page belongs to one record and is reached from the
    // customer list, exactly like a print route is reached from an order.
    // Board 10: the user guide is now PINNED at the end of the sidebar
    // (not skipped — it is asserted reachable like everything else).
    // fulfillment/payment-operations/bank-transfer/banners are each now a
    // redirect-only compatibility route into a tab elsewhere, so they are
    // reachable without being a nav destination in their own right.
    if (
      route.includes('/products/new') ||
      route.includes('/print') ||
      route.includes('/customers/[') ||
      route.includes('/orders/[') ||
      route.includes('/fulfillment') ||
      route.includes('/payment-operations') ||
      route.includes('/bank-transfer') ||
      route.includes('/banners')
    ) {
      continue;
    }
    assert.ok(src.includes(`"${route}"`), `${route} must be reachable from the nav`);
  }
});

test('products/new stays reachable even though it is not in the nav', () => {
  const catalog = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.match(catalog, /href="\/tenant-admin\/products\/new"/);
});

// --- The surface system -----------------------------------------------
//
// These assert the structural half of the redesign: that configuration
// routes are built from named sections on the page canvas rather than
// forms stacked in one page-sized card, and that every state a merchant
// acts on is carried by text. They say nothing about how any of it
// looks — that is only answerable in a browser.

test('no admin route nests its content in a page-sized outer card', () => {
  // adminSectionClassName is the old page-card. A card holding cards
  // reads as one slab, which is what flattened these screens.
  for (const page of TENANT_PAGES) {
    const src = readCode(page);
    if (page.includes('/products/new')) continue; // a single centred form, legitimately one card
    assert.doesNotMatch(
      src,
      /adminSectionClassName/,
      `${page} should compose panels on the canvas instead of one outer card`,
    );
  }
});

test('configuration routes group their settings into labelled sections', () => {
  for (const route of ['payments', 'shipping', 'branding']) {
    const src = readCode(`src/app/tenant-admin/${route}/page.tsx`);
    assert.match(src, /adminPanelClassName/, `${route} builds sections from the shared panel`);
    assert.match(
      src,
      /aria-labelledby=/,
      `${route}'s sections must be named for assistive technology`,
    );
  }
});

test('enabled, default and stock states are words, not only colour', () => {
  const shipping = readCode('src/app/tenant-admin/shipping/page.tsx');
  assert.match(shipping, /["']Đã bật["']/, 'an enabled method says so');
  assert.match(shipping, /status=["']Mặc định["']/, 'the default method says so');

  const payments = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.match(payments, /StatusBadge/, 'payment methods use the shared badge');

  // Board 14: translated per the 100%-Vietnamese rule — the guarantee
  // (stock state is a word, not only colour) is what must survive, not
  // the literal English words.
  const catalog = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.match(catalog, /Sắp hết hàng/, 'low stock is labelled, not inferred from a figure');
  assert.match(catalog, /Hết hàng/);
  assert.match(catalog, /LOW_STOCK_THRESHOLD/, 'the threshold is shared, not re-typed here');
});

test('a store with no shipping method is told checkout is blocked', () => {
  const src = readCode('src/app/tenant-admin/shipping/page.tsx');
  assert.match(src, /role="alert"/, 'an unsellable store is announced, not styled red');
  // The copy now lives in the shared predicate the page renders.
  assert.match(src, /blockedReason/);
  const lib = readCode('src/lib/shipping-availability.ts');
  assert.match(lib, /Khách không đặt được hàng/);
});

test('the one-default rule is stated on the control it governs', () => {
  const src = readCode('src/app/tenant-admin/shipping/page.tsx');
  assert.match(src, /Chỉ một phương thức được là mặc định/);
});

test('destructive controls stay confirmation-protected and set apart', () => {
  for (const route of ['shipping', 'catalog']) {
    const src = readCode(`src/app/tenant-admin/${route}/page.tsx`);
    assert.match(src, /ConfirmActionForm/, `${route} must confirm before deleting`);
    assert.match(src, /variant="danger"/, `${route}'s delete must read as destructive`);
  }
  // Board 10: banners moved into Giao diện's "Banner" tab.
  const banners = readCode('src/app/tenant-admin/branding/BannersSection.tsx');
  assert.match(banners, /ConfirmActionForm/, 'banners must confirm before deleting');
  assert.match(banners, /variant="danger"/, "banners's delete must read as destructive");
  // Separated by a rule from the Save above it, so the two never sit
  // adjacent in the scan path.
  const shipping = readCode('src/app/tenant-admin/shipping/page.tsx');
  assert.match(shipping, /border-t border-border pt-3[\s\S]*ConfirmActionForm/);
});

test('the catalog leads with products and keeps per-product options subordinate', () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  // Options are configured inside each product's detail disclosure,
  // rather than as unrelated store-wide settings at the top of the page.
  const products = src.indexOf('title="Sản phẩm"');
  const options = src.indexOf('Sản phẩm có nhiều phiên bản');
  assert.ok(products > 0 && options > 0);
  assert.ok(products < options, 'product options remain subordinate to their product');
});

test('empty states say what to do next, not only that nothing is there', () => {
  // Board 10: banners moved into Giao diện's "Banner" tab. Task 7:
  // translated — same guarantee (says what the storefront shows
  // meanwhile), Vietnamese copy.
  const banners = readCode('src/app/tenant-admin/branding/BannersSection.tsx');
  assert.match(banners, /Chưa có banner nào/);
  assert.match(banners, /banner chào mừng mặc định/, 'it says what the storefront shows meanwhile');

  // The old global option editor no longer exists; empty catalogs instead
  // guide the merchant to create or import their first product.
  const catalog = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.match(catalog, /title="Chưa có sản phẩm nào"/);
  assert.match(catalog, /Thêm sản phẩm đầu tiên/);
});

test('storefront banner, admin preview, loading state, and help use 16:5', () => {
  const carousel = readCode('src/app/_storefront/BannerCarousel.tsx');
  assert.match(carousel, /aspectRatio: "16 \/ 5"/);
  const skeleton = readCode('src/app/(buyer)/(home)/loading.tsx');
  assert.match(skeleton, /aspect-\[16\/5\]/);

  const upload = readCode('src/app/tenant-admin/BannerImageUpload.tsx');
  assert.equal((upload.match(/aspectRatio: "16 \/ 5"/g) ?? []).length, 2);
  const vi = readCode('src/lib/i18n/dictionaries/vi.json');
  assert.match(vi, /"bannerDesktopHelp": .*2688×840 \(16:5\)/);
  assert.match(vi, /"bannerMobileHelp": .*1344×420 \(16:5\)/);
  const help = readCode('src/app/tenant-admin/help/help-content.ts');
  assert.match(help, /2688×840/);
  assert.match(help, /1344×420/);
});

test('the shipping amount field names its currency and its zero case', () => {
  const vi = readCode('src/lib/i18n/dictionaries/vi.json');
  assert.match(vi, /"shippingBaseAmountLabel": "Mức cơ bản \(VND\)"/);
  assert.match(vi, /Nhập 0 chỉ bỏ mức cơ bản/);
});

test('branding separates store identity from its uploaded assets', () => {
  // Task 7: translated — same two sections, Vietnamese headings.
  // Board 10 (Admin-Branding): the identity section (plus the new "Xem
  // trước cửa hàng" preview beside it) moved into its own component,
  // BrandIdentitySection, rather than staying inline in page.tsx.
  const identity = readCode('src/app/tenant-admin/branding/BrandIdentitySection.tsx');
  assert.match(identity, /Nhận diện cửa hàng/);
  assert.match(identity, /Logo, favicon và design tokens/);
  assert.match(identity, /Xem trước cửa hàng/);
  // A Markdown token file is not a third image field, and the upload
  // controls now say so.
  const controls = readCode('src/app/tenant-admin/BrandingUploadControls.tsx');
  assert.match(controls, /Design tokens/);
});

// --- Payments and Shipping: form rhythm, readiness, blocked states ---
//
// Structure only, as above: these say the rule is expressed in the source.
// None of them has seen a rendered pixel.

test('a form with no layout of its own gets shared vertical spacing', () => {
  const src = readCode('src/components/ActionForm.tsx');
  assert.match(src, /actionFormLayoutClassName/);
  assert.match(src, /flex flex-col gap-3/, 'children are spaced, not bare siblings');
  assert.match(src, /mergeFormClassName/, 'caller classes are merged, never overwritten');
});

test('row-layout callers keep their own direction', () => {
  // `flex items-end gap-2` and `inline-flex` callers must not be rotated
  // into a column by the shared default.
  assert.equal(callerOwnsFormLayout('flex items-end gap-2'), true);
  assert.equal(callerOwnsFormLayout('inline-flex'), true);
  assert.equal(callerOwnsFormLayout('max-w-md'), false);
  assert.equal(callerOwnsFormLayout(undefined), false);

  // A caller that owns its layout gets back exactly what it passed.
  assert.equal(mergeFormClassName('flex items-end gap-2'), 'flex items-end gap-2');
  // One that does not keeps its own classes AND gains the spacing.
  assert.match(mergeFormClassName('max-w-md'), /flex flex-col gap-3/);
  assert.match(mergeFormClassName('max-w-md'), /max-w-md/);
});

test('both shared forms separate their submit button from the fields', () => {
  for (const file of ['src/components/ActionForm.tsx', 'src/components/ConfirmActionForm.tsx']) {
    const src = readCode(file);
    assert.match(src, /ownsLayout/, `${file} decides separation from the layout it owns`);
  }
  assert.match(
    readCode('src/components/ActionForm.tsx'),
    /border-t border-border pt-3/,
    'Save sits below a rule, not flush against the last field',
  );
});

test('payment readiness is derived from the predicate checkout already uses', () => {
  const page = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.match(page, /isProviderConfigured/, 'no second copy of the configured rule in the UI');
  assert.match(page, /from '@\/lib\/payments\/payment-service'/);
  // Words, not colour alone. Board 29: "Sẵn sàng" / "Cần thiết lập: thiếu
  // …" — the not-ready state now names the gap instead of a bare "needs
  // setup".
  assert.match(page, /Cần thiết lập: thiếu/);
  assert.match(page, /'Sẵn sàng'/);

  const service = readCode('src/lib/payments/payment-service.ts');
  assert.match(service, /export function isProviderConfigured/);
});

test('MoMo claims no readiness it cannot determine', () => {
  const page = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.match(page, /Không hiện trạng thái sẵn sàng cho MoMo/);
  assert.match(page, /thông tin cấp nền tảng mà\s+trang này không đọc được/);
});

test('bank-transfer provider fields are grouped per provider', () => {
  const page = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.match(page, /<legend[\s\S]*?Chuyển khoản thủ công/);
  assert.match(page, /<legend[\s\S]*?Tài khoản ảo SePay/);
  // Save behaviour is unchanged, so the form has to SAY what it keeps.
  assert.match(page, /Chỉ các trường của phương thức đang chọn/);
  // The field names checkout reads must not drift.
  for (const name of ['bankName', 'bankAccountNumber', 'bankAccountHolder', 'sepayBaUuid']) {
    assert.match(page, new RegExp(`name="${name}"`), `${name} is still posted`);
  }
});

test('an all-disabled shipping list is announced as blocked too', () => {
  const lib = readCode('src/lib/shipping-availability.ts');
  assert.match(lib, /enabledShippingMethodCount/, 'derived, not assumed from length');
  assert.match(lib, /chưa có phương thức vận chuyển nào/);
  assert.match(lib, /mọi phương thức vận chuyển đều đang tắt/);

  const page = readCode('src/app/tenant-admin/shipping/page.tsx');
  assert.match(page, /shippingBlockedReason\(shippingMethods\)/, 'the page uses the predicate');
  assert.match(page, /role="alert"/);
});

test('a default-but-disabled shipping method shows both states', () => {
  const src = readCode('src/app/tenant-admin/shipping/page.tsx');
  assert.match(src, /phương thức mặc định nhưng đang tắt/);
  assert.match(src, /method\.enabled \? 'info' : 'neutral'/, 'Default is subordinated, not hidden');
});

test('the bank-transfer route no longer writes data checkout ignores', () => {
  // Board 10: the route is now a redirect into Thanh toán's "Phương thức"
  // tab, which is where the one real editor has always lived — so there
  // is no form here at all any more to write a dead field.
  const src = readCode('src/app/tenant-admin/bank-transfer/page.tsx');
  assert.doesNotMatch(src, /updateBankTransferDetails/, 'the dead action is gone');
  assert.doesNotMatch(src, /<ActionForm/, 'no form writes Branding bank fields');
  assert.doesNotMatch(src, /name="bankName"/);
  // And it sends the merchant to the one place that does own the config.
  assert.match(src, /tenant-admin\/payments/);
});

test('the dead branding bank-detail writer is removed everywhere', () => {
  // Branding.bankName/bankAccountNumber/bankAccountHolder had exactly one
  // writer and no reader. The columns stay (no migration), but nothing in
  // the app presents them as settings any more.
  const actions = readCode('src/app/tenant-admin/actions.ts');
  assert.doesNotMatch(actions, /updateBankTransferDetails/);
  const branding = readCode('src/lib/branding-mutations.ts');
  assert.doesNotMatch(branding, /export async function updateBankTransferDetails/);
});

test('bank transfer state is read from the source checkout actually uses', () => {
  // Board 10: this guarantee now lives on payments/page.tsx's Bank
  // transfer section (#pm-bank), the one place that both shows and edits
  // it — unchanged by the move, just no longer duplicated on a second,
  // read-only page.
  const src = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.match(src, /tenantPaymentMethod\.findMany/, 'it reads TenantPaymentMethod');
  assert.match(src, /isProviderConfigured/, 'readiness uses the checkout predicate');
  assert.doesNotMatch(src, /branding\.findUnique/, 'it does not read Branding for this');
  // Tenant isolation is unchanged: scoped db plus the trusted tenantId.
  assert.match(src, /requireTenantAdmin\(\)/);
  assert.match(src, /getScopedDb\(tenantId\)/);
});

test('payments and shipping keep exactly one page heading each', () => {
  // Board 10 (Admin-Payments): Payments is one page with no "Phương
  // thức / Giao dịch" tabs any more — "Xem tất cả giao dịch" and
  // "Cấu hình" open the old tab's content in a modal instead of a
  // second branch of the page, so there is exactly one AdminPageHeader
  // in source, not one per tab. bank-transfer/page.tsx is covered
  // separately above (REDIRECT_ONLY_ROUTES): it renders no heading of
  // its own at all any more.
  const expectedHeaderCount: Record<string, number> = {
    'src/app/tenant-admin/payments/page.tsx': 1,
    'src/app/tenant-admin/shipping/page.tsx': 1,
  };
  for (const [rel, expected] of Object.entries(expectedHeaderCount)) {
    const src = readCode(rel);
    assert.equal((src.match(/<h1/g) ?? []).length, 0, `${rel} must not add a second h1`);
    assert.equal((src.match(/<main/g) ?? []).length, 0, `${rel} must not nest a second main`);
    assert.equal(
      (src.match(/<AdminPageHeader/g) ?? []).length,
      expected,
      `${rel} has exactly ${expected} page header occurrence(s) in source`,
    );
  }
});

test('payments has no tab branching — one page, with the old "Giao dịch" tab now a modal', () => {
  // Board 10: the ?tab=phuong-thuc / ?tab=giao-dich branch is gone.
  // The full transaction table (previously the "Giao dịch" tab) is now
  // PaymentOperationsSection rendered inside a Modal, gated by
  // ?modal=giao-dich, so it is reachable without ever branching the
  // page's own return.
  const src = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.doesNotMatch(src, /tab === 'giao-dich'/, 'no more tab branch');
  assert.doesNotMatch(src, /<AdminTabs/, 'the Phương thức / Giao dịch tabs are gone');
  assert.match(src, /modal === 'giao-dich'/);
  assert.match(src, /<PaymentOperationsSection/);
  assert.match(src, /<Modal\b/);
});

// --- Catalog CTA hierarchy ---
//
// These assert that the visible CTA model matches the ACTUAL persistence
// model: one scoped label per Server Action, and no generic "Save".

test('the catalog has exactly one dominant Add product action', () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  // One primary button on the page, and it is the creating action.
  assert.equal(
    (src.match(/className=\{adminButtonPrimaryClassName\}/g) ?? []).length,
    1,
    'exactly one primary CTA on the catalog page',
  );
  // Board 14: translated — "Thêm sản phẩm" is the Vietnamese equivalent.
  assert.match(src, /Thêm sản phẩm/);
});

test('import and export are secondary tools, not competing primaries', () => {
  // Board 30: translated to Vietnamese, plus a 4-step indicator added
  // over the same state machine — both are reflected below without
  // changing what's actually being guaranteed.
  const importForm = readCode('src/app/tenant-admin/ImportProductsForm.tsx');
  const exportButton = readCode('src/app/tenant-admin/ExportCsvButton.tsx');
  assert.doesNotMatch(exportButton, /bg-foreground/, 'export is not a filled primary');

  // The ENTRY POINT must not compete with "Thêm sản phẩm". "Kiểm tra file"
  // is the first action and is secondary; the filled primary appears only
  // on the confirm step, which exists solely after a valid preview and is
  // that workflow's one primary action.
  const previewButton = importForm.slice(
    importForm.indexOf("'Đang kiểm tra…' : 'Kiểm tra file'") - 900,
    importForm.indexOf("'Đang kiểm tra…' : 'Kiểm tra file'"),
  );
  assert.doesNotMatch(previewButton, /bg-foreground/, 'Kiểm tra file is secondary');
  assert.match(previewButton, /border border-border/);

  const confirmButton = importForm.slice(
    importForm.indexOf("'Đang nhập…' : confirmLabel(preview)") - 700,
    importForm.indexOf("'Đang nhập…' : confirmLabel(preview)"),
  );
  assert.match(confirmButton, /bg-foreground/, 'confirm is the primary of its own step');
  // Exactly one filled-primary BUTTON. StepIndicator's own completed-step
  // circles also use bg-foreground now (added by this pass), but as a
  // progress indicator, not a second competing action — so the count
  // moves from "once in the whole file" to "once as a <button>". A
  // bounded [\s\S]{0,400} (not [^>]*, which an arrow function's `=>`
  // would immediately break) spans the attrs without assuming the tag
  // closes before its className does.
  assert.equal((importForm.match(/<button[\s\S]{0,400}?bg-foreground/g) ?? []).length, 1);
  assert.match(importForm, /Kiểm tra file/);
  // The confirm label states the scope and the count rather than a bare
  // "Nhập".
  assert.match(importForm, /function confirmLabel/);
  assert.match(importForm, /Áp dụng \$\{update\} cập nhật/);
  assert.match(importForm, /Nhập \$\{create\} sản phẩm/);
  assert.match(exportButton, /Xuất \$\{label\}/);
  // And both live behind the CSV disclosure rather than beside Thêm sản phẩm.
  const catalog = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.ok(
    catalog.indexOf('Nhập, xuất CSV') < catalog.indexOf('<ImportProductsForm'),
    'import sits inside the CSV disclosure',
  );
});

test('no catalog action is labelled with a bare generic verb', () => {
  // Board 14: translated — the generic-verb list moves to its Vietnamese
  // equivalents so the guarantee (no bare, un-scoped verb) still holds
  // post-translation rather than passing vacuously just because the
  // English words no longer appear anywhere in a Vietnamese page.
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  for (const generic of ['Cập nhật', 'Gửi', 'Bỏ', 'Xóa']) {
    assert.doesNotMatch(
      src,
      new RegExp(`submitLabel="${generic}"`),
      `"${generic}" alone does not say what it commits`,
    );
  }
  assert.match(src, /submitLabel="Lưu"\s+submitAriaLabel=\{`Lưu biến thể/);
  assert.match(src, /submitLabel="\+ Thêm"\s+submitAriaLabel="Thêm tùy chọn biến thể"/);
  assert.match(src, /submitLabel="±"\s+submitAriaLabel=\{`Điều chỉnh tồn kho/);
  assert.match(src, /submitLabel="✕"\s+submitAriaLabel=\{`Xóa biến thể/);
});

test('each catalog Server Action has its own scoped label', () => {
  // The changed actions have specific visible or accessible labels.
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  for (const label of [
    'Lưu sản phẩm',
    'Điều chỉnh',
    'Thêm phân loại',
    'Lưu phân loại',
    'Xóa phân loại',
    'Áp dụng tất cả',
    'Bỏ giảm giá',
  ]) {
    assert.match(src, new RegExp(`submitLabel=(\\{)?["']${label}["']`), `${label} is used`);
  }
  assert.match(
    src,
    /submitLabel=\{activeVariants\.length > 0 \? '↻ Tạo lại biến thể' : 'Tạo biến thể'\}/,
  );
  assert.match(src, /submitAriaLabel=\{`Lưu biến thể \$\{variantContextLabel\(/);
  assert.match(src, /submitAriaLabel="Thêm tùy chọn biến thể"/);
});

test("the product form's single Save matches its single transaction", () => {
  // updateProductAction persists name, price, status AND description in one
  // call, so one page-level Save is accurate — not a facade over several.
  const actions = readCode('src/app/tenant-admin/actions.ts');
  const body = actions.slice(actions.indexOf('export async function updateProductAction'));
  const fn = body.slice(0, body.indexOf('export async function', 10));
  for (const field of ['name', 'price', 'status', 'description']) {
    assert.match(fn, new RegExp(`${field}:`), `${field} is part of the same transaction`);
  }

  const catalog = readCode('src/app/tenant-admin/catalog/page.tsx');
  // Exactly one form posts updateProductAction per product.
  assert.equal(
    (catalog.match(/action=\{updateProductAction\}/g) ?? []).length,
    1,
    'one product form, one Save product',
  );
  // And the description editor lives inside it rather than owning a save.
  assert.ok(
    catalog.indexOf('action={updateProductAction}') < catalog.indexOf('<DescriptionEditor'),
    'the description is part of the product form',
  );
});

test('independent resources keep their own actions rather than being merged', () => {
  // Board 14: translated — "Lưu sản phẩm" is this page's Save product.
  const catalog = readCode('src/app/tenant-admin/catalog/page.tsx');
  // A variant is a separate resource with a separate action, so it keeps a
  // separate scoped save instead of being folded into Lưu sản phẩm.
  assert.match(catalog, /action=\{updateProductVariantAction\}/);
  assert.match(catalog, /submitLabel="Lưu"/);
  assert.match(catalog, /submitAriaLabel=\{`Lưu biến thể/);
  // Inventory stays an operational adjustment, never a "Save".
  assert.match(catalog, /action=\{adjustInventoryOnHandAction\}/);
  assert.match(catalog, /submitLabel="Điều chỉnh"/);
  assert.match(catalog, /Điều chỉnh theo/, 'the field states what the number does');
});

test('media commits on upload, so it has no Save of its own', () => {
  // Board 14: translated — same guarantees, Vietnamese copy.
  const gallery = readCode('src/app/tenant-admin/ProductMediaGallery.tsx');
  assert.doesNotMatch(gallery, /submitLabel="Save"/);
  assert.doesNotMatch(gallery, /submitLabel="Lưu"/);
  assert.match(gallery, /Thêm ảnh\/video/);
  assert.match(gallery, /aria-label="Xóa ảnh\/video này"/);
  // The WebP wording added by the media pipeline work is still shown here.
  assert.match(gallery, /lưu trữ dưới dạng WebP/);
});

test('a collapsed product summarises its own state', () => {
  // Board 14: translated. Vietnamese has no plural form, so the old
  // singular/singular-plural ternary for the media count is gone — the
  // count is still in the summary, just without a ternary to match on.
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.match(src, /\{product\.media\.length\} ảnh\/video/, 'media count is in the summary');
  assert.match(src, /'Có giảm giá' : 'Không giảm giá'/, 'discount state is in the summary');
});

test('destructive catalog actions stay confirmation-protected', () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  for (const action of ['removeProductOptionAction', 'archiveProductVariantAction']) {
    const idx = src.indexOf(`action={${action}}`);
    assert.ok(idx > -1, `${action} is still wired up`);
    const nearby = src.slice(Math.max(0, idx - 400), idx + 800);
    assert.match(nearby, /ConfirmActionForm/, `${action} still confirms`);
    assert.match(nearby, /variant="danger"/, `${action} still reads as destructive`);
  }
});

test('removing a discount requires confirmation, like every other destructive catalog action', () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  const idx = src.indexOf('action={deleteProductDiscountAction}');
  assert.ok(idx > -1, 'the action is still wired up');

  // The form around it is the confirming one, not a plain ActionForm.
  const before = src.slice(Math.max(0, idx - 300), idx);
  const after = src.slice(idx, idx + 600);
  assert.match(before, /<ConfirmActionForm/, 'the enclosing form is the confirming one');
  assert.match(after, /<\/ConfirmActionForm>/, 'it closes as a ConfirmActionForm');
  assert.doesNotMatch(after, /<\/ActionForm>/, 'it is no longer a plain ActionForm');

  // Board 14: translated — "Bỏ giảm giá" is the Vietnamese scoped label.
  assert.match(after, /submitLabel="Bỏ giảm giá"/, 'the scoped label is kept');
  assert.match(after, /variant="danger"/, 'it still reads as destructive');
  // The confirmation says what will happen, in plain terms.
  assert.match(after, /confirmMessage="Bỏ giảm giá/);
  assert.match(after, /giá gốc/, 'the consequence is stated');
  // The payload is untouched.
  assert.match(after, /name="productId"/);
});

test('cancelling a confirmation sends no request', () => {
  // The guard lives in ConfirmActionForm: a declined confirm() calls
  // preventDefault(), so the action is never invoked. Asserted at the
  // component, which is what every destructive catalog control shares.
  const src = readCode('src/components/ConfirmActionForm.tsx');
  assert.match(
    src,
    /if \(!window\.confirm\(resolveConfirmMessage\(confirmMessage, formData\)\)\) \{\s*e\.preventDefault\(\);/,
    'a declined dialog still prevents the submit',
  );
  assert.match(src, /disabled=\{pending\}/, 'duplicate submission stays blocked');
  assert.match(src, /role="alert"/, 'failures still use the alert convention');
  assert.match(src, /aria-label=\{submitAriaLabel\}/, 'compact buttons can have accessible names');
});

test('the danger variant is additive, so default callers are unaffected', () => {
  const form = readCode('src/components/ActionForm.tsx');
  assert.match(form, /variant = 'default'/, 'default is unchanged');
  assert.match(form, /variant === 'danger'/);
  assert.match(form, /border-red-300/, 'danger uses the established destructive treatment');
});

test("each variant Save button gets the row's own accessible name", () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  // Visible text stays compact while the accessible name carries row context.
  assert.match(src, /submitLabel="Lưu"/);
  assert.match(src, /submitAriaLabel=\{`Lưu biến thể \$\{variantContextLabel\(/);
  // Built from the human-readable combination, never an id.
  assert.match(src, /return formatCombination\(variant, optionNameById, valueLabelById\);/);
  assert.doesNotMatch(src, /submitAriaLabel=\{`Lưu biến thể \$\{variant\.id/);
});

test('the variant context label falls back safely on every edge case', () => {
  // Board 14: translated — 'không có tùy chọn' is "without options".
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  const fn = src.slice(src.indexOf('function variantContextLabel'));
  const body = fn.slice(0, fn.indexOf('\n}') + 2);
  // No options -> SKU (already user-facing) -> a generic phrase.
  assert.match(body, /variant\.optionValues\.length > 0/);
  assert.match(body, /variant\.sku/);
  assert.match(body, /'không có tùy chọn'/);
  // formatCombination already handles a missing option or value label.
  const formatter = src.slice(src.indexOf('function formatCombination'));
  assert.match(formatter.slice(0, 700), /\?\?\s*'\?'/, 'unknown labels degrade, never throw');
});

test('the accessible-name override cannot change what is submitted', () => {
  const form = readCode('src/components/ActionForm.tsx');
  assert.match(form, /submitAriaLabel\?: string;/);
  assert.match(form, /aria-label=\{submitAriaLabel\}/);
  // It is presentational only: no name, no value, no formData involvement.
  const button = form.slice(form.indexOf('<button'), form.indexOf('</button>'));
  assert.doesNotMatch(button, /name=/, 'the override adds no form field');
  assert.doesNotMatch(button, /value=/);

  const confirmForm = readCode('src/components/ConfirmActionForm.tsx');
  assert.match(confirmForm, /submitAriaLabel\?: string;/);
  assert.match(confirmForm, /aria-label=\{submitAriaLabel\}/);
});

test('the danger variant is additive, so default callers are unaffected', () => {
  const form = readCode('src/components/ActionForm.tsx');
  assert.match(form, /variant = 'default'/, 'default is unchanged');
  assert.match(form, /variant === 'danger'/);
  assert.match(form, /border-red-300/, 'danger uses the established destructive treatment');
});

test('import reports pending, success and failure accessibly', () => {
  // Board 30: translated, plus the 4-step indicator — the accessibility
  // guarantees below are unchanged, just checked against the Vietnamese
  // copy that now carries them.
  const src = readCode('src/app/tenant-admin/ImportProductsForm.tsx');
  assert.match(src, /Đang kiểm tra/, 'the preview pass shows a pending state');
  assert.match(src, /Đang nhập…/, 'so does the import pass');
  // Every actionable button is disabled while either pass is in flight.
  assert.match(src, /const busy =/);
  assert.equal(
    (src.match(/disabled=\{busy\}/g) ?? []).length >= 3,
    true,
    'duplicate submission is blocked on every control',
  );
  assert.match(src, /role="alert"/, 'parse/validation errors are announced');
  assert.match(src, /role="status"/, 'progress and the summary are announced');
  // The import is now one transaction, so there is no partial failure to
  // report — and the UI must say that rather than implying rows can land
  // independently.
  assert.match(src, /cả file nằm trong một giao dịch/);
  assert.doesNotMatch(src, /summary\.failures/, 'there is no per-row failure list any more');
  assert.match(src, /chặn nhập|đang bị chặn/, 'blocking rows are announced');
});

test('catalog save feedback uses the shared accessible status conventions', () => {
  const form = readCode('src/components/ActionForm.tsx');
  assert.match(form, /disabled=\{pending \|\| disabled\}/, 'Save is disabled while pending');
  assert.match(form, /role="alert"/, 'failures are announced');
  const toast = readCode('src/components/Toast.tsx');
  assert.match(toast, /role="status"/, 'successes are announced politely');
});

test('the catalog keeps one page heading and adds no landmark', () => {
  const src = readCode('src/app/tenant-admin/catalog/page.tsx');
  assert.equal((src.match(/<h1/g) ?? []).length, 0);
  assert.equal((src.match(/<main/g) ?? []).length, 0);
  assert.equal((src.match(/<AdminPageHeader/g) ?? []).length, 1);
});

// --- Provider switching ---

test('switching a configured payment provider requires confirmation', () => {
  // Board 29: this ONE form uses the real ConfirmDialog component instead
  // of ConfirmActionForm's native confirm() — see BankTransferForm.tsx's
  // own doc comment for why it is scoped to just this form.
  const page = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.match(page, /<BankTransferForm/);
  assert.match(page, /bankProvider=\{bankProvider\}/);
  assert.match(page, /hasStoredBankConfig=\{hasStoredBankConfig\}/);

  const form = readCode('src/app/tenant-admin/payments/BankTransferForm.tsx');
  assert.match(form, /confirmWhen: \{ field: 'provider', differsFrom: bankProvider \}/);
  // The copy states what is lost, not merely that something will change.
  assert.match(form, /Đổi phương thức chuyển khoản\?/);
  assert.match(form, /bị thay bằng các trường của phương thức bạn vừa chọn/);
  assert.match(form, /[Kk]hông khôi phục lại được/);
});

test('confirmation is skipped when there is nothing to lose', () => {
  const page = readCode('src/app/tenant-admin/payments/page.tsx');
  // Derived from the stored config, on the server.
  assert.match(page, /const hasStoredBankConfig = Object\.values\(bankConfig \?\? \{\}\)/);
  assert.match(page, /value\.trim\(\) !== ''/, 'a half-filled config still counts');

  const form = readCode('src/app/tenant-admin/payments/BankTransferForm.tsx');
  assert.match(form, /skipConfirmation: !hasStoredBankConfig/);
});

test('an unchanged provider submits without a dialog', () => {
  // confirmWhen compares the SUBMITTED value against the stored one, so an
  // ordinary save of the same form is not gated. BankTransferForm reuses
  // this exact policy function rather than a second copy of the rule.
  const policy = readCode('src/components/confirm-policy.ts');
  assert.match(policy, /if \(options\.skipConfirmation\) return false;/);
  assert.match(policy, /return options\.readField\(when\.field\) !== when\.differsFrom;/);
  const src = readCode('src/app/tenant-admin/payments/BankTransferForm.tsx');
  assert.match(src, /shouldRequestConfirmation\(\{/);
  assert.match(src, /if \(!needsConfirmation\) return;/);
});

test('declining a provider switch sends no request', () => {
  // Structural: the guard is preventDefault() on the form's own submit —
  // same mechanism every destructive control in this admin relies on,
  // just paired with a real ConfirmDialog instead of window.confirm()
  // for this one form.
  const src = readCode('src/app/tenant-admin/payments/BankTransferForm.tsx');
  assert.match(src, /event\.preventDefault\(\);/);
  assert.match(src, /setConfirmOpen\(true\)/, 'opens the dialog instead of confirm()');
  assert.match(src, /onCancel=\{\(\) => setConfirmOpen\(false\)\}/, 'Hủy sends no request');
});

test('confirming preserves the existing mutation and payload', () => {
  const page = readCode('src/app/tenant-admin/payments/page.tsx');
  // Same action, same hidden method field, same provider values, same names.
  assert.match(page, /action=\{updateTenantPaymentMethodAction\}/);
  assert.match(page, /name="method" value="bank_transfer"/);
  assert.match(page, /value="bank_transfer_manual"/);
  assert.match(page, /value="bank_transfer_sepay_va"/);
  for (const field of ['bankName', 'bankAccountNumber', 'bankAccountHolder', 'sepayBaUuid']) {
    assert.match(page, new RegExp(`name="${field}"`));
  }
});

test('provider validation itself is unchanged', () => {
  const mutations = readCode('src/lib/tenant-payment-mutations.ts');
  // The server still rejects enabling an incompletely configured provider.
  assert.match(mutations, /input\.enabled && \(!bankName \|\| !bankAccountNumber/);
  assert.match(mutations, /input\.enabled && !baUuid/);
  // And tenantId still comes from the caller, never from form input.
  assert.match(mutations, /tenantId must be the trusted value|tenantId: string/);
  assert.doesNotMatch(mutations, /formData/);
});

test('the conditional-confirmation props default to the previous behaviour', () => {
  const src = readCode('src/components/ConfirmActionForm.tsx');
  assert.match(src, /skipConfirmation = false/, 'existing callers still always confirm');
  assert.match(src, /confirmWhen\?: ConfirmWhen;/);
  const policy = readCode('src/components/confirm-policy.ts');
  assert.match(policy, /export type ConfirmWhen = \{ field: string; differsFrom: string \}/);
  assert.match(policy, /if \(!when\) return true;/, 'absent means always confirm, as before');
});

// --- Accessible names for repeated actions ---

test('no admin form is left with a bare generic Save', () => {
  for (const page of TENANT_PAGES) {
    const src = readCode(page);
    const generic = src.match(/submitLabel="Save"/g) ?? [];
    if (generic.length === 0) continue;
    // A visible "Save" is allowed only where an accessible name supplies
    // the row's identity — never as the button's only name.
    assert.equal(
      generic.length,
      (src.match(/submitAriaLabel=/g) ?? []).length,
      `${page} has a Save with no accessible name of its own`,
    );
  }
});

test("each payment method's toggle says which method it toggles", () => {
  // Board 10: COD and MoMo are now a status chip plus a single
  // Tắt/Bật toggle button (not a "Lưu <method>" Save), so the visible
  // label is deliberately generic — the accessible name is what has to
  // carry the method, and it does, via submitAriaLabel.
  const page = readCode('src/app/tenant-admin/payments/page.tsx');
  assert.doesNotMatch(page, /submitLabel="Lưu"$/m, 'no two methods share one bare generic name');
  for (const label of [
    'Tắt thanh toán khi nhận hàng',
    'Bật thanh toán khi nhận hàng',
    'Tắt MoMo',
    'Bật MoMo',
  ]) {
    assert.match(page, new RegExp(`submitAriaLabel=\\{[^}]*'${label}'`));
  }
  // Bank transfer's Save is BankTransferForm's own hardcoded button (not
  // ActionForm's generic submitLabel prop), and names its own method too.
  const form = readCode('src/app/tenant-admin/payments/BankTransferForm.tsx');
  assert.match(form, /Lưu chuyển khoản/);
});

test('repeated per-row saves are distinguished by their own data', () => {
  const shipping = readCode('src/app/tenant-admin/shipping/page.tsx');
  assert.match(shipping, /submitAriaLabel=\{`Lưu phương thức giao hàng \$\{method\.name\}`\}/);

  // Board 10: banners moved into Giao diện's "Banner" tab. Task 7:
  // translated — same per-row accessible name, Vietnamese text.
  const banners = readCode('src/app/tenant-admin/branding/BannersSection.tsx');
  assert.match(
    banners,
    /submitAriaLabel=\{`Lưu banner thứ tự \$\{banner\.sortOrder\}`\}/,
  );

  // None of these expose an internal id.
  for (const page of [
    'src/app/tenant-admin/shipping/page.tsx',
    'src/app/tenant-admin/branding/BannersSection.tsx',
  ]) {
    assert.doesNotMatch(readCode(page), /submitAriaLabel=\{`[^`]*\.id\}/);
  }
});

// --- Release-readiness invariants ---

test('application code never writes the order-event ordering key', () => {
  // `sequence` is assigned by the database inside the insert's own
  // transaction. If application code ever set it, the audit log's ordering
  // would become something a caller could get wrong.
  const events = readCode('src/lib/order-events.ts');
  // Every single mention of the field is as an ordering direction.
  assert.equal(
    (events.match(/sequence:/g) ?? []).length,
    (events.match(/sequence: "asc"/g) ?? []).length,
    'sequence appears only as an order key, never as a written value',
  );
  assert.equal((events.match(/orderBy: \[\{ sequence: "asc" \}\]/g) ?? []).length, 2);

  for (const file of [
    'src/lib/order-mutations.ts',
    'src/lib/payments/payment-service.ts',
    'src/lib/order-events.ts',
  ]) {
    const src = readCode(file);
    assert.doesNotMatch(src, /sequence:\s*\d/, `${file} must not assign a sequence value`);
    assert.doesNotMatch(src, /sequence:\s*(nextSequence|counter|\+\+)/);
  }
});

test('the order-event migration is additive and safe on a populated table', () => {
  const sql = readFileSync(
    join(root, 'prisma/migrations/20261014160000_add_order_event_sequence/migration.sql'),
    'utf8',
  );
  // One column, one index. Nothing else.
  assert.match(sql, /ALTER TABLE "order_events" ADD COLUMN "sequence" SERIAL;/);
  assert.match(sql, /CREATE INDEX "order_events_tenantId_orderId_sequence_idx"/);
  // No destructive or resetting statement anywhere in it.
  for (const forbidden of [
    /\bDROP\b/i,
    /\bTRUNCATE\b/i,
    /\bDELETE\s+FROM\b/i,
    /\bALTER COLUMN\b/i,
    /\bUPDATE\s+"?order_events"?\s+SET\b/i,
  ]) {
    assert.doesNotMatch(sql, forbidden, `migration must not contain ${forbidden}`);
  }
});

test('at most one option-less variant can exist per product', () => {
  // This is what makes the variant Save buttons' accessible names unique.
  // An option-less variant has combinationKey '', and the schema makes
  // (tenantId, productId, combinationKey) unique — so a single product can
  // never show two buttons both falling back to "without options".
  const schema = readCode('prisma/schema.prisma');
  assert.match(schema, /@@unique\(\[tenantId, productId, combinationKey\]\)/);

  // And the fallback chain the label relies on is still in place.
  // (Board 14: translated — 'không có tùy chọn' is "without options".)
  const catalog = readCode('src/app/tenant-admin/catalog/page.tsx');
  const fn = catalog.slice(catalog.indexOf('function variantContextLabel'));
  const body = fn.slice(0, fn.indexOf('\n}') + 2);
  assert.match(body, /variant\.optionValues\.length > 0/);
  assert.match(body, /variant\.sku/);
  assert.match(body, /'không có tùy chọn'/);
  // Never a database id.
  assert.doesNotMatch(body, /variant\.id/);
});

test('print routes stay reachable even though they are not in the nav', () => {
  // The exemptions above must not let a print route become unreachable.
  // Board 28 merges packing-slip + shipping-note into one document, so
  // the detail view now offers two links, not three (see
  // tests/order-print.test.ts for why showing both old query values
  // would be two identical-looking buttons) — both remain reachable by
  // URL regardless, via the redirect-compatible 'shipping-note' value.
  const view = readCode('src/app/tenant-admin/orders/OrderDetailView.tsx');
  assert.match(view, /\/tenant-admin\/orders\/\$\{order\.id\}\/print\?document=/);
  assert.match(view, /\(\['order-summary', 'packing-slip'\] as const\)\.map/, 'both are offered');
});

test('the customer detail route stays reachable from the list', () => {
  const list = readCode('src/app/tenant-admin/customers/page.tsx');
  assert.match(list, /\/tenant-admin\/customers\/\$\{customer\.id\}/);
  const nav = readCode('src/app/tenant-admin/AdminNav.tsx');
  assert.match(nav, /href: "\/tenant-admin\/customers", key: "customers"/);
});
