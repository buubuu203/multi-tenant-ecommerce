'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

type ToastData = {
  productName: string;
  variantLabel: string;
  imageUrl?: string;
  quantity: number;
};

type CartToastContextValue = {
  show: (data: ToastData) => void;
};

const CartToastContext = createContext<CartToastContextValue | null>(null);

export function useCartToast() {
  return useContext(CartToastContext);
}

export function CartToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastData & { id: number }) | null>(null);

  const show = useCallback((data: ToastData) => {
    setToast({ ...data, id: Date.now() });
  }, []);

  return (
    <CartToastContext value={{ show }}>
      {children}
      {toast && <CartToastPopup key={toast.id} toast={toast} onDone={() => setToast(null)} />}
    </CartToastContext>
  );
}

function CartToastPopup({
  toast,
  onDone,
}: {
  toast: ToastData;
  onDone: () => void;
}) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setExiting(true);
      window.setTimeout(onDone, 300);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="cart-toast"
      style={{
        position: 'fixed',
        bottom: '7rem',
        left: '50%',
        transform: `translateX(-50%) translateY(${exiting ? '20px' : '0'})`,
        opacity: exiting ? 0 : 1,
        zIndex: 50,
        maxWidth: 'calc(100vw - 32px)',
        width: '360px',
        padding: '12px 16px',
        borderRadius: 'var(--radius-card, 16px)',
        background: 'var(--surface, #fff)',
        border: '1px solid var(--divider)',
        boxShadow: '0 8px 32px rgba(0,0,0,.12)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        animation: exiting ? 'none' : 'toast-in 0.3s ease-out',
        transition: 'opacity 0.3s, transform 0.3s',
      }}
    >
      {toast.imageUrl ? (
        <img
          src={toast.imageUrl}
          alt={toast.productName ?? ''}
          style={{
            width: '48px',
            height: '48px',
            objectFit: 'cover',
            borderRadius: 'var(--radius-list, 8px)',
            flexShrink: 0,
          }}
        />
      ) : (
        <span
          style={{
            width: '48px',
            height: '48px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 'var(--radius-list, 8px)',
            background: 'var(--field-fill)',
            flexShrink: 0,
            color: 'var(--ink-3)',
          }}
        >
          <Icon name="box" size={20} />
        </span>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            color: 'var(--success, #22c55e)',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          <Icon name="check" size={14} />
          Đã thêm vào giỏ
        </div>
        <div
          style={{
            fontSize: '14px',
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: 'var(--ink)',
          }}
        >
          {toast.productName}
        </div>
        {toast.variantLabel && (
          <div
            style={{
              fontSize: '12px',
              color: 'var(--ink-2)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {toast.variantLabel}
            {toast.quantity > 1 ? ` × ${toast.quantity}` : ''}
          </div>
        )}
      </div>
    </div>
  );
}
