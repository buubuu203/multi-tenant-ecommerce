import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import {
  getOperationalMetrics,
  type StatusCount,
  type OperationalMetrics,
} from '@/lib/analytics/operational-metrics';
import {
  resolveAnalyticsRange,
  ANALYTICS_TIMEZONE_LABEL,
  toAnalyticsDate,
  MAX_RANGE_DAYS,
  RANGE_ADJUSTMENT_MESSAGE,
} from '@/lib/analytics/date-range';
import { AdminPageHeader } from '../AdminPageHeader';
import { TrendChart } from '../TrendChart';
import { getDailyOrderTrend } from '@/lib/analytics/order-trend';
import { getCategoryRevenue } from '@/lib/analytics/category-revenue';
import { getCustomerRetention } from '@/lib/analytics/customer-retention';
import { previousPeriodRange, computeComparison } from '@/lib/analytics/period-comparison';
import { formatVnd } from '../format';
import {
  adminPageClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
  adminSubtleClassName,
  adminHelpTextClassName,
  adminInputClassName,
  adminLabelClassName,
  adminButtonPrimaryClassName,
  adminButtonQuietClassName,
} from '../styles';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Phân tích' };

/**
 * Operational analytics: the facts this application stores, counted.
 *
 * Every number here is an exact count or sum over stored rows. Nothing
 * is modelled, estimated or attributed. The wording is deliberate
 * throughout — "order value" never becomes revenue, a succeeded payment
 * never becomes settlement, a fulfilled order never becomes a delivery —
 * because the risk of this page is not that a number is wrong but that a
 * correct number is read as a stronger claim than the data supports.
 */

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xử lý',
  fulfilled: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xử lý',
  succeeded: 'Đã thanh toán',
  failed: 'Thất bại',
  expired: 'Hết hạn',
  cancelled: 'Đã hủy',
};

const REJECTION_REASON_LABEL: Record<string, string> = {
  amount_mismatch: 'Sai lệch số tiền',
  unknown_payment: 'Thanh toán không xác định',
  invalid_payload: 'Dữ liệu không hợp lệ',
};

/** One headline figure: a label, the number, and an optional one-line caveat. */
function Metric({
  label,
  value,
  hint,
  delta,
}: {
  label: string;
  value: string;
  hint?: string;
  delta?: number | null;
}) {
  return (
    <div className="admin-glass flex flex-col gap-1 p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="flex items-baseline gap-2">
        <p
          className={`money font-bold whitespace-nowrap tabular-nums ${
            value.length > 8 ? 'text-2xl' : 'text-4xl'
          }`}
        >
          {value}
        </p>
        {delta != null && (
          <span
            className="text-xs font-semibold"
            style={{ color: delta > 0 ? 'var(--success, #16a34a)' : delta < 0 ? 'var(--danger, #dc2626)' : 'var(--muted-foreground)' }}
          >
            {delta > 0 ? '↑' : delta < 0 ? '↓' : '→'}{Math.abs(delta)}%
          </span>
        )}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** One row of a "Chỉ số / Giá trị" table. */
function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <tr>
      <th scope="row" className="py-2.5 text-left font-normal">
        {label}
        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
      </th>
      <td className="py-2.5 text-right tabular-nums">{value}</td>
    </tr>
  );
}

function KeyValueTable({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-border text-left">
          <th scope="col" className="py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Chỉ số
          </th>
          <th scope="col" className="py-1.5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Giá trị
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">{children}</tbody>
    </table>
  );
}

/**
 * A breakdown as a real table.
 *
 * Counts carry no colour and no badge: a status here is a bucket, not a
 * state needing attention, and the operational pages are where action
 * belongs. Text alone also means nothing depends on colour perception.
 */
