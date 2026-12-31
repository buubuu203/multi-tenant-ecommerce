import { getScopedDb } from '../db/tenant-db';

export type TopProduct = {
  productId: string;
  productName: string;
  imageUrl: string | null;
  totalQuantity: number;
  totalRevenue: number;
};

export async function getTopSellingProducts(
  tenantId: string,
  limit = 5,
): Promise<TopProduct[]> {
  const db = getScopedDb(tenantId);

  const items = await db.orderItem.findMany({
    where: {
      tenantId,
      order: { status: { not: 'cancelled' } },
    },
    select: {
      quantity: true,
      price: true,
      productVariant: {
        select: {
          product: {
            select: {
              id: true,
              name: true,
              media: { where: { type: 'image' }, take: 1, select: { url: true } },
            },
          },
        },
      },
    },
  });

  const map = new Map<string, TopProduct>();
  for (const item of items) {
    const p = item.productVariant.product;
    const existing = map.get(p.id);
    if (existing) {
      existing.totalQuantity += item.quantity;
      existing.totalRevenue += item.price * item.quantity;
    } else {
      map.set(p.id, {
        productId: p.id,
        productName: p.name,
        imageUrl: p.media[0]?.url ?? null,
        totalQuantity: item.quantity,
        totalRevenue: item.price * item.quantity,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.totalQuantity - a.totalQuantity)
    .slice(0, limit);
}
