import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { answerQuestionAction, deleteQuestionAction } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { ConfirmActionForm } from '@/components/ConfirmActionForm';
import { AdminPageHeader } from '../AdminPageHeader';
import { EmptyState } from '../EmptyState';
import { StatusBadge } from '../StatusBadge';
import {
  adminPageClassName,
  adminPanelClassName,
  adminInputClassName,
  adminChipClassName,
  adminChipActiveClassName,
} from '../styles';

export const metadata: Metadata = { title: 'Hỏi đáp sản phẩm' };
export const dynamic = 'force-dynamic';

export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const db = getScopedDb(tenantId);
  const params = await searchParams;

  const filter = typeof params.filter === 'string' ? params.filter : 'all';

  const where = {
    tenantId,
    ...(filter === 'unanswered' ? { answer: null } : {}),
    ...(filter === 'answered' ? { answer: { not: null } } : {}),
  };

  const [questions, totalCount, unansweredCount] = await Promise.all([
    db.productQuestion.findMany({
      where,
      include: {
        customer: { select: { name: true, phone: true } },
        product: { select: { id: true, name: true } },
      },
      orderBy: [{ answeredAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'desc' }],
      take: 50,
    }),
    db.productQuestion.count({ where: { tenantId } }),
    db.productQuestion.count({ where: { tenantId, answer: null } }),
  ]);

  const answeredCount = totalCount - unansweredCount;

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        title="Hỏi đáp sản phẩm"
        description={`${totalCount} câu hỏi · ${unansweredCount} chờ trả lời`}
      />

      <div className="flex gap-2 flex-wrap">
        {(['all', 'unanswered', 'answered'] as const).map((f) => {
          const label = f === 'all' ? `Tất cả (${totalCount})` : f === 'unanswered' ? `Chờ trả lời (${unansweredCount})` : `Đã trả lời (${answeredCount})`;
          const isActive = filter === f;
          return (
            <Link
              key={f}
              href={f === 'all' ? '/tenant-admin/questions' : `/tenant-admin/questions?filter=${f}`}
              className={isActive ? adminChipActiveClassName : adminChipClassName}
            >
              {label}
            </Link>
          );
        })}
      </div>

      {questions.length === 0 ? (
        <EmptyState
          title="Chưa có câu hỏi nào"
          reason="Khi khách hàng đặt câu hỏi về sản phẩm, chúng sẽ hiển thị ở đây."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {questions.map((q) => (
            <div key={q.id} className={adminPanelClassName}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1 min-w-0">
                  <p className="text-sm font-medium" style={{ margin: 0 }}>
                    {q.question}
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span>{q.customer.name}</span>
                    {q.customer.phone && <span>· {q.customer.phone}</span>}
                    <span>·</span>
                    <Link href={`/tenant-admin/catalog?product=${q.product.id}`} className="underline">
                      {q.product.name}
                    </Link>
                    <span>· {q.createdAt.toLocaleDateString('vi-VN')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <StatusBadge status={q.answer ? 'active' : 'pending'} />
                </div>
              </div>

              {q.answer && (
                <div className="mt-2 rounded-lg bg-muted/50 p-3 text-sm" style={{ borderLeft: '3px solid var(--foreground, #333)' }}>
                  <strong>Trả lời:</strong> {q.answer}
                </div>
              )}

              {!q.answer && (
                <ActionForm
                  action={answerQuestionAction}
                  submitLabel="Trả lời"
                  className="mt-2 flex flex-col gap-2"
                >
                  <input type="hidden" name="questionId" value={q.id} />
                  <textarea
                    name="answer"
                    required
                    rows={2}
                    placeholder="Nhập câu trả lời..."
                    className={adminInputClassName}
                    style={{ resize: 'vertical' }}
                  />
                </ActionForm>
              )}

              <div className="mt-1 flex gap-2 justify-end">
                <ConfirmActionForm
                  action={deleteQuestionAction}
                  confirmMessage="Xóa câu hỏi này?"
                  submitLabel="Xóa"
                  className="inline"
                >
                  <input type="hidden" name="questionId" value={q.id} />
                </ConfirmActionForm>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
