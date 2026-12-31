import { prisma } from '@/lib/prisma';

export type PublicVoucher = {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed_amount';
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscount: number | null;
  endsAt: string | null;
};

export async function getPublicVouchers(tenantId: string): Promise<PublicVoucher[]> {
  const now = new Date();
  const vouchers = await prisma.voucher.findMany({
    where: {
      tenantId,
      enabled: true,
      triggerType: 'code',
      code: { not: null },
      OR: [{ startsAt: null }, { startsAt: { lte: now } }],
      AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  // Filter out exhausted vouchers (can't compare columns in where directly)
  return vouchers
    .filter((v) => v.maxUses == null || v.usedCount < v.maxUses)
    .filter((v) => v.code != null)
    .map((v) => ({
      id: v.id,
      code: v.code!,
      discountType: v.discountType as 'percentage' | 'fixed_amount',
      discountValue: v.discountValue,
      minOrderAmount: v.minOrderAmount,
      maxDiscount: v.maxDiscount,
      endsAt: v.endsAt?.toISOString() ?? null,
    }));
}
