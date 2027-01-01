import { prisma } from '@/lib/prisma';
import type { AnalyticsRange } from './date-range';

export type CustomerRetention = {
  totalCustomers: number;
  newCustomers: number;
  returningCustomers: number;
  repeatPurchaseRate: number;
  averageOrdersPerCustomer: number;
  topCustomers: { id: string; name: string; orderCount: number; totalSpent: number }[];
};

export async function getCustomerRetention(
  tenantId: string,
  range: AnalyticsRange,
): Promise<CustomerRetention> {
  const [allCustomersWithOrders, newCustomers, ordersByCustomer] = await Promise.all([
    prisma.customer.count({
      where: {
        tenantId,
        orders: { some: { status: { not: 'cancelled' } } },
      },
    }),
    prisma.customer.count({
      where: {
        tenantId,
        createdAt: { gte: range.start, lt: range.end },
      },
    }),
    prisma.$queryRaw<{ customer_id: string; name: string; order_count: bigint; total_spent: bigint }[]>`
      SELECT c.id AS customer_id, c.name, COUNT(o.id) AS order_count,
        COALESCE(SUM(
          (SELECT COALESCE(SUM(oi.price * oi.quantity), 0) FROM order_items oi WHERE oi."orderId" = o.id)
          + o."shippingAmount" - o."voucherDiscount"
        ), 0) AS total_spent
      FROM customers c
      JOIN orders o ON o."customerId" = c.id AND o."tenantId" = c."tenantId"
      WHERE c."tenantId" = ${tenantId}
        AND o.status != 'cancelled'
        AND o."createdAt" >= ${range.start}
        AND o."createdAt" < ${range.end}
      GROUP BY c.id, c.name
      ORDER BY order_count DESC, total_spent DESC
      LIMIT 10
    `,
  ]);

  const customersInRange = ordersByCustomer.length;
  const repeatCustomers = ordersByCustomer.filter((c) => Number(c.order_count) > 1).length;
  const totalOrdersInRange = ordersByCustomer.reduce((s, c) => s + Number(c.order_count), 0);

  return {
    totalCustomers: allCustomersWithOrders,
    newCustomers,
    returningCustomers: repeatCustomers,
    repeatPurchaseRate: customersInRange > 0 ? Math.round((repeatCustomers / customersInRange) * 100) : 0,
    averageOrdersPerCustomer: customersInRange > 0
      ? Math.round((totalOrdersInRange / customersInRange) * 10) / 10
      : 0,
    topCustomers: ordersByCustomer.slice(0, 5).map((c) => ({
      id: c.customer_id,
      name: c.name,
      orderCount: Number(c.order_count),
      totalSpent: Number(c.total_spent),
    })),
  };
}
