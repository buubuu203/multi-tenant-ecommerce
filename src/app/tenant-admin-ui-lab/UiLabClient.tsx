'use client';

import { useState } from 'react';
import { PageGuide } from '../tenant-admin/PageGuide';
import { HelpDrawer } from '../tenant-admin/HelpDrawer';
import { FieldHint } from '../tenant-admin/FieldHint';
import { StatusChip } from '../tenant-admin/StatusChip';
import { ConfirmDialog } from '../tenant-admin/ConfirmDialog';
import { EmptyState } from '../tenant-admin/EmptyState';
import { AdminNav } from '../tenant-admin/AdminNav';
import { AdminTabs } from '../tenant-admin/AdminTabs';
import { HELP_SECTIONS } from '../tenant-admin/help/help-content';
import { adminButtonSecondaryClassName, adminPanelClassName } from '../tenant-admin/styles';

const overviewSection = HELP_SECTIONS.find((s) => s.id === 'tong-quan')!;

/**
 * Renders all six P1 components with real content pulled from
 * help-content.ts, so the P1 screenshots show working components, not
 * placeholders. See page.tsx for why this route exists and when to
 * delete it.
 */
export function UiLabClient() {
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="admin-chrome min-h-screen bg-surface-muted p-6 sm:p-10">
      <div className="mx-auto flex max-w-3xl flex-col gap-8">
        <header className="flex flex-col gap-1">
          <p className="text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-500">
            Tạm — xem OPEN_QUESTIONS.md, xoá ở phase sau
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            P1 · Nền hướng dẫn — xưởng xem component
          </h1>
          <p className="text-sm text-muted-foreground">
            6 component dùng chung cho hệ thống hướng dẫn trong sản phẩm (bảng 27), mỗi khối dưới
            đây là component thật, dựng từ nội dung thật trong help-content.ts.
          </p>
        </header>

        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">1. PageGuide</h2>
          <PageGuide
            pageId="ui-lab-demo"
            use={overviewSection.use}
            notUse={overviewSection.notUse}
          />
        </section>

        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">2. HelpDrawer</h2>
          <p className="text-sm text-muted-foreground">
            Ngăn phải ở desktop, bottom sheet ở mobile. Esc hoặc bấm nền để đóng, focus bị giữ trong
            ngăn khi đang mở.
          </p>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            aria-label="Trợ giúp trang này"
            className={`${adminButtonSecondaryClassName} w-fit`}
          >
            <span aria-hidden="true">ⓘ</span> Mở trợ giúp
          </button>
          <HelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} sectionId="don-hang" />
        </section>

        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">3. FieldHint</h2>
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Trọng lượng (g)
              <input
                defaultValue="320"
                className="min-h-11 w-40 rounded-md border border-border bg-background px-3 py-2 text-sm lg:min-h-9"
              />
              <FieldHint>Dùng để ước tính phí giao. Hãy cân lại sản phẩm nếu chưa chắc.</FieldHint>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              SKU
              <input
                defaultValue="PP-WALL-W"
                className="min-h-11 w-56 rounded-md border border-red-400 bg-background px-3 py-2 text-sm lg:min-h-9"
              />
              <FieldHint
                tone="error"
                reason="Trùng SKU với dòng 7."
                fix="Mỗi SKU chỉ xuất hiện một lần trong file."
              />
            </label>
          </div>
        </section>

        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">4. StatusChip</h2>
          <p className="text-sm text-muted-foreground">
            Bấm hoặc focus rồi nhấn Enter để xem định nghĩa.
          </p>
          <div className="flex flex-wrap gap-3">
            <StatusChip
              label="COD · chờ thanh toán"
              tone="neutral"
              definition="COD luôn ở trạng thái chờ đến khi bạn tự xử lý. Hệ thống không biết việc thu tiền mặt. Đây là bình thường, không phải lỗi."
            />
            <StatusChip
              label="Cần xem lại"
              tone="danger"
              definition="Hai dữ kiện mâu thuẫn nhau, ví dụ đơn đã hủy nhưng thanh toán lại thành công. Cần người quyết định."
            />
          </div>
        </section>

        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">5. ConfirmDialog</h2>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className={`${adminButtonSecondaryClassName} w-fit`}
          >
            Xóa banner…
          </button>
          <ConfirmDialog
            open={confirmOpen}
            title='Xóa banner "Black Friday"?'
            impact="Banner biến khỏi cửa hàng ngay. Ảnh bị xóa khỏi kho lưu trữ."
            reversible="Không khôi phục được. Nếu chỉ muốn ẩn tạm, hãy tắt thay vì xóa."
            lighterAction={{
              label: 'Tắt banner thay vì xóa',
              onClick: () => setConfirmOpen(false),
            }}
            confirmLabel="Xóa vĩnh viễn"
            pending={confirming}
            onConfirm={() => {
              setConfirming(true);
              setTimeout(() => {
                setConfirming(false);
                setConfirmOpen(false);
              }, 600);
            }}
            onCancel={() => setConfirmOpen(false)}
          />
        </section>

        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">6. EmptyState</h2>
          <EmptyState
            title="Chưa có phương thức giao hàng"
            reason="Khách sẽ không đặt được hàng cho đến khi bạn thêm ít nhất một phương thức đang bật."
            action={{ label: 'Thêm phương thức giao hàng', href: '/tenant-admin/shipping' }}
          />
        </section>

        {/* Task 3 (board 10): 10-item nav + pinned Hướng dẫn, plus the
            shared tab strip used by Đơn hàng/Thanh toán/Giao diện. Real
            components, same reason as the six above — see page.tsx. */}
        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">
            7. AdminNav (board 10) — desktop sidebar
          </h2>
          <div className="w-56 rounded-xl bg-background p-3">
            <AdminNav />
          </div>
        </section>

        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold tracking-tight">8. AdminTabs (board 10)</h2>
          <p className="text-sm text-muted-foreground">
            Dùng trong Đơn hàng (Tất cả đơn / Cần chuẩn bị), Thanh toán (Phương thức / Giao dịch) và
            Giao diện (4 tab).
          </p>
          <AdminTabs
            ariaLabel="Ví dụ"
            tabs={[
              { key: 'all', label: 'Tất cả đơn', href: '#', active: true },
              { key: 'can-chuan-bi', label: 'Cần chuẩn bị', href: '#', active: false },
            ]}
          />
        </section>
      </div>
    </div>
  );
}
