import Link from 'next/link';
import {
  countPaymentsNeedingReview,
  listPaymentExceptions,
  EXCEPTION_ACTION,
  EXCEPTION_LABEL,
  type ExceptionCategory,
  EXCEPTION_CATEGORIES,
  listPaymentReconciliation,
  RECONCILIATION_CATEGORIES,
  REVIEW_REASON_ACTION,
  REVIEW_REASON_LABEL,
  type ReconciliationCategory,
} from '@/lib/payment-reconciliation';
import { StatusBadge, statusLabel, type BadgeTone } from '../StatusBadge';
import { formatVnd } from '../format';
import {
  adminPanelClassName,
  adminPanelTitleClassName,
  adminSubtleClassName,
  adminButtonSecondaryClassName,
  adminInputClassName,
  adminLabelClassName,
} from '../styles';

const CATEGORY_LABEL: Record<ReconciliationCategory, string> = {
  awaiting_payment: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  failed: 'Thất bại',
  expired: 'Hết hạn',
  cancelled: 'Đã hủy',
};

const CATEGORY_TONE: Record<ReconciliationCategory, BadgeTone> = {
  awaiting_payment: 'warning',
  paid: 'success',
  failed: 'danger',
  expired: 'neutral',
  cancelled: 'neutral',
};

function isCategory(value: string | undefined): value is ReconciliationCategory {
  return (
    typeof value === 'string' && (RECONCILIATION_CATEGORIES as readonly string[]).includes(value)
  );
}

function isExceptionCategory(value: string | undefined): value is ExceptionCategory {
  return typeof value === 'string' && (EXCEPTION_CATEGORIES as readonly string[]).includes(value);
}

/**
 * The "Giao dịch" tab inside Thanh toán — board 10 + board 29.
 *
 * Moved here from the now-redirect-only /tenant-admin/payment-operations
 * route (see that file). The parent Payments page now owns authorization,
 * the page heading and the PageGuide banner; this component receives
 * already-resolved searchParams.
 *
 * Board 29's own ordering: "Cần xem lại" first ("làm phần này trước, các
 * ô đếm bên dưới chỉ để theo dõi") — the status tiles and the rest are
 * monitoring, not a to-do list, so they no longer lead the page.
 */
