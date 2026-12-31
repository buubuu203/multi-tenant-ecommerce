'use server';

import { headers } from 'next/headers';
import { getScopedDb } from '@/lib/db/tenant-db';

export async function getStoreStats(): Promise<{
  productCount: number;
  customerCount: number;
  fulfilledOrders: number;
  reviewCount: number;
} | null> {
  const h = await headers();
  const tenantId = h.get('x-tenant-id');
  if (!tenantId) return null;

  const db = getScopedDb(tenantId);
  const [productCount, customerCount, fulfilledOrders, reviewCount] = await Promise.all([
    db.product.count({ where: { tenantId, status: 'active' } }),
    db.customer.count({ where: { tenantId } }),
    db.order.count({ where: { tenantId, status: 'fulfilled' } }),
    db.productReview.count({ where: { tenantId, status: 'approved' } }),
  ]);

  return { productCount, customerCount, fulfilledOrders, reviewCount };
}
