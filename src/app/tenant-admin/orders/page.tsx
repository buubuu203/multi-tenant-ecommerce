import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { bulkUpdateOrderStatusAction } from '../actions';
import { BulkOrderStatusForm } from '../BulkOrderStatusForm';
import { Pagination } from '../Pagination';
import { listOrders, type ListOrdersOptions } from '@/lib/order-queries';
import { formatVnd, formatOrderDateTime } from '../format';
import Link from 'next/link';
import {
  resolveAnalyticsRange,
  ANALYTICS_TIMEZONE_LABEL,
  RANGE_ADJUSTMENT_MESSAGE,
} from '@/lib/analytics/date-range';
import { ExportCsvButton } from '../ExportCsvButton';
import {
  adminPageClassName,
  adminInputClassName,
  adminButtonSecondaryClassName,
  adminButtonPrimaryClassName,
  adminEyebrowClassName,
} from '../styles';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusBadge, statusLabel, toneForStatus } from '../StatusBadge';
import { AdminTabs } from '../AdminTabs';
import { FulfillmentSection } from './FulfillmentSection';
import {
  FULFILLMENT_CATEGORIES,
  CATEGORY_LABEL,
  getFulfillmentSummary,
  isFulfillmentCategory,
  listFulfillmentQueue,
} from '@/lib/fulfillment-queue';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Đơn hàng' };

const PAGE_SIZE = 20;
const ORDER_STATUSES = ['pending', 'fulfilled', 'cancelled'] as const;

// Order and payment status now render through the shared StatusBadge, which
// owns the colour mapping for every admin surface — the two local Record
// maps that used to live here were the duplication it was built to remove.

/**
 * Board 10 + board 28: the top-level tab row is now "Tất cả" plus the five
 * FulfillmentCategory values (Cần chuẩn bị / Chờ thanh toán / Cần xem lại /
 * Đã hoàn tất / Đã hủy), each carrying its own live count — this absorbs
 * both the old /tenant-admin/fulfillment route AND what used to be a
 * separate pending/fulfilled/cancelled status filter, into one set of
 * tabs. "Tất cả" keeps its OWN secondary status filter beneath it
 * (unchanged) for the cases that one isn't precise enough — a pending
 * order can be ready_to_fulfill, needs_payment or needs_review all at
 * once, so "Tổng quan"'s `?status=pending` link still resolves correctly
 * there.
 */
