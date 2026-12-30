'use server';

import { headers } from 'next/headers';
import { getScopedDb } from '@/lib/db/tenant-db';
import { applyDiscount } from '@/lib/discounts';

export type FrequentlyBoughtProduct = {
  id: string;
  name: string;
  price: number;
  originalPrice: number | null;
  imageUrl: string | null;
  coCount: number;
};

export async function getFrequentlyBoughtTogether(
  productId: string,
  limit = 4,
): Promise<FrequentlyBoughtProduct[]> {
  const headerList = await headers();
  const tenantId = headerList.get('x-tenant-id');
  if (!tenantId) return [];

  const db = getScopedDb(tenantId);

  const ordersWithProduct = await db.orderItem.findMany({
    where: {
      tenantId,
      productVariant: { product: { id: productId, status: 'active' } },
      order: { status: { not: 'cancelled' } },
    },
    select: { orderId: true },
    take: 200,
  });

  const orderIds = ordersWithProduct.map((o) => o.orderId);
  if (orderIds.length === 0) return [];

  const coItems = await db.orderItem.findMany({
    where: {
      tenantId,
      orderId: { in: orderIds },
      productVariant: {
        product: { id: { not: productId }, status: 'active' },
      },
    },
    include: {
      productVariant: {
        include: {
          product: {
            include: {
              media: { where: { type: 'image' }, take: 1 },
              variants: { take: 1, orderBy: { price: 'asc' } },
              discount: true,
            },
          },
        },
      },
    },
  });

  const countMap = new Map<string, { product: typeof coItems[0]['productVariant']['product']; count: number }>();
  for (const item of coItems) {
    const p = item.productVariant.product;
    const existing = countMap.get(p.id);
    if (existing) {
      existing.count++;
    } else {
      countMap.set(p.id, { product: p, count: 1 });
    }
  }

  const now = new Date();
  return Array.from(countMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map(({ product: p, count }) => {
      const basePrice = p.variants[0]?.price ?? 0;
      const { finalPrice, originalPrice } = applyDiscount(basePrice, p.discount, now);
      return {
        id: p.id,
        name: p.name,
        price: finalPrice,
        originalPrice: finalPrice < originalPrice ? originalPrice : null,
        imageUrl: p.media[0]?.url ?? null,
        coCount: count,
      };
    });
}
