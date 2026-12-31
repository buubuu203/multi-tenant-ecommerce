'use client';

import { useActionState, useState } from 'react';
import { submitReviewAction } from './review-actions';

type Review = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  customerName: string;
};

function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${rating} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 20 20"
          fill={i <= rating ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth={1.5}
          style={{ color: i <= rating ? 'var(--star-color, #f59e0b)' : 'var(--ink-3, #999)' }}
        >
          <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.95 5.49L10 14.27 5.05 16.7 6 11.21l-4-3.9 5.53-.8z" />
        </svg>
      ))}
    </span>
  );
}

function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <span className="inline-flex gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(i)}
          className="cursor-pointer p-0.5 transition-transform hover:scale-110"
          aria-label={`${i} sao`}
        >
          <svg
            width={28}
            height={28}
            viewBox="0 0 20 20"
            fill={i <= value ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={1.5}
            style={{ color: i <= value ? '#f59e0b' : 'var(--ink-3, #999)' }}
          >
            <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.95 5.49L10 14.27 5.05 16.7 6 11.21l-4-3.9 5.53-.8z" />
          </svg>
        </button>
      ))}
    </span>
  );
}

function RatingBars({
  distribution,
  total,
}: {
  distribution: { rating: number; count: number }[];
  total: number;
}) {
  if (total === 0) return null;
  return (
    <div className="flex flex-col gap-1.5" style={{ maxWidth: 280 }}>
      {distribution.map(({ rating, count }) => {
        const pct = Math.round((count / total) * 100);
        return (
          <div key={rating} className="flex items-center gap-2 text-xs">
            <span className="w-6 text-right font-medium" style={{ color: 'var(--ink-1)' }}>
              {rating}★
            </span>
            <div
              className="relative h-2 flex-1 overflow-hidden rounded-full"
              style={{ background: 'var(--ink-3, #e5e5e5)', opacity: 0.3 }}
            >
              <div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  width: `${pct}%`,
                  background: 'var(--star-color, #f59e0b)',
                  opacity: 1,
                }}
              />
            </div>
            <span className="w-8 tabular-nums" style={{ color: 'var(--ink-2)' }}>
              {count}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ReviewSection({
  productId,
  reviews,
  averageRating,
  totalReviews,
  ratingDistribution,
}: {
  productId: string;
  reviews: Review[];
  averageRating: number;
  totalReviews: number;
  ratingDistribution: { rating: number; count: number }[];
}) {
  const [state, formAction, pending] = useActionState(submitReviewAction, null);
  const [rating, setRating] = useState(0);

  return (
    <section
      id="reviews"
      className="flex flex-col gap-6 border-t pt-8"
      style={{ borderColor: 'var(--divider)' }}
    >
      <div className="flex flex-col gap-1">
        <span className="eyebrow">Đánh giá sản phẩm</span>
        <div className="flex items-center gap-3">
          <h2 className="title-card" style={{ fontSize: '26px', margin: 0 }}>
            {totalReviews > 0
              ? `${averageRating.toFixed(1)} / 5`
              : 'Chưa có đánh giá'}
          </h2>
          {totalReviews > 0 && (
            <>
              <Stars rating={Math.round(averageRating)} />
              <span style={{ color: 'var(--ink-2)' }} className="text-sm">
                ({totalReviews} đánh giá)
              </span>
            </>
          )}
        </div>
        <RatingBars distribution={ratingDistribution} total={totalReviews} />
      </div>

      {/* Review list */}
      {reviews.length > 0 && (
        <div className="flex flex-col gap-4">
          {reviews.map((review) => (
            <div
              key={review.id}
              className="glass rounded-xl p-4"
              style={{ borderRadius: 'var(--radius-card)' }}
            >
              <div className="flex items-center gap-2">
                <Stars rating={review.rating} size={14} />
                <span className="text-sm font-medium">{review.customerName}</span>
                <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
                  {new Date(review.createdAt).toLocaleDateString('vi-VN')}
                </span>
              </div>
              {review.comment && (
                <p className="mt-2 text-sm" style={{ color: 'var(--ink-1)' }}>
                  {review.comment}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Review form */}
      <div
        className="glass rounded-xl p-5"
        style={{ borderRadius: 'var(--radius-card)' }}
      >
        <h3 className="mb-1 text-sm font-medium">Viết đánh giá</h3>
        <p className="mb-4 text-xs" style={{ color: 'var(--ink-2)' }}>
          Chỉ khách đã mua sản phẩm mới có thể đánh giá. Hệ thống sẽ kiểm tra email đặt hàng của bạn.
        </p>
        <form action={formAction} className="flex flex-col gap-4">
          <input type="hidden" name="productId" value={productId} />
          <input type="hidden" name="rating" value={rating} />

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              Đánh giá
            </label>
            <StarInput value={rating} onChange={setRating} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="review-email" className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              Email (dùng khi đặt hàng)
            </label>
            <input
              id="review-email"
              name="email"
              type="email"
              placeholder="email@example.com"
              required
              className="field-glass"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="review-comment" className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
              Nhận xét (tùy chọn)
            </label>
            <textarea
              id="review-comment"
              name="comment"
              rows={3}
              maxLength={500}
              placeholder="Chia sẻ trải nghiệm của bạn..."
              className="field-glass"
              style={{ resize: 'vertical' }}
            />
          </div>

          <button
            type="submit"
            disabled={pending || rating === 0}
            className="btn-primary cta"
            style={{ alignSelf: 'flex-start' }}
          >
            {pending ? 'Đang gửi...' : 'Gửi đánh giá'}
          </button>

          {state && !state.success && (
            <p className="text-sm" style={{ color: 'var(--error, #ef4444)' }}>
              {state.error}
            </p>
          )}
          {state?.success && (
            <p className="text-sm" style={{ color: 'var(--success, #22c55e)' }}>
              Cảm ơn bạn đã đánh giá!
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
