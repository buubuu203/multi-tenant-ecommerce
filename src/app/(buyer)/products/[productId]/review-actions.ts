'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getScopedDb } from '@/lib/db/tenant-db';
import type { ActionResult } from '@/lib/action-result';
import { checkRateLimit } from '@/lib/rate-limit';

const RATE_LIMIT = { maxAttempts: 5, windowMs: 10 * 60 * 1000 };

export async function submitReviewAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const headerList = await headers();
  const tenantId = headerList.get('x-tenant-id');
  if (!tenantId) return { success: false, error: 'Không xác định được cửa hàng.' };

  const limited = checkRateLimit(`review:${tenantId}`, RATE_LIMIT.maxAttempts, RATE_LIMIT.windowMs);
  if (!limited.allowed) return { success: false, error: 'Quá nhiều lần thử. Vui lòng đợi vài phút.' };

  const productId = String(formData.get('productId') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const ratingRaw = String(formData.get('rating') ?? '');
  const comment = String(formData.get('comment') ?? '').trim() || null;

  if (!email) return { success: false, error: 'Vui lòng nhập email.' };
  if (!ratingRaw) return { success: false, error: 'Vui lòng chọn số sao.' };

  const rating = Number(ratingRaw);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { success: false, error: 'Đánh giá phải từ 1 đến 5 sao.' };
  }

  if (comment && comment.length > 500) {
    return { success: false, error: 'Nhận xét tối đa 500 ký tự.' };
  }

  const db = getScopedDb(tenantId);

  const customer = await db.customer.findFirst({
    where: { tenantId, email: { equals: email, mode: 'insensitive' } },
  });
  if (!customer) {
    return { success: false, error: 'Email không tìm thấy. Bạn cần đặt hàng trước khi đánh giá.' };
  }

  const hasPurchased = await db.order.findFirst({
    where: {
      tenantId,
      customerId: customer.id,
      items: { some: { productVariant: { productId } } },
    },
  });
  if (!hasPurchased) {
    return { success: false, error: 'Bạn cần mua sản phẩm này trước khi đánh giá.' };
  }

  const existing = await db.productReview.findUnique({
    where: { productId_customerId: { productId, customerId: customer.id } },
  });
  if (existing) {
    return { success: false, error: 'Bạn đã đánh giá sản phẩm này rồi.' };
  }

  await db.productReview.create({
    data: {
      tenantId,
      productId,
      customerId: customer.id,
      rating,
      comment,
      status: 'approved',
    },
  });

  revalidatePath(`/products/${productId}`);
  return { success: true, data: undefined };
}
