import { getScopedDb } from '../db/tenant-db';
import type { AnalyticsRange } from './date-range';

export type CategoryRevenue = {
  categoryName: string;
  orderItemCount: number;
  totalValue: number;
};

export async function getCategoryRevenue(
  tenantId: string,
  range: AnalyticsRange,
): Promise<CategoryRevenue[]> {
  const db = getScopedDb(tenantId);

  const orders = await db.order.findMany({
    where: {
      tenantId,
      status: { not: 'cancelled' },
      createdAt: { gte: range.start, lt: range.end },
    },
    select: {
      items: {
        select: {
          price: true,
          quantity: true,
          productVariant: {
            select: {
              product: {
                select: {
                  category: { select: { name: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const byCategory = new Map<string, { count: number; value: number }>();
  for (const order of orders) {
    for (const item of order.items) {
      const name = item.productVariant?.product?.category?.name ?? 'Chưa phân loại';
      const existing = byCategory.get(name) ?? { count: 0, value: 0 };
      existing.count += item.quantity;
      existing.value += item.price * item.quantity;
      byCategory.set(name, existing);
    }
  }

  return [...byCategory.entries()]
    .map(([categoryName, { count, value }]) => ({
      categoryName,
      orderItemCount: count,
      totalValue: value,
    }))
    .sort((a, b) => b.totalValue - a.totalValue);
}
