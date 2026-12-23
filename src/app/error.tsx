'use client';

import { useEffect } from 'react';
import Link from 'next/link';

// Root-level error boundary for the buyer storefront. A customer must
// never see a framework crash screen, and must never see raw error text
// (a stack trace or query fragment is both meaningless and a leak) — the
// detail goes to the console only.
//
// Wording is deliberately customer-facing and avoids guessing whether a
// checkout order or payment succeeded.
export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-24 text-center"
    >
      <h1 className="text-2xl font-semibold tracking-tight">Đã xảy ra lỗi</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Trang này không tải được. Nếu bạn đang thanh toán, chúng tôi không thể xác nhận đơn hàng
        hoặc thanh toán đã thành công hay chưa. Vui lòng kiểm tra trạng thái đơn hàng trước khi thử lại.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Link
          href="/orders"
          className="min-h-11 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Kiểm tra đơn hàng
        </Link>
        <button
          type="button"
          onClick={reset}
          className="min-h-11 rounded-md border border-border px-4 py-2 text-sm transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Thử lại
        </button>
        <Link
          href="/"
          className="min-h-11 rounded-md border border-border px-4 py-2 text-sm transition-colors hover:bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
