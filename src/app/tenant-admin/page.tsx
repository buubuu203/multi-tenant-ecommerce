import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { getTenantKpis } from '@/lib/tenant-kpis';
import { getOnboardingChecklist } from '@/lib/onboarding-checklist';
import { countPaymentsNeedingReview } from '@/lib/payment-reconciliation';
import { LOW_STOCK_THRESHOLD } from '@/lib/inventory-availability';
import { formatVnd } from './format';
import {
  adminPageClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
  adminButtonSecondaryClassName,
  adminButtonPrimaryClassName,
  adminInputClassName,
} from './styles';
import { AdminPageHeader } from './AdminPageHeader';
import { TrendChart } from './TrendChart';
import { PageGuide } from './PageGuide';
import { HELP_SECTIONS } from './help/help-content';
import { getDailyOrderTrend } from '@/lib/analytics/order-trend';
import { resolvePeriod, PERIODS, PERIOD_LABEL } from '@/lib/analytics/periods';
import { ANALYTICS_TIMEZONE_LABEL, RANGE_ADJUSTMENT_MESSAGE } from '@/lib/analytics/date-range';
import { statusLabel } from './StatusBadge';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tổng quan' };

const overviewGuide = HELP_SECTIONS.find((section) => section.id === 'tong-quan')!;

