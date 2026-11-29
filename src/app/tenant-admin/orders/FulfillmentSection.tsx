import Link from 'next/link';
import {
  CATEGORY_LABEL,
  BLOCKER_LABEL,
  FULFILLMENT_PAGE_SIZE,
  type FulfillmentCategory,
  type FulfillmentRow,
} from '@/lib/fulfillment-queue';
import { StatusBadge, type BadgeTone } from '../StatusBadge';
import { StatusChip } from '../StatusChip';
import { formatVnd } from '../format';
import { Pagination } from '../Pagination';
import { AdminTabs } from '../AdminTabs';
import {
  adminSubtleClassName,
  adminInputClassName,
  adminButtonPrimaryClassName,
  adminButtonSecondaryClassName,
  adminPanelTitleClassName,
} from '../styles';

const CATEGORY_TONE: Record<FulfillmentCategory, BadgeTone> = {
  ready_to_fulfill: 'success',
  needs_payment: 'warning',
  needs_review: 'danger',
  fulfilled: 'info',
  cancelled: 'neutral',
};

// Board 27, section 3: "Trạng thái có định nghĩa" — these two are the
// states a merchant is most likely to misread as a problem, so they
// carry a real explanation rather than only a label.
const NEEDS_REVIEW_DEFINITION =
  'Đơn có một chi tiết không khớp bình thường — ví dụ thanh toán thất bại/hết hạn/đã hủy nhưng đơn vẫn đang mở, hoặc chưa ghi nhận phương thức giao hàng. Mở đơn ra để xem lý do cụ thể và quyết định hướng xử lý.';
const COD_PENDING_DEFINITION =
  'COD luôn ở trạng thái chờ đến khi bạn tự xác nhận đã nhận tiền từ đơn vị giao hàng. Hệ thống không biết việc thu tiền mặt — đây là bình thường, không phải lỗi.';

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cod: 'COD',
  momo: 'MoMo',
  bank_transfer: 'Chuyển khoản',
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Đang chờ',
  succeeded: 'Đã thanh toán',
  failed: 'Thất bại',
  expired: 'Hết hạn',
  cancelled: 'Đã hủy',
};

function formatDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(value.getDate())}/${pad(value.getMonth() + 1)}/${value.getFullYear()}`;
}

/**
 * The status-tab body inside Đơn hàng — board 10 + board 28.
 *
 * Moved here from the now-redirect-only /tenant-admin/fulfillment route.
 * This is now a PURE presentational component: the parent Orders page
 * fetches listFulfillmentQueue() once (it needs `summary` for every tab's
 * count regardless of which one is selected) and passes the slice this
 * tab needs — no second query for the same data.
 */
export function FulfillmentSection({
  category,
  search,
  page,
  rows,
  totalCount,
  allParams,
  tabs,
}: {
  /** The active tab's category — undefined only for "Tất cả", which does
   * not use this component at all (see orders/page.tsx). */
  category: FulfillmentCategory;
  search?: string;
  page: number;
  rows: FulfillmentRow[];
  totalCount: number;
  allParams: Record<string, string | string[] | undefined>;
  tabs: React.ComponentProps<typeof AdminTabs>['tabs'];
}) {
  return (
    <div className="flex flex-col gap-6">
      <section className="admin-glass flex flex-col gap-4 p-5" aria-label="Lọc đơn hàng">
        <form
          method="get"
          className="flex flex-wrap items-end gap-3"
          aria-label="Tìm trong hàng đợi chuẩn bị"
        >
          <input type="hidden" name="tab" value={category} />
          <label className="flex min-w-0 basis-full flex-col gap-1 text-xs sm:flex-1">
            Tìm kiếm
            <input
              name="search"
              defaultValue={search ?? ''}
              placeholder="Mã đơn, tên khách hoặc số điện thoại"
              className={`w-full ${adminInputClassName}`}
            />
          </label>
          <button type="submit" className={adminButtonPrimaryClassName}>
            Lọc
          </button>
        </form>
        <AdminTabs tabs={tabs} ariaLabel="Trạng thái đơn hàng" />
      </section>

      {rows.length === 0 ? (
        <div className={adminSubtleClassName}>
          <p className={adminPanelTitleClassName}>Không có gì trong mục này</p>
          <p className="text-xs text-muted-foreground">
            {search
              ? 'Không có đơn nào trên trang này khớp. Bỏ bớt bộ lọc để xem nhiều hơn.'
              : 'Đơn hàng xuất hiện ở đây ngay khi khách đặt hàng.'}
          </p>
        </div>
      ) : (
        <section className="admin-glass p-5" aria-label="Danh sách đơn hàng">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <caption className="sr-only">Danh sách đơn hàng</caption>
              <thead>
                <tr className="border-b border-border text-left text-xs tracking-wide text-muted-foreground uppercase">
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
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Giao hàng
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.reference} className="transition-colors hover:bg-surface-muted/60">
                    <td className="py-3 pr-3 align-middle">
                      <Link
                        href={`/tenant-admin/orders/${row.reference}`}
                        aria-label={`Mở đơn ${row.reference}`}
                        className="font-mono text-xs font-semibold underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                      >
                        {row.reference.slice(0, 8).toUpperCase()}
                      </Link>
                    </td>
                    <td className="max-w-[14rem] py-3 pr-3 align-middle">
                      <span className="block truncate font-medium">{row.customerName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {row.destination || row.customerPhone}
                      </span>
                      {row.blockers.length > 0 && (
                        <span className="mt-1 block text-xs text-amber-700 dark:text-amber-500">
                          {row.blockers.map((blocker) => BLOCKER_LABEL[blocker]).join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 align-middle text-xs whitespace-nowrap text-muted-foreground">
                      {formatDate(row.placedAt)}
                    </td>
                    <td className="money py-3 pr-3 text-right align-middle font-semibold whitespace-nowrap">
                      {formatVnd(row.total)}
                    </td>
                    <td className="py-3 pr-3 align-middle">
                      {row.paymentMethod === 'cod' && row.paymentStatus === 'pending' ? (
                        <StatusChip
                          label="COD · chờ thanh toán"
                          definition={COD_PENDING_DEFINITION}
                          tone="neutral"
                        />
                      ) : (
                        <span className="text-xs">
                          {PAYMENT_METHOD_LABEL[row.paymentMethod] ?? row.paymentMethod}
                          {row.paymentStatus
                            ? ` — ${PAYMENT_STATUS_LABEL[row.paymentStatus] ?? row.paymentStatus}`
                            : ' — chưa ghi nhận'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 align-middle">
                      {row.category === 'needs_review' ? (
                        <StatusChip
                          label={CATEGORY_LABEL[row.category]}
                          definition={NEEDS_REVIEW_DEFINITION}
                          tone={CATEGORY_TONE[row.category]}
                        />
                      ) : (
                        <StatusBadge
                          status={CATEGORY_LABEL[row.category]}
                          tone={CATEGORY_TONE[row.category]}
                        />
                      )}
                    </td>
                    <td className="py-3 text-right align-middle">
                      <Link
                        href={`/tenant-admin/orders/${row.reference}/print?document=packing-slip`}
                        aria-label={`In phiếu giao và đóng gói cho đơn ${row.reference}`}
                        className={`${adminButtonSecondaryClassName} px-3 py-1 text-xs whitespace-nowrap`}
                      >
                        In phiếu
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Pagination
        basePath="/tenant-admin/orders"
        searchParams={allParams}
        page={page}
        pageSize={FULFILLMENT_PAGE_SIZE}
        totalCount={totalCount}
      />

      <details className="admin-glass px-5 py-3">
        <summary className="cursor-pointer text-sm font-medium">
          Giới hạn dữ liệu của trang này
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Đây là hàng đợi nội bộ, không phải hệ thống vận chuyển hay đối tác giao hàng. Không có mã
          vận đơn, không theo dõi được lấy hàng, vận chuyển, giao thành công, giao thất bại, trả
          hàng, hoàn tiền hay thu hộ COD. &ldquo;Đã hoàn tất&rdquo; đúng nghĩa là trạng thái đơn
          hàng, không phải &ldquo;đã gửi đi&rdquo; hay &ldquo;đã giao tới khách&rdquo;. Tồn kho đã
          được giữ chỗ ngay khi đặt hàng, nên không hiển thị như một lý do chặn ở đây.
        </p>
      </details>
    </div>
  );
}
