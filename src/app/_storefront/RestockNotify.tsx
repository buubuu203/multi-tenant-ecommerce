'use client';

import { useState, useTransition } from 'react';
import { Icon } from './Icon';
import { subscribeRestock } from './restock-actions';

export function RestockNotify({
  variantId,
  dict,
}: {
  variantId: string;
  dict: Record<string, string>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  if (submitted) {
    return (
      <div
        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm"
        style={{
          background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)',
          border: '1px solid #bbf7d0',
          color: '#166534',
        }}
      >
        <Icon name="check" size={16} />
        {dict['restock.subscribed'] ?? 'Đã đăng ký! Chúng tôi sẽ thông báo khi có hàng.'}
      </div>
    );
  }

  if (!showForm) {
    return (
      <button
        type="button"
        onClick={() => setShowForm(true)}
        className="btn-ghost flex items-center gap-2 text-sm"
        style={{ padding: '8px 14px', minHeight: 'unset' }}
      >
        <Icon name="alert" size={14} />
        {dict['restock.notifyMe'] ?? 'Thông báo khi có hàng'}
      </button>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    startTransition(async () => {
      const result = await subscribeRestock(variantId, name, phone);
      if (result.success) {
        setSubmitted(true);
      } else {
        setError(result.error ?? '');
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 rounded-xl p-3"
      style={{
        background: 'var(--chip-fill)',
        border: '1px solid var(--divider)',
      }}
    >
      <span className="text-xs font-medium" style={{ color: 'var(--ink-2)' }}>
        {dict['restock.title'] ?? 'Nhận thông báo khi có hàng trở lại'}
      </span>
      <div className="flex gap-2">
        <input
          type="text"
          placeholder={dict['restock.namePlaceholder'] ?? 'Tên'}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="input flex-1"
          style={{ fontSize: '13px', padding: '6px 10px' }}
        />
        <input
          type="tel"
          placeholder={dict['restock.phonePlaceholder'] ?? 'SĐT'}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          className="input flex-1"
          style={{ fontSize: '13px', padding: '6px 10px' }}
        />
      </div>
      {error && (
        <p className="text-xs" style={{ color: 'var(--danger, #ef4444)', margin: 0 }}>{error}</p>
      )}
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          className="btn-ghost"
          style={{ fontSize: '12px', minHeight: 'unset', padding: '5px 10px' }}
          onClick={() => setShowForm(false)}
        >
          {dict['restock.cancel'] ?? 'Hủy'}
        </button>
        <button
          type="submit"
          className="btn-primary"
          disabled={pending}
          style={{ fontSize: '12px', minHeight: 'unset', padding: '5px 12px' }}
        >
          {pending ? '...' : (dict['restock.subscribe'] ?? 'Đăng ký')}
        </button>
      </div>
    </form>
  );
}