// Phase 1 of the admin route split left this route as a bare redirect to
// Branding, because every section had become its own route and there was
// nothing for the index itself to show. It now earns its place: a
// read-only overview of the numbers a merchant opens the admin to check.
//
// requireTenantAdmin() is called here independently — the layout's own
// call is necessary but never sufficient on its own, the same rule every
// other admin route and Server Action in this codebase follows.
export default async function TenantAdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; from?: string; to?: string }>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const params = await searchParams;

  // One window drives the tiles, the status breakdown AND the chart, so
  // the three can never describe different periods. An unrecognised
  // period falls back to the default rather than erroring or widening.
  const { period, range } = resolvePeriod(params);
  const db = getScopedDb(tenantId);
  const [kpis, trend, checklist, needsReviewCount, productsMissingMedia] = await Promise.all([
    getTenantKpis(tenantId, range),
    getDailyOrderTrend(tenantId, range),
    getOnboardingChecklist(tenantId),
    // "5 đơn chuyển khoản QR chờ đối soát" — board 11's example maps 1:1
    // onto the same predicate Thanh toán's "Giao dịch" tab already uses.
    countPaymentsNeedingReview(tenantId),
    // "17/20 sản phẩm chưa có ảnh" — products with zero ProductMedia rows.
    db.product.count({ where: { tenantId, media: { none: {} } } }),
  ]);

  /**
   * A percent change against the previous window of equal length, as a
   * string. Null means there is nothing honest to show: either the
   * figure is point-in-time, so a "change" would be meaningless, or the
   * previous window was zero and a rise from nothing has no percentage.
   */
  function delta(change: number | null): string | null {
    if (change === null) return null;
    const rounded = Math.round(change * 10) / 10;
    if (rounded === 0) return 'no change';
    return `${rounded > 0 ? '+' : ''}${rounded}%`;
  }

  const cards: {
    label: string;
    value: string;
    hint: string;
    href: string;
    needsAttention?: boolean;
    change?: string | null;
  }[] = [
    {
      label: 'Đơn chờ xử lý',
      value: String(kpis.pendingOrders),
      hint: 'Đang chờ giao',
      href: '/tenant-admin/orders?status=pending',
      needsAttention: kpis.pendingOrders > 0,
    },
    {
      label: `Đơn hàng (${kpis.windowDays} ngày)`,
      value: String(kpis.ordersInWindow),
      hint: 'Đặt trong kỳ này',
      href: '/tenant-admin/orders',
      change: delta(kpis.change.orders),
    },
    {
      // "Giá trị đơn", không phải "Doanh thu": số này tính cả đơn chưa
      // thanh toán, nên gọi là doanh thu sẽ khiến người bán tưởng đã
      // nhận được tiền chưa chắc đã về.
      label: `Giá trị đơn (${kpis.windowDays} ngày)`,
      value: formatVnd(kpis.revenueInWindow),
      hint: 'Gồm phí vận chuyển, kể cả đơn chưa thanh toán',
      href: '/tenant-admin/orders',
      change: delta(kpis.change.orderValue),
    },
    {
      label: 'Sản phẩm đang bán',
      value: String(kpis.activeProducts),
      hint: 'Hiển thị trên cửa hàng',
      href: '/tenant-admin/catalog',
    },
    {
      label: 'Sắp hết hàng',
      value: String(kpis.lowStockVariants),
      hint: `Biến thể còn ${LOW_STOCK_THRESHOLD} hoặc ít hơn`,
      href: '/tenant-admin/catalog',
      needsAttention: kpis.lowStockVariants > 0,
    },
  ];

  const isEmptyStore =
    kpis.pendingOrders === 0 &&
    kpis.ordersInWindow === 0 &&
    kpis.activeProducts === 0 &&
    kpis.lowStockVariants === 0;

  const todos: { id: string; count: number; title: string; detail: string; href: string }[] = [
    {
      id: 'missing-media',
      count: productsMissingMedia,
      title: 'Bổ sung ảnh sản phẩm',
      detail: `${productsMissingMedia} sản phẩm chưa có ảnh.`,
      href: '/tenant-admin/catalog',
    },
    {
      id: 'needs-review',
      count: needsReviewCount,
      title: 'Giao dịch cần xem lại',
      detail:
        'Thanh toán và đơn hàng đang mâu thuẫn nhau — ví dụ chuyển khoản chưa tự động đối soát được.',
      href: '/tenant-admin/payments?tab=giao-dich',
    },
    {
      id: 'low-stock',
      count: kpis.lowStockVariants,
      title: 'Biến thể sắp hết hàng',
      detail: `Còn từ ${LOW_STOCK_THRESHOLD} trở xuống.`,
      href: '/tenant-admin/catalog',
    },
  ].filter((todo) => todo.count > 0);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        title="Tổng quan"
        description="Ảnh chụp nhanh cửa hàng (chỉ đọc). Không có dữ liệu nào bị thay đổi trên trang này."
        helpSectionId="tong-quan"
      />

      <PageGuide pageId="tong-quan" use={overviewGuide.use} notUse={overviewGuide.notUse} />

      {/* "Thiết lập để mở bán" — board 11. Tự ẩn khi đủ 8/8: một checklist
          đã xong không còn là việc cần làm, chỉ còn là một trang lịch sử
          không ai đọc. */}
      {checklist.doneCount < checklist.total && (
        <section aria-labelledby="checklist-heading" className={adminPanelClassName}>
          {/* No second link to the guide here on purpose — every page
              links to it exactly once already, from the pinned sidebar
              item (admin-ui.test.ts's "no page adds a second help link of
              its own"). PageGuide above already covers this page's own
              ⓘ affordance. */}
          <h3 id="checklist-heading" className={adminPanelTitleClassName}>
            Thiết lập để mở bán · {checklist.doneCount}/{checklist.total}
          </h3>
          <div className="h-2 overflow-hidden rounded-full bg-surface-muted" role="presentation">
            <div
              className="h-full rounded-full bg-foreground transition-[width]"
              style={{ width: `${(checklist.doneCount / checklist.total) * 100}%` }}
            />
          </div>
          {checklist.next && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">
                <span className="font-medium">Tiếp theo: {checklist.next.label.toLowerCase()}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href={checklist.next.href} className={adminButtonPrimaryClassName}>
                  {checklist.next.label}
                </Link>
                <details className="group">
                  <summary
                    className={`${adminButtonSecondaryClassName} cursor-pointer list-none marker:content-none`}
                  >
                    Xem cả {checklist.total} bước
                  </summary>
                </details>
              </div>
            </div>
          )}
          <ul className="flex flex-col gap-1 text-sm">
            {checklist.steps.map((step) => (
              <li key={step.id} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                    step.done
                      ? 'bg-foreground text-background'
                      : 'border border-border text-transparent'
                  }`}
                >
                  ✓
                </span>
                {step.done ? (
                  <span className="text-muted-foreground line-through">{step.label}</span>
                ) : (
                  <Link href={step.href} className="underline underline-offset-2">
                    {step.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* "Việc cần làm" — board 11: biến số liệu thành hành động, thay vì
          chỉ "chỉ đọc". Rỗng khi không có gì cần chú ý — không hiện một
          khối trống. */}
      {todos.length > 0 && (
        <section aria-labelledby="todo-heading" className={adminPanelClassName}>
          <h3 id="todo-heading" className={adminPanelTitleClassName}>
            Việc cần làm
          </h3>
          <ul className="flex flex-col">
            {todos.map((todo, index) => (
              <li
                key={todo.id}
                className={`flex flex-wrap items-center gap-4 py-3 ${
                  index > 0 ? 'border-t border-border' : ''
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-sm font-semibold text-background tabular-nums"
                >
                  {todo.count}
                </span>
                <p className="min-w-[220px] flex-1 text-sm">
                  <span className="block font-medium">{todo.title}</span>
                  <span className="text-muted-foreground">{todo.detail}</span>
                </p>
                <Link href={todo.href} className="text-sm underline underline-offset-2">
                  {todo.id === 'needs-review' ? 'Mở thanh toán' : 'Mở danh mục'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* One filter for the whole page. A plain GET form: the window
          lives in the URL, so a merchant can bookmark or share "last
          month" and reload without losing it, and it needs no
          JavaScript. */}
      <section aria-labelledby="period-heading" className={adminPanelClassName}>
        <h3 id="period-heading" className={adminPanelTitleClassName}>
          Thời gian
        </h3>
        <form
          method="get"
          aria-label="Lọc tổng quan theo thời gian"
          className="flex flex-wrap items-end gap-3"
        >
          <label className="flex flex-col gap-1 text-xs">
            Mẫu
            <select name="period" defaultValue={period} className={adminInputClassName}>
              {PERIODS.map((option) => (
                <option key={option} value={option}>
                  {PERIOD_LABEL[option]}
                </option>
              ))}
            </select>
          </label>
          {/* Supplying either date switches the preset to "Tự chọn"
              automatically, so the two controls cannot contradict. */}
          <label className="flex flex-col gap-1 text-xs">
            Từ
            <input
              type="date"
              name="from"
              defaultValue={period === 'custom' ? range.fromDate : ''}
              className={adminInputClassName}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            Đến
            <input
              type="date"
              name="to"
              defaultValue={period === 'custom' ? range.toDate : ''}
              className={adminInputClassName}
            />
          </label>
          <button type="submit" className={`${adminButtonSecondaryClassName} py-1.5`}>
            Áp dụng
          </button>
          {(period !== 'last_30_days' || params.from || params.to) && (
            <Link href="/tenant-admin" className={`${adminButtonSecondaryClassName} py-1.5`}>
              Đặt lại
            </Link>
          )}
        </form>
        <p className="text-xs text-muted-foreground">
          Từ {range.fromDate} đến {range.toDate} ({range.days} ngày), theo {ANALYTICS_TIMEZONE_LABEL}.
          {range.adjustment ? ` ${RANGE_ADJUSTMENT_MESSAGE[range.adjustment]}` : ''}
        </p>
      </section>

      {/* KPIs sit directly on the page canvas as their own cards rather
          than inside an outer page card — a card within a card reads as
          one slab, which is what flattened this screen. */}
      <section aria-labelledby="kpi-heading" className="flex flex-col gap-3">
        <h3 id="kpi-heading" className={adminPanelTitleClassName}>
          Cửa hàng hôm nay
        </h3>
        {isEmptyStore && (
          <p className="text-xs text-muted-foreground">
            Cửa hàng chưa có đơn hay sản phẩm nào, nên các số dưới đây đều bằng 0 — đây không phải
            lỗi hiển thị. Hoàn thành checklist &ldquo;Thiết lập để mở bán&rdquo; ở trên để bắt đầu.
          </p>
        )}
        <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {cards.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              // White, like every tile in the Stitch design. The five
              // different tints that were here before were my own
              // invention, carried no meaning, and turned a row of
              // figures into a row of unrelated objects.
              className={`group flex h-full flex-col gap-1.5 rounded-2xl bg-surface p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
                card.needsAttention ? 'ring-1 ring-amber-400 dark:ring-amber-700' : ''
              }`}
            >
              <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {card.label}
              </span>
              {/* One number treatment across the row: same size, same
                  weight, tabular figures, so five cards read as one set
                  rather than five unrelated readouts. */}
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="money text-2xl font-semibold whitespace-nowrap tabular-nums">
                  {card.value}
                </span>
                {/* The direction is spelled out as a word, not left to an
                    arrow or a colour: "+12%" and "−12%" differ by one
                    glyph that is easy to miss, and this has to survive
                    greyscale like every other state on this page. */}
                {card.change && (
                  <span className="text-xs font-medium text-muted-foreground">
                    {card.change === 'no change'
                      ? 'không đổi so với kỳ trước'
                      : `${card.change} so với kỳ trước`}
                  </span>
                )}
              </div>
              <span className="text-xs text-muted-foreground">{card.hint}</span>
              {card.needsAttention && (
                // Text, not just a border colour — the attention state has
                // to survive greyscale.
                <span className="text-xs font-medium text-amber-700 dark:text-amber-500">
                  Cần chú ý
                </span>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* The headline order count, broken out. A merchant seeing "4
          orders" cannot tell whether that is four sales or three sales
          and a cancellation, and the difference is what the order-value
          figure already acts on. */}
      <section aria-labelledby="status-heading" className={adminPanelClassName}>
        <h3 id="status-heading" className={adminPanelTitleClassName}>
          Đơn hàng theo trạng thái
        </h3>
        <dl className="grid grid-cols-3 gap-3">
          {kpis.ordersByStatus.map((row) => (
            <div key={row.status} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{statusLabel(row.status)}</dt>
              <dd className="text-xl font-semibold tabular-nums">{row.count}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          Đơn đã hủy vẫn được đếm ở đây nhưng không tính vào giá trị đơn hàng, vì vậy hai con số có
          thể lệch nhau.
        </p>
      </section>

      <section aria-labelledby="trend-heading" className={adminPanelClassName}>
        <h3 id="trend-heading" className="sr-only">
          Xu hướng đơn hàng
        </h3>
        <TrendChart
          series={trend}
          title={PERIOD_LABEL[period]}
          caption={`Từ ${range.fromDate} đến ${range.toDate}, theo ${ANALYTICS_TIMEZONE_LABEL}`}
        />
      </section>

      {/* Quick actions: the four things a merchant most often arrives
          wanting to do. Links to routes that already exist — no new
          destinations invented. */}
      <section aria-labelledby="quick-actions-heading" className={adminPanelClassName}>
        <div className="flex flex-col gap-1">
          <h3 id="quick-actions-heading" className={adminPanelTitleClassName}>
            Thao tác nhanh
          </h3>
          <p className="text-xs text-muted-foreground">Những thao tác thường dùng nhất.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/tenant-admin/orders" className={adminButtonSecondaryClassName}>
            Xem đơn hàng
          </Link>
          <Link href="/tenant-admin/products/new" className={adminButtonSecondaryClassName}>
            Thêm sản phẩm
          </Link>
          <Link href="/tenant-admin/shipping" className={adminButtonSecondaryClassName}>
            Cấu hình vận chuyển
          </Link>
          <Link href="/tenant-admin/payments" className={adminButtonSecondaryClassName}>
            Quản lý thanh toán
          </Link>
        </div>
      </section>
    </div>
  );
}