export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const params = await searchParams;
  const tab = typeof params.tab === 'string' ? params.tab : '';
  const activeCategory = isFulfillmentCategory(tab) ? tab : null;

  // Every tab's count comes from ONE summary read regardless of which tab
  // is active — a tab must show its own number even while a different one
  // is selected. When a category tab IS active, listFulfillmentQueue's own
  // Promise.all already computes this same summary alongside its rows, so
  // that read is reused instead of running the query twice.
  const categorySearch = typeof params.search === 'string' ? params.search : undefined;
  const categoryPage = Number(params.page) > 0 ? Math.floor(Number(params.page)) : 1;

  const fulfillmentData = activeCategory
    ? await listFulfillmentQueue(tenantId, {
        category: activeCategory,
        search: categorySearch,
        page: categoryPage,
      })
    : null;
  const summary = fulfillmentData?.summary ?? (await getFulfillmentSummary(tenantId));
  const totalOrders = Object.values(summary).reduce((sum, n) => sum + n, 0);

  const tabs = [
    {
      key: 'all',
      label: 'Tất cả',
      href: '/tenant-admin/orders',
      active: activeCategory === null,
      count: totalOrders,
    },
    ...FULFILLMENT_CATEGORIES.map((category) => ({
      key: category,
      label: CATEGORY_LABEL[category],
      href: `/tenant-admin/orders?tab=${category}`,
      active: activeCategory === category,
      count: summary[category],
    })),
  ];

  if (activeCategory && fulfillmentData) {
    return (
      <div className={adminPageClassName}>
        <AdminPageHeader
          eyebrow="Kinh doanh · Đơn hàng"
          title="Đơn hàng"
          helpSectionId="don-hang"
          actions={
            <ExportCsvButton
              dataset="orders"
              label="đơn hàng"
              confirmMessage="Xuất CSV đơn hàng? File chứa dữ liệu cá nhân của khách (tên, email, điện thoại, địa chỉ giao hàng) và không còn được bảo vệ bởi đăng nhập cửa hàng sau khi tải về."
            />
          }
        />
        <FulfillmentSection
          category={activeCategory}
          search={categorySearch}
          page={categoryPage}
          rows={fulfillmentData.rows}
          totalCount={fulfillmentData.totalCount}
          allParams={params}
          tabs={tabs}
        />
      </div>
    );
  }

  const q = typeof params.q === 'string' ? params.q : '';
  const status = typeof params.status === 'string' ? params.status : '';
  const page = Number(params.page) > 0 ? Math.floor(Number(params.page)) : 1;

  // Only filter by date when the merchant actually asked for one — an
  // unfiltered Orders page must keep showing every order. resolve…Range()
  // owns the boundary rules (inclusive days, Asia/Ho_Chi_Minh, half-open,
  // malformed input narrowing rather than widening), so they are defined
  // once and shared with Analytics instead of re-decided here.
  const from = typeof params.from === 'string' ? params.from : '';
  const to = typeof params.to === 'string' ? params.to : '';
  const dateFiltered = Boolean(from || to);
  const range = dateFiltered ? resolveAnalyticsRange({ from, to }) : null;

  const listOptions: ListOrdersOptions = {
    page,
    pageSize: PAGE_SIZE,
    ...(range ? { placedFrom: range.start, placedBefore: range.end } : {}),
    ...(q ? { search: q } : {}),
    ...(status && ORDER_STATUSES.includes(status as (typeof ORDER_STATUSES)[number])
      ? { status: status as (typeof ORDER_STATUSES)[number] }
      : {}),
  };
  // Read-only — see order-queries.ts. Nothing here writes to the database;
  // order creation/inventory reservation logic is untouched by this page.
  const { orders, totalCount } = await listOrders(tenantId, listOptions);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Kinh doanh · Đơn hàng"
        title="Đơn hàng"
        helpSectionId="don-hang"
        actions={
          <ExportCsvButton
            dataset="orders"
            label="đơn hàng"
            confirmMessage="Xuất CSV đơn hàng? File chứa dữ liệu cá nhân của khách (tên, email, điện thoại, địa chỉ giao hàng) và không còn được bảo vệ bởi đăng nhập cửa hàng sau khi tải về."
          />
        }
        meta={
          <span className={adminEyebrowClassName}>
            {totalCount} đơn{(q || status) && ' khớp'}
          </span>
        }
      />

      <section className="admin-glass flex flex-col gap-4 p-5" aria-label="Lọc đơn hàng">
        <form
          className="flex flex-wrap items-end gap-3"
          method="get"
          role="search"
          aria-label="Tìm và lọc đơn hàng"
        >
          <label className="flex min-w-0 basis-full flex-col gap-1 text-xs sm:flex-1">
            Tìm kiếm
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="Mã đơn, tên khách hoặc email"
              className={`w-full ${adminInputClassName}`}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            Từ ngày
            <input
              type="date"
              name="from"
              defaultValue={range?.fromDate ?? ''}
              className={adminInputClassName}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            Đến ngày
            <input
              type="date"
              name="to"
              defaultValue={range?.toDate ?? ''}
              className={adminInputClassName}
            />
          </label>
          {/* The tabs own the category; ?status= (from Tổng quan) is kept
            while the merchant changes a date or the search text. */}
          {status && <input type="hidden" name="status" value={status} />}
          <button type="submit" className={adminButtonPrimaryClassName}>
            Lọc
          </button>
          {dateFiltered && (
            <Link href="/tenant-admin/orders" className={`${adminButtonSecondaryClassName} py-1.5`}>
              Xóa ngày
            </Link>
          )}
        </form>

        <AdminTabs tabs={tabs} ariaLabel="Trạng thái đơn hàng" />

        {range && (
          <p className="text-xs text-muted-foreground" role="status">
            Hiện đơn đặt từ {range.fromDate} đến {range.toDate}, theo {ANALYTICS_TIMEZONE_LABEL}.
            {range.adjustment ? ` ${RANGE_ADJUSTMENT_MESSAGE[range.adjustment]}` : ''}
          </p>
        )}
      </section>

      <section className="admin-glass flex flex-col gap-3 p-5" aria-label="Danh sách đơn hàng">
        {/* Appears only while something is ticked (it hides itself). */}
        <BulkOrderStatusForm action={bulkUpdateOrderStatusAction} />
        {orders.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {q || status
              ? 'Không có đơn nào khớp với bộ lọc này.'
              : 'Chưa có đơn hàng nào. Đơn đặt trên cửa hàng sẽ hiện ở đây.'}
          </p>
        ) : (
          /* Board 10: a table; opening an order goes to its own page. */
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <caption className="sr-only">Danh sách đơn hàng</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="w-8 py-2 pr-2">
                    <span className="sr-only">Chọn</span>
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Mã đơn
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Khách hàng
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium whitespace-nowrap">
                    Ngày đặt
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    Tổng
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Thanh toán
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Giao hàng
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    data-status={order.status}
                    className="transition-colors hover:bg-surface-muted/60"
                  >
                    <td className="py-3 pr-2 align-middle">
                      {/* Outside the link, so ticking never opens an order.
                          data-status lets BulkOrderStatusForm validate the
                          selection client-side without a second fetch. */}
                      <input
                        type="checkbox"
                        name="orderIds"
                        value={order.id}
                        data-status={order.status}
                        form="bulk-orders-form"
                        aria-label={`Chọn đơn ${order.id}`}
                        className="h-4 w-4"
                      />
                    </td>
                    <td className="py-3 pr-3 align-middle">
                      <Link
                        href={`/tenant-admin/orders/${order.id}`}
                        aria-label={`Mở đơn ${order.id}`}
                        className="font-mono text-xs font-semibold underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                      >
                        {order.id.slice(0, 8).toUpperCase()}
                      </Link>
                    </td>
                    <td className="max-w-[14rem] py-3 pr-3 align-middle">
                      <span className="block truncate font-medium">{order.customer.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {order.itemCount} sản phẩm
                      </span>
                    </td>
                    <td className="py-3 pr-3 align-middle text-xs whitespace-nowrap text-muted-foreground">
                      <time dateTime={order.createdAt.toISOString()}>
                        {formatOrderDateTime(order.createdAt)}
                      </time>
                    </td>
                    <td className="money py-3 pr-3 text-right align-middle font-semibold whitespace-nowrap">
                      {formatVnd(order.total)}
                    </td>
                    <td className="py-3 pr-3 align-middle">
                      {order.paymentStatus ? (
                        <StatusBadge
                          status={statusLabel(order.paymentStatus)}
                          tone={toneForStatus(order.paymentStatus)}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="py-3 align-middle">
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Pagination
        basePath="/tenant-admin/orders"
        searchParams={params}
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={totalCount}
      />
    </div>
  );
}
