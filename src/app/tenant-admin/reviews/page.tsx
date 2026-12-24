import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { deleteReviewAction, updateReviewStatusAction } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { ConfirmActionForm } from '@/components/ConfirmActionForm';
import { AdminPageHeader } from '../AdminPageHeader';
import { EmptyState } from '../EmptyState';
import { StatusBadge } from '../StatusBadge';
import { Pagination } from '../Pagination';
import {
  adminPageClassName,
  adminPanelClassName,
  adminChipClassName,
  adminChipActiveClassName,
} from '../styles';

export const metadata: Metadata = { title: 'Đánh giá sản phẩm' };
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

const REVIEW_STATUSES = ['approved', 'rejected', 'pending'] as const;
const STATUS_LABEL: Record<string, string> = {
  approved: 'Đã duyệt',
  rejected: 'Đã từ chối',
  pending: 'Chờ duyệt',
};

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= rating ? 'text-amber-500' : 'text-muted-foreground/30'}>
          ★
        </span>
      ))}
    </span>
  );
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const db = getScopedDb(tenantId);
  const params = await searchParams;

  const status = typeof params.status === 'string' ? params.status : '';
  const page = Number(params.page) > 0 ? Math.floor(Number(params.page)) : 1;

  const reviewWhere = {
    tenantId,
    ...(status && REVIEW_STATUSES.includes(status as (typeof REVIEW_STATUSES)[number])
      ? { status: status as (typeof REVIEW_STATUSES)[number] }
      : {}),
  };

  const [reviews, totalCount, stats, countByStatus] = await Promise.all([
    db.productReview.findMany({
      where: reviewWhere,
      include: {
        product: { select: { name: true } },
        customer: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.productReview.count({ where: reviewWhere }),
    db.productReview.aggregate({
      where: { tenantId, status: 'approved' },
      _avg: { rating: true },
      _count: true,
    }),
    Promise.all(
      REVIEW_STATUSES.map(async (s) => ({
        status: s,
        count: await db.productReview.count({ where: { tenantId, status: s } }),
      })),
    ),
  ]);

  const totalAll = countByStatus.reduce((sum, row) => sum + row.count, 0);

  function buildHref(overrides: Record<string, string | undefined>): string {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key === 'page' || value === undefined) continue;
      if (Array.isArray(value)) value.forEach((v) => next.append(key, v));
      else next.set(key, value);
    }
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    return `/tenant-admin/reviews${qs ? `?${qs}` : ''}`;
  }

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Kinh doanh · Đánh giá"
        title="Đánh giá sản phẩm"
        helpSectionId="danh-gia"
        description={
          stats._count > 0
            ? `${stats._count} đánh giá đã duyệt · Trung bình ${(stats._avg.rating ?? 0).toFixed(1)} sao`
            : 'Chưa có đánh giá nào'
        }
      />

      <div className={adminPanelClassName}>
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Lọc theo trạng thái"
        >
          <Link
            href={buildHref({ status: undefined })}
            className={!status ? adminChipActiveClassName : adminChipClassName}
          >
            Tất cả · {totalAll}
          </Link>
          {countByStatus.map((row) => (
            <Link
              key={row.status}
              href={buildHref({ status: row.status })}
              className={status === row.status ? adminChipActiveClassName : adminChipClassName}
            >
              {STATUS_LABEL[row.status]} · {row.count}
            </Link>
          ))}
        </div>

        {reviews.length === 0 ? (
          <EmptyState
            title={status ? 'Không có đánh giá nào khớp' : 'Chưa có đánh giá'}
            reason={
              status
                ? 'Thử đổi bộ lọc trạng thái.'
                : 'Khách hàng có thể đánh giá sản phẩm sau khi mua hàng trên trang chi tiết sản phẩm.'
            }
            action={status ? { label: 'Xem tất cả', href: '/tenant-admin/reviews' } : undefined}
          />
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {reviews.map((review) => (
              <div key={review.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars rating={review.rating} />
                    <span className="text-sm font-medium">{review.product.name}</span>
                    <StatusBadge
                      status={STATUS_LABEL[review.status] ?? review.status}
                      tone={review.status === 'approved' ? 'success' : review.status === 'rejected' ? 'danger' : 'warning'}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {review.status !== 'approved' && (
                      <ActionForm
                        action={updateReviewStatusAction}
                        submitLabel="Duyệt"
                        submitAriaLabel={`Duyệt đánh giá của ${review.customer.name}`}
                        successMessage="Đã duyệt đánh giá."
                        className="inline-flex"
                      >
                        <input type="hidden" name="reviewId" value={review.id} />
                        <input type="hidden" name="status" value="approved" />
                      </ActionForm>
                    )}
                    {review.status !== 'rejected' && (
                      <ActionForm
                        action={updateReviewStatusAction}
                        submitLabel="Từ chối"
                        submitAriaLabel={`Từ chối đánh giá của ${review.customer.name}`}
                        successMessage="Đã từ chối đánh giá."
                        className="inline-flex"
                      >
                        <input type="hidden" name="reviewId" value={review.id} />
                        <input type="hidden" name="status" value="rejected" />
                      </ActionForm>
                    )}
                    <ConfirmActionForm
                      action={deleteReviewAction}
                      submitLabel="Xóa"
                      submitAriaLabel={`Xóa đánh giá của ${review.customer.name}`}
                      successMessage="Đã xóa đánh giá."
                      confirmMessage="Xóa đánh giá này? Không thể hoàn tác."
                      variant="danger"
                    >
                      <input type="hidden" name="reviewId" value={review.id} />
                    </ConfirmActionForm>
                  </div>
                </div>
                {review.comment && (
                  <p className="text-sm text-foreground">{review.comment}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{review.customer.name}</span>
                  <span>·</span>
                  <span>{review.customer.email}</span>
                  <span>·</span>
                  <time dateTime={review.createdAt.toISOString()}>
                    {review.createdAt.toLocaleDateString('vi-VN')}
                  </time>
                </div>
              </div>
            ))}
          </div>
        )}

        <Pagination
          basePath="/tenant-admin/reviews"
          searchParams={params}
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={totalCount}
        />
      </div>
    </div>
  );
}
