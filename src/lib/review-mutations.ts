'use server';

import { getScopedDb } from './db/tenant-db';
import type { ActionResult } from './action-result';

export async function createProductReview(
  tenantId: string,
  productId: string,
  customerId: string,
  rating: number,
  comment: string | null,
): Promise<ActionResult> {
  if (rating < 1 || rating > 5 || !Number.isInteger(rating)) {
    return { success: false, error: 'Đánh giá phải từ 1 đến 5 sao.' };
  }

  const db = getScopedDb(tenantId);

  const product = await db.product.findUnique({
    where: { id: productId, tenantId, status: 'active' },
  });
  if (!product) return { success: false, error: 'Sản phẩm không tồn tại.' };

  const customer = await db.customer.findUnique({
    where: { id_tenantId: { id: customerId, tenantId } },
  });
  if (!customer) return { success: false, error: 'Khách hàng không tồn tại.' };

  // Check if customer has purchased this product
  const hasPurchased = await db.order.findFirst({
    where: {
      tenantId,
      customerId,
      items: { some: { productVariant: { productId } } },
    },
  });
  if (!hasPurchased) {
    return { success: false, error: 'Bạn cần mua sản phẩm trước khi đánh giá.' };
  }

  // One review per product per customer
  const existing = await db.productReview.findUnique({
    where: { productId_customerId: { productId, customerId } },
  });
  if (existing) {
    return { success: false, error: 'Bạn đã đánh giá sản phẩm này rồi.' };
  }

  const trimmed = comment?.trim() || null;

  await db.productReview.create({
    data: {
      tenantId,
      productId,
      customerId,
      rating,
      comment: trimmed,
      status: 'approved', // MVP: auto-approve
    },
  });

  return { success: true, data: undefined };
}

export async function getProductReviews(
  tenantId: string,
  productId: string,
) {
  const db = getScopedDb(tenantId);
  return db.productReview.findMany({
    where: { tenantId, productId, status: 'approved' },
    include: { customer: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getProductRatingSummary(
  tenantId: string,
  productId: string,
): Promise<{ averageRating: number; totalReviews: number }> {
  const db = getScopedDb(tenantId);
  const result = await db.productReview.aggregate({
    where: { tenantId, productId, status: 'approved' },
    _avg: { rating: true },
    _count: true,
  });
  return {
    averageRating: result._avg.rating ?? 0,
    totalReviews: result._count,
  };
}

export async function getProductRatingDistribution(
  tenantId: string,
  productId: string,
): Promise<{ rating: number; count: number }[]> {
  const db = getScopedDb(tenantId);
  const reviews = await db.productReview.groupBy({
    by: ['rating'],
    where: { tenantId, productId, status: 'approved' },
    _count: true,
  });
  const dist = [5, 4, 3, 2, 1].map((r) => ({
    rating: r,
    count: reviews.find((row) => row.rating === r)?._count ?? 0,
  }));
  return dist;
}

export async function getProductSoldCount(
  tenantId: string,
  productId: string,
): Promise<number> {
  const db = getScopedDb(tenantId);
  const result = await db.orderItem.aggregate({
    where: {
      tenantId,
      productVariant: { productId },
    },
    _sum: { quantity: true },
  });
  return result._sum.quantity ?? 0;
}

export async function updateReviewStatus(
  tenantId: string,
  reviewId: string,
  status: 'approved' | 'rejected',
): Promise<ActionResult> {
  const db = getScopedDb(tenantId);
  const review = await db.productReview.findUnique({
    where: { id: reviewId, tenantId },
  });
  if (!review) return { success: false, error: 'Đánh giá không tồn tại.' };

  await db.productReview.update({
    where: { id: reviewId },
    data: { status },
  });
  return { success: true, data: undefined };
}

export async function getTopReviews(tenantId: string, limit = 6) {
  const db = getScopedDb(tenantId);
  return db.productReview.findMany({
    where: { tenantId, status: 'approved', rating: { gte: 4 } },
    include: {
      customer: { select: { name: true } },
      product: {
        select: {
          id: true,
          name: true,
          media: { where: { type: 'image' }, select: { url: true }, orderBy: { sortOrder: 'asc' }, take: 1 },
        },
      },
    },
    orderBy: { rating: 'desc' },
    take: limit,
  });
}

export async function deleteReview(
  tenantId: string,
  reviewId: string,
): Promise<ActionResult> {
  const db = getScopedDb(tenantId);
  try {
    await db.productReview.delete({ where: { id: reviewId, tenantId } });
    return { success: true, data: undefined };
  } catch {
    return { success: false, error: 'Không thể xóa đánh giá.' };
  }
}
