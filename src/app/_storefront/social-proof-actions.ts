'use server';

import { headers } from 'next/headers';
import { getScopedDb } from '@/lib/db/tenant-db';

export type RecentPurchase = {
  customerName: string;
  productName: string;
  imageUrl: string | null;
  timeAgo: string;
};

export async function getRecentPurchases(): Promise<RecentPurchase[]> {
  const headerList = await headers();
  const tenantId = headerList.get('x-tenant-id');
  if (!tenantId) return [];

  const db = getScopedDb(tenantId);
  const recentOrders = await db.orderItem.findMany({
    where: {
      order: { tenantId, status: { not: 'cancelled' } },
    },
    select: {
      productVariant: {
        select: {
          product: {
            select: {
              name: true,
              media: {
                where: { type: 'image' },
                select: { url: true },
                orderBy: { sortOrder: 'asc' },
                take: 1,
              },
            },
          },
        },
      },
      order: {
        select: {
          customer: { select: { name: true } },
          createdAt: true,
        },
      },
    },
    orderBy: { order: { createdAt: 'desc' } },
    take: 10,
  });

  const now = Date.now();
  return recentOrders.map((item) => {
    const diffMs = now - item.order.createdAt.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMin / 60);
    const timeAgo =
      diffMin < 1 ? 'vừa xong' :
      diffMin < 60 ? `${diffMin} phút trước` :
      diffHr < 24 ? `${diffHr} giờ trước` :
      `${Math.floor(diffHr / 24)} ngày trước`;

    const name = item.order.customer.name;
    const masked = name.length > 2
      ? name[0] + '*'.repeat(name.length - 2) + name[name.length - 1]
      : name[0] + '*';

    return {
      customerName: masked,
      productName: item.productVariant.product.name,
      imageUrl: item.productVariant.product.media[0]?.url ?? null,
      timeAgo,
    };
  });
}
