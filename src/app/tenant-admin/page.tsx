import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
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
import { getDailyOrderTrend } from '@/lib/analytics/order-trend';
import { resolvePeriod, PERIODS } from '@/lib/analytics/periods';
import { ANALYTICS_TIMEZONE_LABEL, RANGE_ADJUSTMENT_MESSAGE } from '@/lib/analytics/date-range';
import { statusLabel } from './StatusBadge';
import { getDictionary, getLocale } from '@/lib/i18n';
import { getTopSellingProducts } from '@/lib/analytics/top-products';
import { ActionForm } from '@/components/ActionForm';
import { adjustInventoryOnHandAction } from './actions';

const PERIOD_SHORT_LABEL: Record<(typeof PERIODS)[number], string> = {
  today: 'Hôm nay',
  last_7_days: '7 ngày',
  last_30_days: '30 ngày',
  this_month: 'Tháng này',
  last_month: 'Tháng trước',
  custom: 'Tự chọn',
};

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tổng quan' };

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
  const locale = await getLocale();
  const headerList = await headers();
  const proto = headerList.get('x-forwarded-proto') ?? 'http';
  const currentHost = headerList.get('host') ?? '';
  const portSuffix = currentHost.includes(':') ? `:${currentHost.split(':')[1]}` : '';
  const [kpis, trend, checklist, needsReviewCount, productsMissingMedia, dict, primaryDomain, topProducts, pendingQuestionsCount, pendingRestockCount, lowStockItems] =
    await Promise.all([
      getTenantKpis(tenantId, range),
      getDailyOrderTrend(tenantId, range),
      getOnboardingChecklist(tenantId),
      countPaymentsNeedingReview(tenantId),
      db.product.count({ where: { tenantId, media: { none: {} } } }),
      getDictionary(locale),
      db.domain.findFirst({ where: { tenantId, isPrimary: true } }),
      getTopSellingProducts(tenantId, 5),
      db.productQuestion.count({ where: { tenantId, answer: null } }),
      db.restockNotification.count({ where: { tenantId, notified: false } }),
      db.inventory.findMany({
        where: { tenantId, onHand: { lte: LOW_STOCK_THRESHOLD } },
        take: 10,
        orderBy: { onHand: 'asc' },
        include: {
          productVariant: {
            include: {
              product: { select: { name: true } },
            },
          },
        },
      }),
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
      hint: 'Đã trừ giảm giá, gồm phí vận chuyển, kể cả đơn chưa thanh toán',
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
      href: '/tenant-admin/payments?modal=giao-dich',
    },
    {
      id: 'low-stock',
      count: kpis.lowStockVariants,
      title: 'Biến thể sắp hết hàng',
      detail: `Còn từ ${LOW_STOCK_THRESHOLD} trở xuống.`,
      href: '/tenant-admin/catalog',
    },
    {
      id: 'pending-questions',
      count: pendingQuestionsCount,
      title: 'Câu hỏi chờ trả lời',
      detail: `${pendingQuestionsCount} câu hỏi từ khách hàng chưa được trả lời.`,
      href: '/tenant-admin/questions?filter=unanswered',
    },
    {
      id: 'pending-restock',
      count: pendingRestockCount,
      title: 'Khách chờ thông báo có hàng',
      detail: `${pendingRestockCount} khách đăng ký nhận thông báo khi sản phẩm có hàng lại.`,
      href: '/tenant-admin/restock',
    },
  ].filter((todo) => todo.count > 0);

  const NEXT_REASON: Record<string, string> = {
    product_media: 'Sản phẩm có ảnh thì khách mới hình dung được món hàng trước khi đặt.',
    payment_method: 'Khách sẽ không đặt được hàng khi chưa có phương thức thanh toán nào đang bật.',
    shipping_method: 'Khách sẽ không đặt được hàng khi chưa có phương thức giao hàng nào đang bật.',
    banner: 'Banner là thứ đầu tiên khách thấy ở trang chủ.',
    branding: 'Tên, logo và favicon giúp cửa hàng nhận diện được trên mọi trang.',
    footer_contact: 'Khách cần biết liên hệ bạn bằng cách nào khi có vấn đề với đơn.',
    privacy: 'Cần công bố thông báo quyền riêng tư trước khi thu thập thông tin khách.',
    telegram: 'Nhận thông báo đơn mới ngay trên Telegram.',
  };
  const nextAction: Record<string, string> = {
    payment_method: 'Thêm phương thức',
    shipping_method: 'Thêm phương thức',
  };

  const periodChipClass = (active: boolean) =>
    `flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
      active ? 'bg-foreground text-background' : 'hover:bg-surface-muted'
    }`;
  const periodShort = (iso: string) => {
    const [, month, day] = iso.split('-');
    return `${day}/${month}`;
  };

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Tổng quan"
        title="Cửa hàng hôm nay."
        helpSectionId="tong-quan"
        actions={
          <>
            {primaryDomain && (
              <a
                href={`${proto}://${primaryDomain.hostname}${portSuffix}/`}
                target="_blank"
                rel="noreferrer"
                className={adminButtonSecondaryClassName}
              >
                {dict.admin.viewStorefront}
                <span aria-hidden="true"> ↗</span>
              </a>
            )}
            <Link href="/tenant-admin/products/new" className={adminButtonPrimaryClassName}>
              Thêm sản phẩm
            </Link>
          </>
        }
      />

      {/* "Thiết lập để mở bán" — board 11. Tự ẩn khi đủ 8/8: một checklist
          đã xong không còn là việc cần làm. */}
      {checklist.doneCount < checklist.total && (
        <section aria-labelledby="checklist-heading" className={adminPanelClassName}>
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
            <p className="text-[15px]">
              <span className="font-semibold">Tiếp theo: {checklist.next.label.toLowerCase()}</span>
              {NEXT_REASON[checklist.next.id] && (
                <span className="ml-3 text-muted-foreground">{NEXT_REASON[checklist.next.id]}</span>
              )}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {checklist.next && (
              <Link href={checklist.next.href} className={adminButtonPrimaryClassName}>
                {nextAction[checklist.next.id] ?? 'Thực hiện ngay'}
              </Link>
            )}
            <details className="group w-full sm:w-auto">
              <summary
                className={`${adminButtonSecondaryClassName} cursor-pointer list-none marker:content-none`}
              >
                Xem cả {checklist.total} bước
              </summary>
              <ul className="mt-3 flex flex-col gap-1 text-sm">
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
            </details>
          </div>
        </section>
      )}

      {/* "Việc cần làm" — board 11: biến số liệu thành hành động. Rỗng khi
          không có gì cần chú ý — không hiện một khối trống. */}
      {todos.length > 0 && (
        <section aria-labelledby="todo-heading" className={adminPanelClassName}>
          <h3 id="todo-heading" className={adminPanelTitleClassName}>
            Việc cần làm
          </h3>
          <ul className="flex flex-col">
            {todos.map((todo, index) => (
              <li
                key={todo.id}
                className={`flex flex-wrap items-center gap-4 py-3.5 ${
                  index > 0 ? 'border-t border-border' : ''
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-sm font-semibold text-background tabular-nums"
                >
                  {todo.id === 'missing-media' ? '!' : todo.count}
                </span>
                <p className="min-w-[220px] flex-1 text-sm">
                  <span className="block text-base font-semibold">{todo.title}</span>
                  <span className="text-muted-foreground">{todo.detail}</span>
                </p>
                <Link href={todo.href} className={adminButtonSecondaryClassName}>
                  {todo.id === 'needs-review' ? 'Mở thanh toán' : todo.id === 'pending-questions' ? 'Mở hỏi đáp' : 'Mở danh mục'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Kỳ báo cáo — board 11: chip nhanh thay cho select. A plain GET:
          the window lives in the URL, so it can be bookmarked and needs no
          JavaScript. Supplying either date switches to "Tự chọn". */}
      <section aria-labelledby="period-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="period-heading" className="admin-kicker">
            Kỳ báo cáo · {periodShort(range.fromDate)} đến {periodShort(range.toDate)}
          </h3>
          <nav
            aria-label="Chọn kỳ báo cáo"
            className="flex flex-wrap gap-1 rounded-full border border-border bg-surface-muted p-1"
          >
            {PERIODS.map((option) => (
              <Link
                key={option}
                href={
                  option === 'last_30_days' ? '/tenant-admin' : `/tenant-admin?period=${option}`
                }
                aria-current={period === option ? 'true' : undefined}
                className={periodChipClass(period === option)}
              >
                {PERIOD_SHORT_LABEL[option]}
              </Link>
            ))}
          </nav>
        </div>
        {period === 'custom' && (
          <form
            method="get"
            aria-label="Chọn khoảng ngày tùy chọn"
            className="flex flex-wrap items-end gap-3"
          >
            <input type="hidden" name="period" value="custom" />
            <label className="flex flex-col gap-1 text-xs">
              Từ
              <input
                type="date"
                name="from"
                defaultValue={range.fromDate}
                className={adminInputClassName}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs">
              Đến
              <input
                type="date"
                name="to"
                defaultValue={range.toDate}
                className={adminInputClassName}
              />
            </label>
            <button type="submit" className={adminButtonSecondaryClassName}>
              Áp dụng
            </button>
          </form>
        )}
        <p className="text-xs text-muted-foreground">
          {range.days} ngày, theo {ANALYTICS_TIMEZONE_LABEL}.
          {range.adjustment ? ` ${RANGE_ADJUSTMENT_MESSAGE[range.adjustment]}` : ''}
        </p>
      </section>

      <section aria-labelledby="kpi-heading" className="flex flex-col gap-3">
        <h3 id="kpi-heading" className="sr-only">
          Cửa hàng hôm nay
        </h3>
        {isEmptyStore && (
          <p className="text-xs text-muted-foreground">
            Cửa hàng chưa có đơn hay sản phẩm nào, nên các số dưới đây đều bằng 0 — đây không phải
            lỗi hiển thị. Hoàn thành checklist &ldquo;Thiết lập để mở bán&rdquo; ở trên để bắt đầu.
          </p>
        )}
        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card, index) => (
            <Link
              key={card.label}
              href={card.href}
              className={`group admin-glass flex h-full flex-col gap-1.5 p-5 transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
                index === cards.length - 1 && cards.length % 4 === 1 ? 'xl:col-span-4' : ''
              }`}
            >
              <span className="text-sm text-muted-foreground">{card.label}</span>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span
                  className={`money font-bold whitespace-nowrap tabular-nums ${
                    card.value.length > 8 ? 'text-2xl' : 'text-4xl'
                  }`}
                >
                  {card.value}
                </span>
                {/* The direction is spelled out as a word, not left to an
                    arrow or a colour — it has to survive greyscale. */}
                {card.change && (
                  <span className="text-xs font-medium text-muted-foreground">
                    {card.change === 'no change'
                      ? 'không đổi so với kỳ trước'
                      : `${card.change} so với kỳ trước`}
                  </span>
                )}
              </div>
              <span className="text-sm text-foreground">{card.hint}</span>
              {card.needsAttention && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-500">
                  Cần chú ý
                </span>
              )}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="trend-heading" className={adminPanelClassName}>
        <h3 id="trend-heading" className="sr-only">
          Xu hướng đơn hàng
        </h3>
        <TrendChart
          series={trend}
          title="Xu hướng đơn hàng"
          caption={`Từ ${range.fromDate} đến ${range.toDate}, theo ${ANALYTICS_TIMEZONE_LABEL}`}
        />
      </section>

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
      </section>

      {lowStockItems.length > 0 && (
        <section aria-labelledby="low-stock-heading" className={adminPanelClassName}>
          <div className="flex items-center justify-between">
            <h3 id="low-stock-heading" className={adminPanelTitleClassName}>
              Sắp hết hàng
            </h3>
            <Link href="/tenant-admin/low-stock" className="text-sm text-muted-foreground hover:underline">
              Xem tất cả →
            </Link>
          </div>
          <ul className="flex flex-col">
            {lowStockItems.map((inv) => {
              const productName = inv.productVariant.product.name;
              const sku = inv.productVariant.sku;
              const available = inv.onHand - inv.reserved;
              return (
                <li key={inv.id} className="flex flex-wrap items-center gap-3 border-t border-border py-3 first:border-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium">{productName}</span>
                    {sku && (
                      <span className="text-xs text-muted-foreground">SKU: {sku}</span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      Thực tồn: {inv.onHand} · Khả dụng: {available}
                    </span>
                  </div>
                  <ActionForm
                    action={adjustInventoryOnHandAction}
                    submitLabel="+10"
                    successMessage="Đã điều chỉnh tồn kho."
                    className="flex items-center gap-1"
                  >
                    <input type="hidden" name="productVariantId" value={inv.productVariantId} />
                    <input type="hidden" name="adjustment" value="10" />
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {topProducts.length > 0 && (
        <section aria-labelledby="top-products-heading" className={adminPanelClassName}>
          <div className="flex items-center justify-between">
            <h3 id="top-products-heading" className={adminPanelTitleClassName}>
              Sản phẩm bán chạy
            </h3>
            <Link href="/tenant-admin/catalog" className="text-sm text-muted-foreground hover:underline">
              Xem tất cả →
            </Link>
          </div>
          <ol className="flex flex-col">
            {topProducts.map((p, i) => (
              <li
                key={p.productId}
                className={`flex items-center gap-3 py-3 ${i > 0 ? 'border-t border-border' : ''}`}
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-bold tabular-nums">
                  {i + 1}
                </span>
                {p.imageUrl ? (
                  <img
                    src={p.imageUrl}
                    alt=""
                    className="size-10 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground">
                    📦
                  </span>
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{p.productName}</span>
                  <span className="text-xs text-muted-foreground">
                    {p.totalQuantity} đã bán · {formatVnd(p.totalRevenue)}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