export async function PaymentOperationsSection({
  tenantId,
  searchParams,
}: {
  tenantId: string;
  searchParams: {
    provider?: string;
    category?: string;
    search?: string;
    review?: string;
    exception?: string;
    page?: string;
  };
}) {
  const params = searchParams;
  const category = isCategory(params.category) ? params.category : undefined;
  const needsReview = params.review === '1';
  const page = Number(params.page ?? '1');

  const safePage = Number.isFinite(page) ? page : 1;
  const [{ rows, totalCount, summary }, reviewTotal, exceptions] = await Promise.all([
    listPaymentReconciliation(tenantId, {
      provider: params.provider || undefined,
      category,
      needsReview,
      search: params.search,
      page: safePage,
    }),
    // Counted across the WHOLE tenant dataset, not the page below.
    countPaymentsNeedingReview(tenantId),
    listPaymentExceptions(tenantId, {
      provider: params.provider || undefined,
      category: isExceptionCategory(params.exception) ? params.exception : undefined,
      search: params.search,
      page: safePage,
    }),
  ]);

  const reviewRows = rows.filter((row) => row.reviewReasons.length > 0);

  return (
    <div className="flex flex-col gap-6">
      {/* "Cần xem lại" lên đầu, kèm lý do — board 29. */}
      <section aria-labelledby="exceptions" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="exceptions" className={adminPanelTitleClassName}>
            Cần xem lại {reviewTotal > 0 ? `· ${reviewTotal}` : ''}
          </h3>
          <p className="text-xs text-muted-foreground">
            Đơn mà bản ghi thanh toán và đơn hàng không khớp nhau. Mỗi dòng là so sánh hai dữ kiện đã
            lưu — không phải suy đoán về việc đã nhận tiền.
          </p>
          <p className="text-xs text-muted-foreground">
            Đơn COD đang chờ thanh toán là bình thường, không phải lỗi: tiền mặt thu qua người giao
            hàng và hệ thống không bao giờ biết kết quả, nên chỉ xuất hiện ở đây khi đơn đã được đánh
            dấu hoàn tất mà vẫn chưa xác nhận thanh toán.
          </p>
        </div>

        {reviewRows.length === 0 ? (
          <div className={adminSubtleClassName}>
            <p className={adminPanelTitleClassName}>Không có gì cần xem lại trên trang này</p>
            <p className="text-xs text-muted-foreground">
              Không có thanh toán nào ở đây mâu thuẫn với đơn của nó.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {reviewRows.map((row) => (
              <li key={row.orderReference} className={adminPanelClassName}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-mono text-xs break-all">{row.orderReference}</span>
                    <span className="text-xs text-muted-foreground">
                      {row.provider} · mở cho {formatVnd(row.expectedAmount)}
                    </span>
                  </div>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge
                      status={CATEGORY_LABEL[row.category]}
                      tone={CATEGORY_TONE[row.category]}
                    />
                    <StatusBadge status={`Đơn: ${row.orderStatus}`} tone="neutral" />
                  </span>
                </div>

                <ul className="flex flex-col gap-2">
                  {row.reviewReasons.map((reason) => (
                    <li key={reason} className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{REVIEW_REASON_LABEL[reason]}</span>
                      <span className="text-xs text-muted-foreground">
                        {REVIEW_REASON_ACTION[reason]}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-border pt-3">
                  {/* The only safe action is to go where the existing,
                      audited controls already live. No new mutation. */}
                  <Link
                    href={`/tenant-admin/orders?search=${encodeURIComponent(row.orderReference)}`}
                    aria-label={`Mở đơn ${row.orderReference}`}
                    className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}
                  >
                    Mở đơn
                  </Link>
                  {row.canConfirmManually && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Chuyển khoản thủ công được xác nhận ngay trên đơn, nơi đã có xác nhận và lưu vết
                      thao tác.
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Theo trạng thái — chỉ để theo dõi, không phải việc cần làm. */}
      <section aria-labelledby="kpi" className="flex flex-col gap-3">
        <h3 id="kpi" className={adminPanelTitleClassName}>
          Theo trạng thái
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {RECONCILIATION_CATEGORIES.map((key) => (
            <Link
              key={key}
              href={`/tenant-admin/payments?tab=giao-dich&category=${key}`}
              className="flex flex-col gap-1 rounded-2xl bg-surface p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              <span className="text-xs font-medium text-muted-foreground">
                {CATEGORY_LABEL[key]}
              </span>
              <span className="money text-2xl font-semibold tabular-nums">
                {summary.counts[key]}
              </span>
            </Link>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1 rounded-2xl bg-surface p-5 shadow-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Thông báo bị từ chối (tất cả)
            </span>
            <span className="money text-2xl font-semibold tabular-nums">
              {exceptions.totalCount}
            </span>
            <span className="text-xs text-muted-foreground">
              Webhook mà cửa hàng đã từ chối. Không có gì được áp dụng vào đơn.
            </span>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Các thanh toán đã thanh toán được mở tổng cộng {formatVnd(summary.paidAmount)}. Đây là số
          tiền mỗi thanh toán được tạo ra để thu — hệ thống không bao giờ nhìn thấy số dư ngân hàng,
          nên đây không phải là xác nhận đã nhận được tiền.
        </p>
      </section>

      <form
        method="get"
        className={`${adminPanelClassName} sm:flex-row sm:flex-wrap sm:items-end`}
        aria-label="Lọc thanh toán"
      >
        <input type="hidden" name="tab" value="giao-dich" />
        <label className={adminLabelClassName}>
          Nhà cung cấp
          <select
            name="provider"
            defaultValue={params.provider ?? ''}
            className={adminInputClassName}
          >
            <option value="">Tất cả</option>
            <option value="cod">Thanh toán khi nhận hàng</option>
            <option value="bank_transfer_manual">Chuyển khoản (thủ công)</option>
            <option value="bank_transfer_sepay_va">Chuyển khoản (SePay)</option>
            <option value="momo">MoMo</option>
          </select>
        </label>
        <label className={adminLabelClassName}>
          Trạng thái
          <select name="category" defaultValue={category ?? ''} className={adminInputClassName}>
            <option value="">Tất cả</option>
            {RECONCILIATION_CATEGORIES.map((key) => (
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
            defaultValue={params.search ?? ''}
            placeholder="Mã đơn, mã giao dịch, số điện thoại hoặc email"
            className={`${adminInputClassName} sm:w-72`}
          />
        </label>
        <label className={adminLabelClassName}>
          Loại từ chối
          <select
            name="exception"
            defaultValue={params.exception ?? ''}
            className={adminInputClassName}
          >
            <option value="">Tất cả</option>
            {EXCEPTION_CATEGORIES.map((key) => (
              <option key={key} value={key}>
                {EXCEPTION_LABEL[key]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-xs">
          <input type="checkbox" name="review" value="1" defaultChecked={needsReview} />
          Chỉ hiện cần xem lại
        </label>
        <button type="submit" className={`${adminButtonSecondaryClassName} min-h-11 lg:min-h-9`}>
          Áp dụng lọc
        </button>
      </form>

      <section aria-labelledby="rejections" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 id="rejections" className={adminPanelTitleClassName}>
            Thông báo thanh toán bị từ chối
          </h3>
          <p className="text-xs text-muted-foreground">
            Webhook mà cửa hàng đã từ chối. Mỗi lần đều bị từ chối ngay lúc đó và không có gì được áp
            dụng vào đơn — một khoản trả thiếu không bao giờ tự đánh dấu đã thanh toán.
          </p>
        </div>

        {exceptions.rows.length === 0 ? (
          <div className={adminSubtleClassName}>
            <p className={adminPanelTitleClassName}>Không có thông báo bị từ chối</p>
            <p className="text-xs text-muted-foreground">Chưa có gì bị từ chối cho cửa hàng này.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {exceptions.rows.map((row, index) => (
              <li key={`${row.orderReference ?? 'none'}-${index}`}>
                <details className={`group ${adminPanelClassName}`}>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 marker:content-none">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <span className="text-muted-foreground transition-transform group-open:rotate-90">
                        ›
                      </span>
                      <span className="truncate font-mono text-xs">
                        {row.orderReference ?? 'Không xác định được đơn'}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {row.difference !== null && (
                        <span className="money text-sm font-medium whitespace-nowrap">
                          {row.difference > 0 ? '+' : ''}
                          {formatVnd(row.difference)}
                        </span>
                      )}
                      <StatusBadge
                        status={EXCEPTION_LABEL[row.category]}
                        tone={row.category === 'overpaid' ? 'info' : 'danger'}
                      />
                    </span>
                  </summary>
                  <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                    <p className="text-xs text-muted-foreground">
                      {EXCEPTION_ACTION[row.category]}
                    </p>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <dt className="text-muted-foreground">Nhà cung cấp</dt>
                      <dd>{row.provider}</dd>
                      <dt className="text-muted-foreground">Tổng đơn kỳ vọng</dt>
                      <dd className="tabular-nums">
                        {row.expectedAmount === null ? 'không rõ' : formatVnd(row.expectedAmount)}
                      </dd>
                      <dt className="text-muted-foreground">Số tiền báo nhận</dt>
                      <dd className="tabular-nums">
                        {row.reportedAmount === null ? 'không rõ' : formatVnd(row.reportedAmount)}
                      </dd>
                      <dt className="text-muted-foreground">Số lần nhận được</dt>
                      <dd className="tabular-nums">{row.occurrences}</dd>
                      <dt className="text-muted-foreground">Thấy lần đầu</dt>
                      <dd className="tabular-nums">
                        {row.firstSeenAt.toISOString().slice(0, 16).replace('T', ' ')}
                      </dd>
                      <dt className="text-muted-foreground">Thấy lần cuối</dt>
                      <dd className="tabular-nums">
                        {row.lastSeenAt.toISOString().slice(0, 16).replace('T', ' ')}
                      </dd>
                    </dl>
                    {row.orderReference && (
                      <Link
                        href={`/tenant-admin/orders?search=${encodeURIComponent(row.orderReference)}`}
                        aria-label={`Mở đơn ${row.orderReference}`}
                        className={`${adminButtonSecondaryClassName} w-fit min-h-11 lg:min-h-9`}
                      >
                        Mở đơn
                      </Link>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="activity" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="activity" className={adminPanelTitleClassName}>
            Hoạt động thanh toán
          </h3>
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {totalCount} tổng
          </span>
        </div>

        {rows.length === 0 ? (
          <div className={adminSubtleClassName}>
            <p className={adminPanelTitleClassName}>Không có thanh toán nào khớp bộ lọc</p>
            <p className="text-xs text-muted-foreground">Bỏ bớt bộ lọc để xem nhiều hơn.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((row) => (
              <li key={row.orderReference}>
                <details className={`group ${adminPanelClassName}`}>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 marker:content-none">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <span className="text-muted-foreground transition-transform group-open:rotate-90">
                        ›
                      </span>
                      <span className="truncate font-mono text-xs">{row.orderReference}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="money text-sm font-medium whitespace-nowrap">
                        {formatVnd(row.expectedAmount)}
                      </span>
                      <StatusBadge
                        status={CATEGORY_LABEL[row.category]}
                        tone={CATEGORY_TONE[row.category]}
                      />
                    </span>
                  </summary>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border pt-3 text-xs">
                    <dt className="text-muted-foreground">Nhà cung cấp</dt>
                    <dd>{row.provider}</dd>
                    <dt className="text-muted-foreground">Trạng thái đơn</dt>
                    <dd>{statusLabel(row.orderStatus)}</dd>
                    <dt className="text-muted-foreground">Mở lúc</dt>
                    <dd className="tabular-nums">
                      {row.createdAt.toISOString().slice(0, 16).replace('T', ' ')}
                    </dd>
                    {row.expiresAt && (
                      <>
                        <dt className="text-muted-foreground">Hết hạn</dt>
                        <dd className="tabular-nums">
                          {row.expiresAt.toISOString().slice(0, 16).replace('T', ' ')}
                        </dd>
                      </>
                    )}
                  </dl>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Said once, plainly, so nobody reads this page as a bank statement. */}
      <section aria-labelledby="limits" className={adminSubtleClassName}>
        <h3 id="limits" className={adminPanelTitleClassName}>
          Trang này không cho biết điều gì
        </h3>
        <p className="text-xs text-muted-foreground">
          Các khoản chuyển không xác định không hiện ở đây — một webhook không tìm ra đơn tương ứng
          sẽ không gắn được với tenant nào, gán nó cho cửa hàng của bạn chỉ là suy đoán, nên được giữ
          ở cấp nền tảng thay vì ở đây. Các khoản trả thiếu/trả thừa ở trên là những lần giao hàng bị
          cửa hàng từ chối — không có gì được áp dụng vào đơn. Đây không phải phần mềm kế toán, thuế
          hay ngân hàng, và không bao giờ khẳng định tiền đã về tài khoản ngân hàng của bạn.
        </p>
      </section>
    </div>
  );
}
