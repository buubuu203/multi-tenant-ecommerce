'use server';

import { getScopedDb } from './db/tenant-db';
import type { ActionResult } from './action-result';

export async function createProductQuestion(
  tenantId: string,
  productId: string,
  customerId: string,
  question: string,
): Promise<ActionResult> {
  const trimmed = question.trim();
  if (!trimmed || trimmed.length < 5) {
    return { success: false, error: 'Câu hỏi quá ngắn.' };
  }
  if (trimmed.length > 1000) {
    return { success: false, error: 'Câu hỏi quá dài (tối đa 1000 ký tự).' };
  }

  const db = getScopedDb(tenantId);

  const product = await db.product.findUnique({
    where: { id: productId, tenantId, status: 'active' },
  });
  if (!product) return { success: false, error: 'Sản phẩm không tồn tại.' };

  const customer = await db.customer.findUnique({
    where: { id_tenantId: { id: customerId, tenantId } },
  });
  if (!customer) return { success: false, error: 'Khách hàng không tồn tại.' };

  await db.productQuestion.create({
    data: { tenantId, productId, customerId, question: trimmed },
  });

  return { success: true, data: undefined };
}

export async function getProductQuestions(
  tenantId: string,
  productId: string,
) {
  const db = getScopedDb(tenantId);
  return db.productQuestion.findMany({
    where: { tenantId, productId, answer: { not: null } },
    orderBy: { createdAt: 'desc' },
    take: 20,
    include: { customer: { select: { name: true } } },
  });
}

export async function getAllQuestions(tenantId: string) {
  const db = getScopedDb(tenantId);
  return db.productQuestion.findMany({
    where: { tenantId },
    orderBy: [{ answeredAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'desc' }],
    include: {
      customer: { select: { name: true } },
      product: { select: { name: true } },
    },
  });
}

export async function answerQuestion(
  tenantId: string,
  questionId: string,
  answer: string,
): Promise<ActionResult> {
  const trimmed = answer.trim();
  if (!trimmed) return { success: false, error: 'Câu trả lời không được để trống.' };

  const db = getScopedDb(tenantId);

  const q = await db.productQuestion.findFirst({
    where: { id: questionId, tenantId },
  });
  if (!q) return { success: false, error: 'Câu hỏi không tồn tại.' };

  await db.productQuestion.update({
    where: { id: questionId },
    data: { answer: trimmed, answeredAt: new Date() },
  });

  return { success: true, data: undefined };
}

export async function deleteQuestion(
  tenantId: string,
  questionId: string,
): Promise<ActionResult> {
  const db = getScopedDb(tenantId);

  const q = await db.productQuestion.findFirst({
    where: { id: questionId, tenantId },
  });
  if (!q) return { success: false, error: 'Câu hỏi không tồn tại.' };

  await db.productQuestion.delete({ where: { id: questionId } });
  return { success: true, data: undefined };
}
