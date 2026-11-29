import Link from 'next/link';
import {
  CATEGORY_LABEL,
  BLOCKER_LABEL,
  BLOCKER_ACTION,
  FULFILLMENT_PAGE_SIZE,
  type FulfillmentCategory,
  type FulfillmentRow,
} from '@/lib/fulfillment-queue';
import { StatusBadge, toneForStatus, type BadgeTone } from '../StatusBadge';
import { StatusChip } from '../StatusChip';
import { formatVnd } from '../format';
import { Pagination } from '../Pagination';
import {
  adminPanelClassName,
  adminSubtleClassName,
  adminInputClassName,
  adminLabelClassName,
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
}: {
  /** The active tab's category — undefined only for "Tất cả", which does
   * not use this component at all (see orders/page.tsx). */
  category: FulfillmentCategory;
  search?: string;
  page: number;
  rows: FulfillmentRow[];
  totalCount: number;
  allParams: Record<string, string | string[] | undefined>;
}) {
  return (
    <div className="flex flex-col gap-6">
      <form
        method="get"
        className={`${adminPanelClassName} sm:flex-row sm:flex-wrap sm:items-end`}
        aria-label="Tìm trong hàng đợi chuẩn bị"
      >
        <input type="hidden" name="tab" value={category} />
        <label className={adminLabelClassName}>
          Tìm kiếm
          <input
            name="search"
            defaultValue={search ?? ''}
            placeholder="Mã đơn, tên khách hoặc số điện thoại"
            className={`${adminInputClassName} sm:w-72`}
          />
        </label>
        <button type="submit" className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}>
          Áp dụng lọc
        </button>
      </form>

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
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.reference}>
              <details className={`group ${adminPanelClassName}`}>
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 marker:content-none">
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <span className="text-muted-foreground transition-transform group-open:rotate-90">
                      ›
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-xs">{row.reference}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(row.placedAt)} · {row.customerName}
                      </span>
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="money text-sm font-medium whitespace-nowrap">
                      {formatVnd(row.total)}
                    </span>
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
                  </span>
                </summary>

                <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
                  {row.blockers.length > 0 && (
                    <ul className="flex flex-col gap-2">
                      {row.blockers.map((blocker) => (
                        <li key={blocker} className="flex flex-col gap-0.5">
                          <span className="text-sm font-medium">{BLOCKER_LABEL[blocker]}</span>
                          <span className="text-xs text-muted-foreground">
                            {BLOCKER_ACTION[blocker]}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <dt className="text-muted-foreground">Trạng thái đơn</dt>
                    <dd>
                      <StatusBadge status={row.orderStatus} tone={toneForStatus(row.orderStatus)} />
                    </dd>
                    <dt className="text-muted-foreground">Thanh toán</dt>
                    <dd>
                      {row.paymentMethod === 'cod' && row.paymentStatus === 'pending' ? (
                        <StatusChip
                          label="COD · chờ thanh toán"
                          definition={COD_PENDING_DEFINITION}
                          tone="neutral"
                        />
                      ) : (
                        <>
                          {PAYMENT_METHOD_LABEL[row.paymentMethod] ?? row.paymentMethod}
                          {row.paymentStatus
                            ? ` — ${PAYMENT_STATUS_LABEL[row.paymentStatus] ?? row.paymentStatus}`
                            : ' — chưa ghi nhận'}
                        </>
                      )}
                    </dd>
                    <dt className="text-muted-foreground">Phương thức giao</dt>
                    <dd>{row.shippingMethodName ?? 'chưa ghi nhận'}</dd>
                    <dt className="text-muted-foreground">Nơi nhận</dt>
                    <dd className="break-words">{row.destination || '—'}</dd>
                    <dt className="text-muted-foreground">Điện thoại</dt>
                    <dd className="break-words">{row.customerPhone}</dd>
                  </dl>

                  <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                    <Link
                      href={`/tenant-admin/orders/${row.reference}`}
                      aria-label={`Mở đơn ${row.reference}`}
                      className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
                    >
                      Mở đơn
                    </Link>
                    <Link
                      href={`/tenant-admin/orders/${row.reference}/print?document=packing-slip`}
                      aria-label={`In phiếu giao và đóng gói cho đơn ${row.reference}`}
                      className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
                    >
                      In phiếu giao và đóng gói
                    </Link>
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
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
