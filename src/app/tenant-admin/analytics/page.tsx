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
  MAX_RANGE_DAYS,
  RANGE_ADJUSTMENT_MESSAGE,
} from '@/lib/analytics/date-range';
import { AdminPageHeader } from '../AdminPageHeader';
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
  adminEyebrowClassName,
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
  succeeded: 'Thành công',
  failed: 'Thất bại',
  expired: 'Hết hạn',
  cancelled: 'Đã hủy',
};

const REJECTION_REASON_LABEL: Record<string, string> = {
  amount_mismatch: 'Sai lệch số tiền',
  unknown_payment: 'Thanh toán không xác định',
  invalid_payload: 'Payload không hợp lệ',
};

/** One figure with its own definition attached, never a bare number. */
function Metric({
  label,
  value,
  definition,
}: {
  label: string;
  value: string;
  definition: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface-muted p-3">
      <p className={adminEyebrowClassName}>{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{definition}</p>
    </div>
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
  const metrics: OperationalMetrics = await getOperationalMetrics(tenantId, range);
  const { snapshot } = metrics;

  const averageOrderValue =
    metrics.orderValueOrderCount > 0
      ? Math.round(metrics.orderValue / metrics.orderValueOrderCount)
      : 0;

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Kinh doanh · Phân tích"
        title="Phân tích"
        description="Số liệu đếm chính xác từ đơn hàng, thanh toán, khách hàng và tồn kho mà cửa hàng này đã ghi nhận. Mỗi con số đều được định nghĩa ngay trên trang."
        helpSectionId="phan-tich"
        meta={
          <span className={adminEyebrowClassName}>
            {range.fromDate} → {range.toDate}
          </span>
        }
      />

      <section aria-labelledby="range" className={adminPanelClassName}>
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
        <p className="text-xs text-muted-foreground">
          Tính cả hai ngày đầu và cuối. Ranh giới ngày theo {ANALYTICS_TIMEZONE_LABEL}, cố định cho
          mọi cửa hàng, không cấu hình riêng từng cửa hàng. Một khoảng tối đa {MAX_RANGE_DAYS} ngày.
        </p>
        {range.adjustment && (
          // Never silently show a different window from the one asked
          // for. role=status so it is announced without stealing focus.
          <p role="status" className="text-xs font-medium">
            {RANGE_ADJUSTMENT_MESSAGE[range.adjustment]}
          </p>
        )}
      </section>

      <Panel
        id="orders"
        title="Đơn hàng trong kỳ"
        note="Đơn theo ngày đặt. Trạng thái là vòng đời đơn hàng của chính ứng dụng này."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Metric
            label="Đơn đã đặt"
            value={String(metrics.ordersTotal)}
            definition="Mọi đơn được tạo trong kỳ, gồm cả đơn đã hủy."
          />
          <Metric
            label="Giá trị đơn hàng"
            value={formatVnd(metrics.orderValue)}
            definition="Tiền hàng cộng phí vận chuyển, không tính đơn đã hủy. Không phải doanh thu — xem bên dưới."
          />
          <Metric
            label="Giá trị đơn trung bình"
            value={formatVnd(averageOrderValue)}
            definition={`Giá trị đơn hàng chia cho ${metrics.orderValueOrderCount} đơn được tính.`}
          />
        </div>

        <Breakdown
          caption="Đơn theo trạng thái"
          rows={metrics.ordersByStatus}
          labels={ORDER_STATUS_LABEL}
          total={metrics.ordersTotal}
          emptyNote="Không có đơn nào được đặt trong kỳ này."
        />

        <div className={adminSubtleClassName}>
          <h4 className={adminPanelTitleClassName}>Giá trị đơn hàng là gì</h4>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-xs text-muted-foreground">
            <li>Đã gồm phí vận chuyển, theo số tiền lưu trên từng đơn.</li>
            <li>Không tính đơn đã hủy. Đơn chờ xử lý và đã hoàn tất đều được tính.</li>
            <li>Đơn chưa thanh toán vẫn được tính — không số liệu nào ở đây phụ thuộc trạng thái thanh toán.</li>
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

        <p className={adminHelpTextClassName}>
          <Link href="/tenant-admin/orders" className="underline">
            Mở Đơn hàng
          </Link>{' '}
          để xử lý các đơn này, hoặc{' '}
          <Link href="/tenant-admin/fulfillment" className="underline">
            Chuẩn bị giao hàng
          </Link>{' '}
          để xem đơn cần chuẩn bị.
        </p>
      </Panel>

      <Panel
        id="payments"
        title="Thanh toán trong kỳ"
        note="Bản ghi thanh toán theo ngày được mở. Trạng thái thanh toán tách biệt với trạng thái đơn hàng."
      >
        <Breakdown
          caption="Thanh toán theo trạng thái"
          rows={metrics.paymentsByStatus}
          labels={PAYMENT_STATUS_LABEL}
          total={metrics.paymentsTotal}
          emptyNote="Không có thanh toán nào được mở trong kỳ này."
        />

        <div className={adminSubtleClassName}>
          <h4 className={adminPanelTitleClassName}>Ý nghĩa các trạng thái</h4>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-xs text-muted-foreground">
            <li>
              <span className="font-medium text-foreground">Thành công</span> nghĩa là ứng dụng đã
              nhận xác nhận từ nhà cung cấp và số tiền báo về khớp. Điều đó không chứng minh tiền đã
              về tài khoản ngân hàng — việc quyết toán không bao giờ được ghi nhận.
            </li>
            <li>
              <span className="font-medium text-foreground">Chờ xử lý trên đơn COD là bình thường</span>
              , không phải lỗi. Tiền mặt được thanh toán với bên giao hàng và không có gì ghi lại
              việc đã thu hay chưa, nên thanh toán COD luôn ở trạng thái chờ xử lý.
            </li>
            <li>Hết hạn và đã hủy mô tả lần thanh toán, không phải đơn hàng.</li>
          </ul>
        </div>

        <Breakdown
          caption="Bằng chứng webhook bị từ chối theo lý do"
          rows={metrics.rejectionsByReason}
          labels={REJECTION_REASON_LABEL}
          total={metrics.rejectionsTotal}
          emptyNote="Không có webhook nào của nhà cung cấp bị từ chối lần đầu trong kỳ này."
        />
        <p className="text-xs text-muted-foreground">
          Các lần từ chối riêng biệt lần đầu xuất hiện trong kỳ, mỗi lần chỉ đếm một lần dù nhà cung
          cấp gửi lại bao nhiêu lần. Đây là bằng chứng một webhook đã bị từ chối — không phải đối
          soát, và chưa có gì được khôi phục hay giải quyết. Các lần từ chối không gắn được với cửa
          hàng nào thuộc cấp nền tảng và không bao giờ hiện ở đây.{' '}
          <Link href="/tenant-admin/payment-operations" className="underline">
            Mở Vận hành thanh toán
          </Link>
          .
        </p>
      </Panel>

      <Panel
        id="customers"
        title="Khách hàng"
        note="Mỗi khách hàng là một địa chỉ email trong cửa hàng này. Chỉ là số đếm — không chấm điểm, phân hạng hay phân nhóm."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label="Mới trong kỳ"
            value={String(metrics.customersCreated)}
            definition="Khách hàng được lưu lần đầu trong kỳ."
          />
          <Metric
            label="Tổng khách hàng"
            value={String(snapshot.customersTotal)}
            definition="Tính đến hiện tại, không giới hạn trong kỳ."
          />
          <Metric
            label="Đã có đơn"
            value={String(snapshot.customersWithOrders)}
            definition="Có ít nhất một đơn đã lưu, tính đến hiện tại."
          />
          <Metric
            label="Có từ hai đơn trở lên"
            value={String(snapshot.customersWithRepeatOrders)}
            definition="Chỉ là số đơn đã lưu, không phải đánh giá mức độ gắn bó hay giá trị."
          />
        </div>
        <p className={adminHelpTextClassName}>
          <Link href="/tenant-admin/customers" className="underline">
            Mở Khách hàng
          </Link>
        </p>
      </Panel>

      <Panel
        id="catalog"
        title="Danh mục và tồn kho"
        note="Tính đến hiện tại. Đây là tổng hiện có nên khoảng thời gian ở trên không áp dụng."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Metric
            label="Sản phẩm đang bán"
            value={String(snapshot.activeProducts)}
            definition="Sản phẩm khách hàng đang thấy được."
          />
          <Metric
            label="Sản phẩm nháp"
            value={String(snapshot.draftProducts)}
            definition="Không hiển thị trên cửa hàng."
          />
          <Metric
            label="Biến thể đang bán"
            value={String(snapshot.activeVariants)}
            definition="Đơn vị có thể bán của mọi sản phẩm đang bán và bản nháp."
          />
          <Metric
            label="Hết hàng"
            value={String(snapshot.variantsOutOfStock)}
            definition="Biến thể không còn gì để bán (tồn kho trừ đã giữ chỗ bằng hoặc nhỏ hơn 0)."
          />
          <Metric
            label="Sắp hết hàng"
            value={String(snapshot.variantsLowStock)}
            definition={`Biến thể còn từ 1 đến ${snapshot.lowStockThreshold} có thể bán.`}
          />
          <Metric
            label="Tồn kho thực tế"
            value={String(snapshot.onHandUnits)}
            definition={`Số lượng đã kiểm đếm thực tế, trong đó ${snapshot.reservedUnits} đã giữ chỗ cho các đơn đã đặt.`}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Có thể bán là tồn kho trừ đã giữ chỗ. Hàng giữ chỗ nằm ở các đơn đã đặt nhưng chưa hoàn
          tất hoặc hủy. Đây là mức tồn kho hệ thống ghi nhận; không phải kiểm kê thực tế, và ở đây
          không dự báo hay đề xuất nhập thêm hàng.
        </p>
        <p className={adminHelpTextClassName}>
          <Link href="/tenant-admin/catalog" className="underline">
            Mở Danh mục
          </Link>
        </p>
      </Panel>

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
