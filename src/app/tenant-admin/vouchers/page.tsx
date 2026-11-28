import type { Metadata } from "next";
import { requireTenantAdmin } from "@/lib/auth/require-tenant-admin";
import { listVouchers } from "@/lib/voucher-mutations";
import { getScopedDb } from "@/lib/db/tenant-db";
import { AdminPageHeader } from "../AdminPageHeader";
import {
  adminPageClassName,
  adminPanelClassName,
  adminPanelFlushClassName,
  adminDividedListClassName,
  adminEyebrowClassName,
} from "../styles";
import { VoucherForm, VoucherRow } from "./VoucherClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Khuyến mãi" };

export default async function VouchersPage() {
  const { tenantId } = await requireTenantAdmin();
  const [vouchers, products] = await Promise.all([
    listVouchers(tenantId),
    getScopedDb(tenantId).product.findMany({
      where: { tenantId, status: "active" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const productOptions = products.map((p) => ({ id: p.id, name: p.name }));

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Kinh doanh · Khuyến mãi"
        title="Khuyến mãi"
        description="Mã giảm giá và khuyến mãi tự động cho cửa hàng. Không có giảm giá theo từng sản phẩm ở đây — cấu hình đó nằm ở trang sửa sản phẩm (Danh mục)."
        helpSectionId="khuyen-mai"
        meta={
          <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
            {vouchers.length}
          </span>
        }
      />

      {/* Board 20 review note: "Khách chưa thấy danh sách mã công khai...
          Admin cần nhãn để Ops không kỳ vọng sai." Giai đoạn 1 chưa có
          trang liệt kê voucher công khai trên storefront — chỉ nói đúng
          trạng thái hiện tại, không hứa trước một tính năng chưa có. */}
      <p className="text-xs text-muted-foreground">
        Chưa hiển thị cho khách: cửa hàng hiện chưa có trang liệt kê các mã đang chạy — khách chỉ áp
        dụng được khi tự nhập đúng mã (hoặc khuyến mãi tự động tự tính ở giỏ hàng).
      </p>

      <div className={adminPanelClassName}>
        <p className={adminEyebrowClassName}>Tạo khuyến mãi</p>
        <VoucherForm products={productOptions} />
      </div>

      {vouchers.length > 0 && (
        <div className={adminPanelFlushClassName}>
          <div className={adminDividedListClassName}>
            {vouchers.map((v) => (
              <VoucherRow key={v.id} voucher={v} products={productOptions} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
