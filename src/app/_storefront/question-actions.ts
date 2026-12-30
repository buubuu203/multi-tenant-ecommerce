'use server';

import { headers } from 'next/headers';
import { getScopedDb } from '@/lib/db/tenant-db';

export async function getAnsweredQuestions(productId: string) {
  const headerList = await headers();
  const tenantId = headerList.get('x-tenant-id');
  if (!tenantId) return [];

  const db = getScopedDb(tenantId);
  return db.productQuestion.findMany({
    where: { tenantId, productId, answer: { not: null } },
    orderBy: { answeredAt: 'desc' },
    take: 10,
    select: {
      id: true,
      question: true,
      answer: true,
      answeredAt: true,
      createdAt: true,
      customer: { select: { name: true } },
    },
  });
}

export async function submitQuestion(productId: string, customerName: string, customerPhone: string, question: string) {
  const headerList = await headers();
  const tenantId = headerList.get('x-tenant-id');
  if (!tenantId) return { success: false, error: 'Tenant not found' };

  const trimmed = question.trim();
  if (!trimmed || trimmed.length < 5) return { success: false, error: 'Câu hỏi quá ngắn (tối thiểu 5 ký tự).' };
  if (trimmed.length > 1000) return { success: false, error: 'Câu hỏi quá dài (tối đa 1000 ký tự).' };

  const name = customerName.trim();
  const phone = customerPhone.trim();
  if (!name) return { success: false, error: 'Vui lòng nhập tên.' };
  if (!phone) return { success: false, error: 'Vui lòng nhập số điện thoại.' };

  const db = getScopedDb(tenantId);

  const product = await db.product.findUnique({
    where: { id: productId, tenantId, status: 'active' },
  });
  if (!product) return { success: false, error: 'Sản phẩm không tồn tại.' };

  let customer = await db.customer.findFirst({
    where: { tenantId, phone },
  });
  if (!customer) {
    customer = await db.customer.create({
      data: { tenantId, name, phone, email: `${phone}@guest.local` },
    });
  }

  await db.productQuestion.create({
    data: { tenantId, productId, customerId: customer.id, question: trimmed },
  });

  return { success: true };
}
