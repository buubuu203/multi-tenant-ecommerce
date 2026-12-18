import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { deleteReviewAction } from '../actions';
import { ConfirmActionForm } from '@/components/ConfirmActionForm';
import { AdminPageHeader } from '../AdminPageHeader';
import { EmptyState } from '../EmptyState';
import {
  adminPageClassName,
  adminPanelClassName,
} from '../styles';

export const metadata: Metadata = { title: 'Đánh giá sản phẩm' };
export const dynamic = 'force-dynamic';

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

export default async function ReviewsPage() {
  const { tenantId } = await requireTenantAdmin();
  const db = getScopedDb(tenantId);

  const reviews = await db.productReview.findMany({
    where: { tenantId },
    include: {
      product: { select: { name: true } },
      customer: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  const stats = await db.productReview.aggregate({
    where: { tenantId, status: 'approved' },
    _avg: { rating: true },
    _count: true,
  });

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        title="Đánh giá sản phẩm"
        description={
          stats._count > 0
            ? `${stats._count} đánh giá · Trung bình ${(stats._avg.rating ?? 0).toFixed(1)} sao`
            : 'Chưa có đánh giá nào'
        }
      />

      <div className={adminPanelClassName}>
        {reviews.length === 0 ? (
          <EmptyState
            title="Chưa có đánh giá"
            reason="Khách hàng có thể đánh giá sản phẩm sau khi mua hàng trên trang chi tiết sản phẩm."
          />
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {reviews.map((review) => (
              <div key={review.id} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Stars rating={review.rating} />
                    <span className="text-sm font-medium">{review.product.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        review.status === 'approved'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                          : review.status === 'rejected'
                            ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300'
                      }`}
                    >
                      {review.status === 'approved' ? 'Đã duyệt' : review.status === 'rejected' ? 'Đã từ chối' : 'Chờ duyệt'}
                    </span>
                  </div>
                  <ConfirmActionForm
                    action={deleteReviewAction}
                    submitLabel="Xóa"
                    successMessage="Đã xóa đánh giá."
                    confirmMessage="Xóa đánh giá này?"
                    variant="danger"
                  >
                    <input type="hidden" name="reviewId" value={review.id} />
                  </ConfirmActionForm>
                </div>
                {review.comment && (
                  <p className="text-sm text-foreground">{review.comment}</p>
                )}
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{review.customer.name}</span>
                  <span>·</span>
                  <span>{review.customer.email}</span>
                  <span>·</span>
                  <span>{review.createdAt.toLocaleDateString('vi-VN')}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
