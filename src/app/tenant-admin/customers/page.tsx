import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import {
  listCustomers,
  CUSTOMER_PAGE_SIZE,
  CUSTOMER_SORTS,
  CUSTOMER_SORT_LABEL,
  getCustomerSignupStats,
  DEFAULT_CUSTOMER_SORT,
  isCustomerSort,
} from '@/lib/customer-queries';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusBadge, statusLabel, toneForStatus } from '../StatusBadge';
import { formatVnd } from '../format';
import { ExportCsvButton } from '../ExportCsvButton';
import { Pagination } from '../Pagination';
import {
  adminPageClassName,
  adminPanelTitleClassName,
  adminSubtleClassName,
  adminInputClassName,
  adminLabelClassName,
  adminButtonSecondaryClassName,
  adminEyebrowClassName,
} from '../styles';

// Renders names, phone numbers and email addresses: never cached.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Khách hàng' };
export const revalidate = 0;

function formatDate(value: Date | null): string {
  if (!value) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(value.getDate())}/${pad(value.getMonth() + 1)}/${value.getFullYear()}`;
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; page?: string; sort?: string }>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const params = await searchParams;
  const rawPage = Number(params.page ?? '1');
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;

  // An unknown or malformed sort falls back to the default rather than
  // erroring or widening the query — it never reaches SQL.
  const sort = isCustomerSort(params.sort) ? params.sort : DEFAULT_CUSTOMER_SORT;

  const [{ rows, totalCount }, stats] = await Promise.all([
    listCustomers(tenantId, { search: params.search, page, sort }),
    getCustomerSignupStats(tenantId),
  ]);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Kinh doanh · Khách hàng"
        title="Khách hàng"
        description="Tất cả khách đã từng đặt hàng ở cửa hàng này, dựng từ lịch sử đơn hàng. Chỉ đọc."
        helpSectionId="khach-hang"
        actions={
          <ExportCsvButton
            dataset="customers"
            label="khách hàng"
            confirmMessage="Xuất CSV khách hàng? File chứa tên, số điện thoại và email của khách và không còn được bảo vệ bởi đăng nhập cửa hàng sau khi tải về."
          />
        }
        meta={<span className={adminEyebrowClassName}>{totalCount} khách hàng</span>}
      />

      <form
        method="get"
        className="admin-glass flex flex-col gap-3 p-5 sm:flex-row sm:flex-wrap sm:items-end"
        aria-label="Tìm khách hàng"
      >
        <label className={adminLabelClassName}>
          Tìm kiếm
          <input
            name="search"
            defaultValue={params.search ?? ''}
            placeholder="Tên, số điện thoại hoặc email"
            className={`${adminInputClassName} sm:w-80`}
          />
        </label>
        <label className={adminLabelClassName}>
          Sắp xếp theo
          <select name="sort" defaultValue={sort} className={adminInputClassName}>
            {CUSTOMER_SORTS.map((option) => (
              <option key={option} value={option}>
                {CUSTOMER_SORT_LABEL[option]}
              </option>
            ))}
          </select>
        </label>
        {/* Submitting the form drops `page`, so changing the sort or the
            search always lands on the first page — the same behaviour the
            other admin filter forms have. */}
        <button type="submit" className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}>
          Tìm khách hàng
        </button>
        {params.search && (
          <Link
            href="/tenant-admin/customers"
            className="pb-2 text-xs font-medium text-muted-foreground underline transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            Xóa tìm kiếm
          </Link>
        )}
      </form>

      {/* Counts first, list second. A merchant arriving here usually
          wants to know how many customers they have and whether that is
          growing, which the paged list cannot answer. */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Tổng số khách', value: stats.total, hint: 'tính tới hiện tại' },
          { label: 'Mới trong 7 ngày', value: stats.last7Days, hint: 'theo ngày giờ Việt Nam' },
          { label: 'Mới trong 30 ngày', value: stats.last30Days, hint: 'theo ngày giờ Việt Nam' },
          { label: 'Đã từng đặt hàng', value: stats.withOrders, hint: 'ít nhất một đơn' },
        ].map((stat) => (
          <div key={stat.label} className="admin-glass flex flex-col gap-1 p-4">
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{stat.value}</dd>
            <dd className="text-xs text-muted-foreground">{stat.hint}</dd>
          </div>
        ))}
      </dl>

      <details className="admin-glass px-5 py-3 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">
          Cách đọc danh sách này
        </summary>
        <div className="mt-3 flex flex-col gap-2">
          <p>
            <strong className="font-semibold text-foreground">
              Một khách hàng là một địa chỉ email.
            </strong>{' '}
            Đó là thứ xác định họ trong cửa hàng này, nên cùng một người dùng email thứ hai sẽ tính
            là khách hàng thứ hai, và hai khách hàng có thể trùng số điện thoại. Không có gì bị gộp
            lại.
          </p>

          <p>
            Tìm theo số điện thoại khớp cả dạng <code>0912…</code> và <code>+84912…</code>. Giá trị
            đơn hàng là tiền hàng cộng phí vận chuyển, trừ giảm giá, của các đơn chưa bị huỷ — không
            phải doanh thu đã quyết toán. Sắp xếp theo đơn gần nhất sẽ đặt khách chưa từng đặt hàng
            xuống cuối danh sách, thay vì giả định họ đã đặt hàng từ lâu.
          </p>

          <p>
            Xuất CSV: mỗi dòng là một khách hàng (tên, điện thoại, email, số đơn, giá trị đơn, ngày
            đặt đầu tiên và gần nhất, trạng thái mới nhất).
          </p>
          <p role="note" className="text-amber-700 dark:text-amber-500">
            <strong className="font-semibold">Tệp này chứa dữ liệu cá nhân.</strong> Tên, số điện
            thoại và địa chỉ email không còn được bảo vệ bởi quyền truy cập của ứng dụng ngay khi
            tải xuống. Hãy lưu trữ ở nơi bạn an tâm lưu một danh sách khách hàng.
          </p>
        </div>
      </details>

      {rows.length === 0 ? (
        <div className={adminSubtleClassName}>
          <p className={adminPanelTitleClassName}>
            {params.search ? 'Không có khách hàng khớp với tìm kiếm này' : 'Chưa có khách hàng nào'}
          </p>
          <p className="text-xs text-muted-foreground">
            {params.search
              ? 'Thử số điện thoại, địa chỉ email, hoặc một phần tên.'
              : 'Khách hàng sẽ xuất hiện ở đây ngay khi họ đặt đơn đầu tiên.'}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((customer) => (
            <li key={customer.id}>
              <details className="group admin-glass flex flex-col gap-3 p-4">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 marker:content-none">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <span className="text-muted-foreground transition-transform group-open:rotate-90">
                      ›
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{customer.name}</span>
                      {/* The email is the identity, so it belongs in the
                          summary. It used to be hidden inside the
                          disclosure while the phone — which is NOT
                          unique and can be shared by two customers — was
                          the only contact on show. */}
                      <span className="truncate text-xs text-muted-foreground">
                        {customer.email}
                      </span>
                      <span className="text-xs text-muted-foreground">{customer.phone}</span>
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {customer.orderCount} đơn
                    </span>
                    <span className="money text-sm font-medium whitespace-nowrap">
                      {formatVnd(customer.orderValue)}
                    </span>
                    {/* Flagged in the summary rather than only inside the
                        disclosure: a merchant scanning for a duplicate
                        should not have to open every row to find one. */}
                    {customer.possibleDuplicatePhone && (
                      <StatusBadge status="Trùng SĐT" tone="warning" />
                    )}
                    {customer.latestOrderStatus && (
                      <StatusBadge
                        status={customer.latestOrderStatus}
                        tone={toneForStatus(customer.latestOrderStatus)}
                      />
                    )}
                  </span>
                </summary>

                <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="break-all">{customer.email}</dd>
                    <dt className="text-muted-foreground">Đơn đầu tiên</dt>
                    <dd className="tabular-nums">{formatDate(customer.firstOrderAt)}</dd>
                    <dt className="text-muted-foreground">Đơn gần nhất</dt>
                    <dd className="tabular-nums">{formatDate(customer.lastOrderAt)}</dd>
                    <dt className="text-muted-foreground">Đơn đã huỷ</dt>
                    <dd className="tabular-nums">{customer.cancelledCount}</dd>
                    <dt className="text-muted-foreground">Thanh toán gần nhất</dt>
                    <dd>{customer.latestPaymentStatus ? statusLabel(customer.latestPaymentStatus) : 'chưa ghi nhận'}</dd>
                  </dl>

                  {customer.possibleDuplicatePhone && (
                    <p className="text-xs text-amber-700 dark:text-amber-500">
                      Một khách hàng khác trong cửa hàng này có cùng số điện thoại. Hai khách vẫn
                      được giữ riêng vì mỗi người có địa chỉ email riêng — cửa hàng này không gộp hồ
                      sơ khách hàng.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/tenant-admin/customers/${customer.id}`}
                      aria-label={`Lịch sử đơn hàng của ${customer.name}`}
                      className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
                    >
                      Lịch sử đơn hàng
                    </Link>
                    <Link
                      href={`/tenant-admin/orders?search=${encodeURIComponent(customer.phone)}`}
                      aria-label={`Xem đơn hàng của ${customer.name}`}
                      className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
                    >
                      Xem trong Đơn hàng
                    </Link>
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        basePath="/tenant-admin/customers"
        searchParams={params}
        page={page}
        pageSize={CUSTOMER_PAGE_SIZE}
        totalCount={totalCount}
      />
    </div>
  );
}
