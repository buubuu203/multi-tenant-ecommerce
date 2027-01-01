'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useDictionary } from '@/lib/i18n/use-dictionary';

interface NavItem {
  label: string;
  href: string;
  group: string;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const dict = useDictionary();
  const [, startTransition] = useTransition();

  const navItems: NavItem[] = [
    { label: dict.admin?.overview ?? 'Tổng quan', href: '/tenant-admin', group: 'Trang' },
    { label: dict.admin?.orders ?? 'Đơn hàng', href: '/tenant-admin/orders', group: 'Trang' },
    { label: dict.admin?.customers ?? 'Khách hàng', href: '/tenant-admin/customers', group: 'Trang' },
    { label: dict.admin?.catalog ?? 'Danh mục', href: '/tenant-admin/catalog', group: 'Trang' },
    { label: dict.admin?.reviews ?? 'Đánh giá', href: '/tenant-admin/reviews', group: 'Trang' },
    { label: dict.admin?.questions ?? 'Hỏi đáp', href: '/tenant-admin/questions', group: 'Trang' },
    { label: dict.admin?.restock ?? 'Thông báo hàng', href: '/tenant-admin/restock', group: 'Trang' },
    { label: 'Voucher', href: '/tenant-admin/vouchers', group: 'Trang' },
    { label: dict.admin?.analytics ?? 'Phân tích', href: '/tenant-admin/analytics', group: 'Trang' },
    { label: dict.admin?.branding ?? 'Giao diện', href: '/tenant-admin/branding', group: 'Trang' },
    { label: 'Thanh toán', href: '/tenant-admin/payments', group: 'Trang' },
    { label: 'Vận chuyển', href: '/tenant-admin/shipping', group: 'Trang' },
    { label: dict.admin?.privacy ?? 'Quyền riêng tư', href: '/tenant-admin/privacy', group: 'Trang' },
    { label: 'Hướng dẫn', href: '/tenant-admin/help', group: 'Trang' },
    { label: 'Lịch sử kho', href: '/tenant-admin/inventory-history', group: 'Trang' },
    { label: 'Cảnh báo tồn kho thấp', href: '/tenant-admin/low-stock', group: 'Trang' },
    { label: 'Thêm sản phẩm mới', href: '/tenant-admin/products/new', group: 'Hành động' },
    { label: 'Xuất CSV', href: '/tenant-admin/exports', group: 'Hành động' },
  ];

  const filtered = query.trim()
    ? navItems.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()))
    : navItems;

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery('');
      startTransition(() => router.push(href));
    },
    [router],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      go(filtered[activeIdx].href);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  }

  useEffect(() => {
    const el = listRef.current?.children[activeIdx] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)' }}
      onClick={() => { setOpen(false); setQuery(''); }}
    >
      <div
        className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--muted-foreground)', flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tìm trang, hành động…"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>
        <div ref={listRef} className="max-h-80 overflow-y-auto py-2">
          {filtered.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">
              Không tìm thấy kết quả
            </p>
          )}
          {filtered.map((item, i) => (
            <button
              key={item.href}
              onClick={() => go(item.href)}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors ${
                i === activeIdx ? 'bg-foreground/10 text-foreground' : 'text-foreground/80 hover:bg-foreground/5'
              }`}
            >
              <span className="flex-1">{item.label}</span>
              <span className="text-xs text-muted-foreground">{item.group}</span>
            </button>
          ))}
        </div>
        <div className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          ↑↓ di chuyển · Enter chọn · Esc đóng
        </div>
      </div>
    </div>
  );
}