function Breakdown({
  caption,
  rows,
  labels,
  total,
  emptyNote,
}: {
  caption: string;
  rows: StatusCount[];
  labels: Record<string, string>;
  total: number;
  emptyNote: string;
}) {
  if (total === 0) {
    return <p className={adminHelpTextClassName}>{emptyNote}</p>;
  }
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-border text-left">
          <th scope="col" className="py-1.5 font-medium">
            Trạng thái
          </th>
          <th scope="col" className="py-1.5 text-right font-medium">
            Số lượng
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.key}>
            <th scope="row" className="py-1.5 text-left font-normal">
              {labels[row.key] ?? row.key}
            </th>
            <td className="py-1.5 text-right tabular-nums">{row.count}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t border-border">
          <th scope="row" className="py-1.5 text-left font-medium">
            Tổng
          </th>
          <td className="py-1.5 text-right font-medium tabular-nums">{total}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function Panel({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={adminPanelClassName}>
      <div className="flex flex-col gap-1">
        <h3 id={id} className={adminPanelTitleClassName}>
          {title}
        </h3>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
      {children}
    </section>
  );
}

const RANGE_CHIPS = [7, 30, 90] as const;

function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  // Authorize BEFORE reading anything. A layout's early return does not
  // stop this page streaming its own payload, so the check belongs here
  // as well — the rule every admin page in this app follows.
  const { tenantId } = await requireTenantAdmin();

  const params = await searchParams;
  const range = resolveAnalyticsRange({ from: params.from, to: params.to });
  const prevRange = previousPeriodRange(range);
  const [metrics, trend, categoryRevenue, retention, prevMetrics]: [OperationalMetrics, Awaited<ReturnType<typeof getDailyOrderTrend>>, Awaited<ReturnType<typeof getCategoryRevenue>>, Awaited<ReturnType<typeof getCustomerRetention>>, OperationalMetrics] =
    await Promise.all([getOperationalMetrics(tenantId, range), getDailyOrderTrend(tenantId, range), getCategoryRevenue(tenantId, range), getCustomerRetention(tenantId, range), getOperationalMetrics(tenantId, { ...range, start: prevRange.start, end: prevRange.end })]);
  const { snapshot } = metrics;
  const comparison = computeComparison(
    { orders: metrics.ordersTotal, value: metrics.orderValue, customers: metrics.customersCreated },
    { orders: prevMetrics.ordersTotal, value: prevMetrics.orderValue, customers: prevMetrics.customersCreated },
  );

  const averageOrderValue =
    metrics.orderValueOrderCount > 0
      ? Math.round(metrics.orderValue / metrics.orderValueOrderCount)
      : 0;

  const today = toAnalyticsDate(new Date());
  const isPreset = (RANGE_CHIPS as readonly number[]).includes(range.days) && range.toDate === today;
  const chipClass = (active: boolean) =>
    `flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
      active ? 'bg-foreground text-background' : 'hover:bg-surface-muted'
    }`;

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Kinh doanh · Phân tích"
        title="Phân tích"
        helpSectionId="phan-tich"
        actions={
          <nav
            aria-label="Chọn khoảng thời gian"
            className="flex flex-wrap items-center gap-1 whitespace-nowrap rounded-full sm:flex-nowrap border border-border bg-surface-muted p-1"
          >
            {RANGE_CHIPS.map((days) => {
              const active = isPreset && range.days === days;
              return (
                <Link
                  key={days}
                  href={`/tenant-admin/analytics?from=${shiftDate(today, -(days - 1))}&to=${today}`}
                  aria-current={active ? 'true' : undefined}
                  className={chipClass(active)}
                >
                  {days} ngày
                </Link>
              );
            })}
            <details className="relative">
              <summary
                className={`${chipClass(!isPreset)} cursor-pointer list-none marker:content-none`}
              >
                Tùy chọn
              </summary>
              <section
                aria-labelledby="range"
                className="admin-glass absolute right-0 top-full z-20 mt-2 flex w-[min(92vw,420px)] flex-col gap-3 p-4"
              >
                <h3 id="range" className={adminPanelTitleClassName}>
                  Khoảng thời gian
                </h3>
                {/* A plain GET form: no JavaScript needed, the range lives in the
                    URL, and the page is shareable and reloadable. */}
                <form
                  method="get"
                  aria-label="Lọc phân tích theo khoảng thời gian"
                  className="flex flex-wrap items-end gap-3"
                >
                  <label className={adminLabelClassName}>
                    <span className="font-medium">Từ ngày</span>
                    <input
                      type="date"
                      name="from"
                      defaultValue={range.fromDate}
                      className={adminInputClassName}
                    />
                  </label>
                  <label className={adminLabelClassName}>
                    <span className="font-medium">Đến ngày</span>
                    <input
                      type="date"
                      name="to"
                      defaultValue={range.toDate}
                      className={adminInputClassName}
                    />
                  </label>
                  <button type="submit" className={adminButtonPrimaryClassName}>
                    Áp dụng
                  </button>
                  <Link href="/tenant-admin/analytics" className={adminButtonQuietClassName}>
                    Đặt lại
                  </Link>
                </form>
              </section>
            </details>
            {/* Múi giờ và giới hạn khoảng ngày — gom vào một nút ⓘ cạnh
                bộ lọc ngày, thay vì một dòng chữ riêng dưới tiêu đề. */}
            <details className="relative">
              <summary
                aria-label="Thông tin về khoảng thời gian"
                className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full text-sm marker:content-none hover:bg-surface"
              >
                <span aria-hidden="true">ⓘ</span>
              </summary>
              <section
                aria-label="Thông tin về khoảng thời gian"
                className="admin-glass absolute right-0 top-full z-20 mt-2 w-[min(92vw,320px)] p-4 text-xs text-muted-foreground"
              >
                Tính cả hai ngày đầu và cuối. Ranh giới ngày theo {ANALYTICS_TIMEZONE_LABEL}, cố
                định cho mọi cửa hàng, không cấu hình riêng từng cửa hàng. Một khoảng tối đa{' '}
                {MAX_RANGE_DAYS} ngày.
              </section>
            </details>
          </nav>
        }
      />

      {range.adjustment && (
        // Never silently show a different window from the one asked
        // for. role=status so it is announced without stealing focus.
        <p role="status" className="px-1 text-xs font-medium">
          {RANGE_ADJUSTMENT_MESSAGE[range.adjustment]}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Đơn đã đặt" value={String(metrics.ordersTotal)} hint="Gồm cả đơn đã hủy." delta={comparison.ordersDelta} />
        <Metric
          label="Giá trị đơn hàng"
          value={formatVnd(metrics.orderValue)}
          hint="Không tính đơn đã hủy · không phải doanh thu."
          delta={comparison.valueDelta}
        />
        <Metric
          label="Giá trị đơn trung bình"
          value={formatVnd(averageOrderValue)}
          hint={`Trên ${metrics.orderValueOrderCount} đơn được tính.`}
        />
        <Metric
          label="Tổng khách hàng"
          value={String(snapshot.customersTotal)}
          hint="Tính đến hiện tại."
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          id="orders"
          title="Đơn hàng trong kỳ"
          note="Đơn theo ngày đặt. Trạng thái là vòng đời đơn hàng của chính ứng dụng này."
        >
          <TrendChart
            series={trend}
            title="Đơn theo ngày"
            caption={`Từ ${range.fromDate} đến ${range.toDate}`}
          />
          <Breakdown
            caption="Đơn theo trạng thái"
            rows={metrics.ordersByStatus}
            labels={ORDER_STATUS_LABEL}
            total={metrics.ordersTotal}
            emptyNote="Không có đơn nào được đặt trong kỳ này."
          />
          <p className={adminHelpTextClassName}>
            <Link href="/tenant-admin/orders" className="underline">
              Mở Đơn hàng
            </Link>{' '}
            để xử lý các đơn này, hoặc{' '}
            <Link href="/tenant-admin/orders?tab=ready_to_fulfill" className="underline">
              Chuẩn bị giao hàng
            </Link>{' '}
            để xem đơn cần chuẩn bị.
          </p>
        </Panel>

        <Panel
          id="payments"
          title="Thanh toán"
          note="Bản ghi thanh toán theo ngày được mở. Trạng thái thanh toán tách biệt với trạng thái đơn hàng."
        >
          <Breakdown
            caption="Thanh toán theo trạng thái"
            rows={metrics.paymentsByStatus}
            labels={PAYMENT_STATUS_LABEL}
            total={metrics.paymentsTotal}
            emptyNote="Không có thanh toán nào được mở trong kỳ này."
          />
          <Breakdown
            caption="Bằng chứng webhook bị từ chối theo lý do"
            rows={metrics.rejectionsByReason}
            labels={REJECTION_REASON_LABEL}
            total={metrics.rejectionsTotal}
            emptyNote="Không có webhook nào của nhà cung cấp bị từ chối lần đầu trong kỳ này."
          />
          <p className="text-xs text-muted-foreground">
            <Link href="/tenant-admin/payments?modal=giao-dich" className="underline">
              Mở Theo dõi thanh toán
            </Link>
            .
          </p>
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          id="catalog"
          title="Danh mục và tồn kho"
          note="Tính đến hiện tại, nên khoảng thời gian ở trên không áp dụng."
        >
          <KeyValueTable caption="Danh mục và tồn kho">
            <Row label="Sản phẩm đang bán" value={String(snapshot.activeProducts)} />
            <Row label="Sản phẩm nháp" value={String(snapshot.draftProducts)} />
            <Row label="Biến thể đang bán" value={String(snapshot.activeVariants)} />
            <Row label="Hết hàng" value={String(snapshot.variantsOutOfStock)} />
            <Row
              label="Sắp hết hàng"
              value={String(snapshot.variantsLowStock)}
              note={`Còn từ 1 đến ${snapshot.lowStockThreshold} có thể bán`}
            />
            <Row
              label="Tồn kho thực tế"
              value={String(snapshot.onHandUnits)}
              note={`${snapshot.reservedUnits} đã giữ chỗ cho các đơn đã đặt`}
            />
          </KeyValueTable>
          <p className={adminHelpTextClassName}>
            <Link href="/tenant-admin/catalog" className="underline">
              Mở Danh mục
            </Link>
          </p>
        </Panel>

        <Panel
          id="customers"
          title="Khách hàng"
          note="Mỗi khách hàng là một địa chỉ email. Chỉ là số đếm — không chấm điểm, phân hạng hay phân nhóm."
        >
          <KeyValueTable caption="Khách hàng">
            <Row label="Mới trong kỳ" value={String(metrics.customersCreated)} />
            <Row label="Đã có đơn" value={String(snapshot.customersWithOrders)} />
            <Row label="Có từ hai đơn trở lên" value={String(snapshot.customersWithRepeatOrders)} />
          </KeyValueTable>
          <p className={adminHelpTextClassName}>
            <Link href="/tenant-admin/customers" className="underline">
              Mở Khách hàng
            </Link>
          </p>
        </Panel>
      </div>

      {categoryRevenue.length > 0 && (
        <Panel
          id="category-revenue"
          title="Giá trị theo phân loại"
          note="Giá trị đơn hàng (không tính đơn hủy) chia theo phân loại sản phẩm, trong kỳ đang xem."
        >
          <KeyValueTable caption="Giá trị theo phân loại">
            {categoryRevenue.map((row) => (
              <Row
                key={row.categoryName}
                label={row.categoryName}
                value={formatVnd(row.totalValue)}
                note={`${row.orderItemCount} sản phẩm đã bán`}
              />
            ))}
          </KeyValueTable>
        </Panel>
      )}

      <Panel
        id="customer-retention"
        title="Khách hàng"
        note="Phân tích khách hàng mua hàng trong kỳ đang xem."
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="flex flex-col gap-1">
            <span className={adminSubtleClassName} style={{ fontSize: 12 }}>Tổng khách hàng</span>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{retention.totalCustomers}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className={adminSubtleClassName} style={{ fontSize: 12 }}>Khách mới (kỳ này)</span>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{retention.newCustomers}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className={adminSubtleClassName} style={{ fontSize: 12 }}>Tỷ lệ mua lại</span>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{retention.repeatPurchaseRate}%</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className={adminSubtleClassName} style={{ fontSize: 12 }}>TB đơn/khách</span>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{retention.averageOrdersPerCustomer}</span>
          </div>
        </div>

        {retention.topCustomers.length > 0 && (
          <>
            <h4 style={{ fontSize: 13, fontWeight: 600, marginTop: 16, marginBottom: 8 }}>
              Top khách hàng
            </h4>
            <KeyValueTable caption="Top khách hàng">
              {retention.topCustomers.map((c) => (
                <Row
                  key={c.id}
                  label={c.name}
                  value={formatVnd(c.totalSpent)}
                  note={`${c.orderCount} đơn`}
                />
              ))}
            </KeyValueTable>
          </>
        )}
      </Panel>

      {/* Board 20: bốn đoạn định nghĩa cố định gom vào MỘT nút ⓘ. The words
          are unchanged — only where they live. */}
      <details className="admin-glass group p-5">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold marker:content-none">
          <span
            aria-hidden="true"
            className="inline-flex size-6 items-center justify-center rounded-full border border-border text-xs"
          >
            i
          </span>
          Giải thích các số liệu
        </summary>
        <div className="mt-4 flex flex-col gap-4">
          <div>
            <h4 className={adminPanelTitleClassName}>Giá trị đơn hàng là gì</h4>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-xs text-muted-foreground">
              <li>Đã gồm phí vận chuyển và trừ giảm giá, theo số tiền lưu trên từng đơn.</li>
              <li>Không tính đơn đã hủy. Đơn chờ xử lý và đã hoàn tất đều được tính.</li>
              <li>
                Đơn chưa thanh toán vẫn được tính — không số liệu nào ở đây phụ thuộc trạng thái
                thanh toán.
              </li>
              <li>Giảm giá đã được phản ánh: mỗi dòng lưu giá thực sự đã tính.</li>
              <li>
                Được tính lại từ ảnh chụp từng dòng hàng mỗi lần xem, nên không bao giờ lệch so với
                các đơn mà nó mô tả.
              </li>
              <li className="font-medium text-foreground">
                Đây không phải doanh thu, doanh số ròng, tiền đã nhận hay lợi nhuận. Ứng dụng này
                không bao giờ nhìn thấy tài khoản ngân hàng, nên không con số nào ở đây có nghĩa là
                tiền đã về.
              </li>
            </ul>
          </div>
          <div>
            <h4 className={adminPanelTitleClassName}>Ý nghĩa các trạng thái thanh toán</h4>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-xs text-muted-foreground">
              <li>
                <span className="font-medium text-foreground">Thành công</span> nghĩa là ứng dụng đã
                nhận xác nhận từ nhà cung cấp và số tiền báo về khớp. Điều đó không chứng minh tiền
                đã về tài khoản ngân hàng — việc quyết toán không bao giờ được ghi nhận.
              </li>
              <li>
                <span className="font-medium text-foreground">
                  Chờ xử lý trên đơn COD là bình thường
                </span>
                , không phải lỗi. Tiền mặt được thanh toán với bên giao hàng và không có gì ghi lại
                việc đã thu hay chưa, nên thanh toán COD luôn ở trạng thái chờ xử lý.
              </li>
              <li>Hết hạn và đã hủy mô tả lần thanh toán, không phải đơn hàng.</li>
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Các lần từ chối riêng biệt lần đầu xuất hiện trong kỳ, mỗi lần chỉ đếm một lần dù nhà
              cung cấp gửi lại bao nhiêu lần. Đây là bằng chứng một webhook đã bị từ chối — không
              phải đối soát, và chưa có gì được khôi phục hay giải quyết. Các lần từ chối không gắn
              được với cửa hàng nào thuộc cấp nền tảng và không bao giờ hiện ở đây.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Có thể bán là tồn kho trừ đã giữ chỗ. Hàng giữ chỗ nằm ở các đơn đã đặt nhưng chưa hoàn
            tất hoặc hủy. Đây là mức tồn kho hệ thống ghi nhận; không phải kiểm kê thực tế, và ở
            đây không dự báo hay đề xuất nhập thêm hàng.
          </p>
        </div>
      </details>

      <section aria-labelledby="not-measured" className={adminSubtleClassName}>
        <h3 id="not-measured" className={adminPanelTitleClassName}>
          Trang này không thể cho bạn biết điều gì
        </h3>
        <p className="text-xs text-muted-foreground">
          Đây không phải các màn hình còn thiếu — ứng dụng không ghi nhận dữ kiện nền, nên không
          con số nào có thể trung thực: quyết toán ngân hàng, thu tiền mặt COD, tiến độ giao hàng
          hoặc vận chuyển, phí của đơn vị vận chuyển, đổi trả, hoàn tiền, lợi nhuận,
          biên lợi nhuận, thuế, attribution marketing, tỷ lệ chuyển đổi và sự đồng ý của khách
          hàng. Không có gì ở đây là chứng từ kế toán, VAT hay ngân hàng.
        </p>
      </section>
    </div>
  );
}
