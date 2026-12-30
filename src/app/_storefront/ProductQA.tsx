'use client';

import { useEffect, useState, useTransition } from 'react';
import { Icon } from './Icon';
import { getAnsweredQuestions, submitQuestion } from './question-actions';

type AnsweredQ = {
  id: string;
  question: string;
  answer: string | null;
  createdAt: string;
  customerName: string;
};

export function ProductQA({
  productId,
  dict,
}: {
  productId: string;
  dict: Record<string, string>;
}) {
  const [questions, setQuestions] = useState<AnsweredQ[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [question, setQuestion] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    getAnsweredQuestions(productId).then((data) => {
      if (!cancelled) {
        setQuestions(
          data.map((q) => ({
            id: q.id,
            question: q.question,
            answer: q.answer,
            createdAt: q.createdAt.toISOString(),
            customerName: q.customer.name,
          })),
        );
      }
    });
    return () => { cancelled = true; };
  }, [productId]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    startTransition(async () => {
      const result = await submitQuestion(productId, name, phone, question);
      if (result.success) {
        setSubmitted(true);
        setQuestion('');
        setShowForm(false);
      } else {
        setError(result.error ?? '');
      }
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="eyebrow">{dict['qa.subtitle'] ?? 'Hỏi & đáp'}</span>
          <h2
            className="display-section"
            style={{ fontSize: 'clamp(20px, 3vw, 26px)', margin: 0 }}
          >
            {dict['qa.title'] ?? 'Câu hỏi về sản phẩm'}
          </h2>
        </div>
        {!showForm && !submitted && (
          <button
            type="button"
            className="btn-primary"
            style={{ fontSize: '14px', padding: '8px 16px', minHeight: 'unset' }}
            onClick={() => setShowForm(true)}
          >
            <Icon name="plus" size={14} />
            {dict['qa.askButton'] ?? 'Đặt câu hỏi'}
          </button>
        )}
      </div>

      {submitted && (
        <div
          className="glass flex items-center gap-2 px-4 py-3 text-sm"
          style={{ borderRadius: 'var(--radius-card)', color: 'var(--accent, var(--ink))' }}
        >
          <Icon name="check" size={16} />
          {dict['qa.submitted'] ?? 'Câu hỏi đã được gửi! Chúng tôi sẽ trả lời sớm nhất.'}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="glass flex flex-col gap-3 p-4"
          style={{ borderRadius: 'var(--radius-card)' }}
        >
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder={dict['qa.namePlaceholder'] ?? 'Tên của bạn'}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="input"
            />
            <input
              type="tel"
              placeholder={dict['qa.phonePlaceholder'] ?? 'Số điện thoại'}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="input"
            />
          </div>
          <textarea
            placeholder={dict['qa.questionPlaceholder'] ?? 'Nhập câu hỏi của bạn...'}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
            rows={3}
            className="input"
            style={{ resize: 'vertical' }}
          />
          {error && (
            <p className="text-sm" style={{ color: 'var(--danger, #ef4444)', margin: 0 }}>
              {error}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '14px', minHeight: 'unset', padding: '8px 14px' }}
              onClick={() => setShowForm(false)}
            >
              {dict['qa.cancel'] ?? 'Hủy'}
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={pending}
              style={{ fontSize: '14px', minHeight: 'unset', padding: '8px 16px' }}
            >
              {pending
                ? (dict['qa.sending'] ?? 'Đang gửi...')
                : (dict['qa.send'] ?? 'Gửi câu hỏi')}
            </button>
          </div>
        </form>
      )}

      {questions.length > 0 && (
        <div className="flex flex-col gap-3">
          {questions.map((q) => (
            <div
              key={q.id}
              className="glass flex flex-col gap-2 p-4"
              style={{ borderRadius: 'var(--radius-card)' }}
            >
              <div className="flex items-start gap-2">
                <span
                  className="flex-shrink-0 flex items-center justify-center rounded-full text-xs font-bold"
                  style={{
                    width: '24px',
                    height: '24px',
                    background: 'var(--accent, var(--ink))',
                    color: '#fff',
                  }}
                >
                  H
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{q.question}</span>
                  <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                    {q.customerName} · {new Date(q.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
              </div>
              {q.answer && (
                <div className="flex items-start gap-2 ml-8">
                  <span
                    className="flex-shrink-0 flex items-center justify-center rounded-full text-xs font-bold"
                    style={{
                      width: '24px',
                      height: '24px',
                      background: 'var(--chip-fill)',
                      color: 'var(--ink)',
                    }}
                  >
                    Đ
                  </span>
                  <p className="text-sm" style={{ margin: 0, lineHeight: 1.6, color: 'var(--ink-2)' }}>
                    {q.answer}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {questions.length === 0 && !showForm && !submitted && (
        <p className="text-sm" style={{ color: 'var(--ink-3)', margin: 0 }}>
          {dict['qa.empty'] ?? 'Chưa có câu hỏi nào. Hãy là người đầu tiên đặt câu hỏi!'}
        </p>
      )}
    </section>
  );
}
