import Link from 'next/link';
import {
  listFulfillmentQueue,
  FULFILLMENT_CATEGORIES,
  FULFILLMENT_PAGE_SIZE,
  CATEGORY_LABEL,
  BLOCKER_LABEL,
  BLOCKER_ACTION,
  isFulfillmentCategory,
  type FulfillmentCategory,
} from '@/lib/fulfillment-queue';
import { StatusBadge, toneForStatus, type BadgeTone } from '../StatusBadge';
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

function formatDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(value.getDate())}/${pad(value.getMonth() + 1)}/${value.getFullYear()}`;
}

/**
 * The "Cần chuẩn bị" tab inside Đơn hàng — board 10 + board 28.
 *
 * Moved here from the now-redirect-only /tenant-admin/fulfillment route
 * (see that file). Behaviour is unchanged: a read-only queue of which
 * orders need attention before they can be prepared, grouped by the same
 * blocker categories as before. The parent Orders page now owns
 * authorization, the page heading and `searchParams` resolution — this
 * component receives already-resolved values and the FULL current query
 * (via `allParams`) so Pagination can carry `tab=can-chuan-bi` forward.
 */
export async function FulfillmentSection({
  tenantId,
  category: rawCategory,
  search,
  page: rawPage,
  allParams,
}: {
  tenantId: string;
  category?: string;
  search?: string;
  page?: string;
  allParams: Record<string, string | string[] | undefined>;
}) {
  const rawPageNum = Number(rawPage ?? '1');
  const page = Number.isFinite(rawPageNum) && rawPageNum > 0 ? Math.floor(rawPageNum) : 1;
  // An unknown category falls back to "all" rather than erroring or
  // widening anything.
  const category = isFulfillmentCategory(rawCategory) ? rawCategory : undefined;

  const { rows, totalCount, summary } = await listFulfillmentQueue(tenantId, {
    category,
    search,
    page,
  });

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="queue-summary" className="flex flex-col gap-3">
        <h3 id="queue-summary" className={adminPanelTitleClassName}>
          Trên toàn bộ đơn hàng
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {FULFILLMENT_CATEGORIES.map((key) => (
            <Link
              key={key}
              href={`/tenant-admin/orders?tab=can-chuan-bi&category=${key}`}
              aria-label={`Hiện đơn ${CATEGORY_LABEL[key].toLowerCase()}`}
              className="flex flex-col gap-1 rounded-2xl bg-surface p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              <span className="text-xs font-medium text-muted-foreground">
                {CATEGORY_LABEL[key]}
              </span>
              <span className="money text-2xl font-semibold tabular-nums">{summary[key]}</span>
            </Link>
          ))}
        </div>
      </section>

      <form
        method="get"
        className={`${adminPanelClassName} sm:flex-row sm:flex-wrap sm:items-end`}
        aria-label="Lọc hàng đợi chuẩn bị"
      >
        <input type="hidden" name="tab" value="can-chuan-bi" />
        <label className={adminLabelClassName}>
          Nhóm
          <select name="category" defaultValue={category ?? ''} className={adminInputClassName}>
            <option value="">Tất cả đơn</option>
            {FULFILLMENT_CATEGORIES.map((key) => (
              <option key={key} value={key}>
                {CATEGORY_LABEL[key]}
              </option>
            ))}
          </select>
        </label>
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
            {category || search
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
                    <StatusBadge
                      status={CATEGORY_LABEL[row.category]}
                      tone={CATEGORY_TONE[row.category]}
                    />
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
                      {row.paymentMethod}
                      {row.paymentStatus ? ` — ${row.paymentStatus}` : ' — chưa ghi nhận'}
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
                    {/* Task 4 (board 28) merges packing-slip + shipping-note
                        into one document; until then both query values are
                        kept reachable, matching the original route. */}
                    <Link
                      href={`/tenant-admin/orders/${row.reference}/print?document=shipping-note`}
                      aria-label={`In phiếu giao và đóng gói (bản vận chuyển) cho đơn ${row.reference}`}
                      className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
                    >
                      In phiếu vận chuyển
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

      <section aria-labelledby="scope" className={adminSubtleClassName}>
        <h3 id="scope" className={adminPanelTitleClassName}>
          Mục này không phải
        </h3>
        <p className="text-xs text-muted-foreground">
          Đây là hàng đợi nội bộ, không phải hệ thống vận chuyển hay đối tác giao hàng. Không có mã
          vận đơn, không theo dõi được lấy hàng, vận chuyển, giao thành công, giao thất bại, trả
          hàng, hoàn tiền hay thu hộ COD. &ldquo;Đã hoàn tất&rdquo; đúng nghĩa là trạng thái đơn
          hàng, không phải &ldquo;đã gửi đi&rdquo; hay &ldquo;đã giao tới khách&rdquo;. Tồn kho đã
          được giữ chỗ ngay khi đặt hàng, nên không hiển thị như một lý do chặn ở đây.
        </p>
      </section>
    </div>
  );
}
