'use server';

import { headers } from 'next/headers';
import { getScopedDb } from '@/lib/db/tenant-db';

export async function subscribeRestock(
  productVariantId: string,
  name: string,
  phone: string,
) {
  const headerList = await headers();
  const tenantId = headerList.get('x-tenant-id');
  if (!tenantId) return { success: false, error: 'Tenant not found' };

  const trimmedName = name.trim();
  const trimmedPhone = phone.trim();
  if (!trimmedName) return { success: false, error: 'Vui lòng nhập tên.' };
  if (!trimmedPhone) return { success: false, error: 'Vui lòng nhập số điện thoại.' };

  const db = getScopedDb(tenantId);

  const variant = await db.productVariant.findFirst({
    where: { id: productVariantId, tenantId },
  });
  if (!variant) return { success: false, error: 'Biến thể không tồn tại.' };

  await db.restockNotification.upsert({
    where: {
      tenantId_productVariantId_phone: {
        tenantId,
        productVariantId,
        phone: trimmedPhone,
      },
    },
    create: {
      tenantId,
      productVariantId,
      phone: trimmedPhone,
      name: trimmedName,
    },
    update: {
      name: trimmedName,
      notified: false,
    },
  });

  return { success: true };
}
