import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { listVouchers } from '@/lib/voucher-mutations';
import { getScopedDb } from '@/lib/db/tenant-db';
import { AdminPageHeader } from '../AdminPageHeader';
import { adminPageClassName, adminDividedListClassName } from '../styles';
import { VoucherForm, VoucherRow } from './VoucherClient';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Khuyến mãi' };

export default async function VouchersPage() {
  const { tenantId } = await requireTenantAdmin();
  const [vouchers, products] = await Promise.all([
    listVouchers(tenantId),
    getScopedDb(tenantId).product.findMany({
      where: { tenantId, status: 'active' },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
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

      {vouchers.length > 0 && (
        <section className="admin-glass flex flex-col gap-3 p-5 sm:p-6" aria-label="Đang có">
          <div>
            <h2 className="text-lg font-semibold">Đang có</h2>
            <p className="text-xs text-muted-foreground">Tắt khi cần dừng ngay, không cần xóa.</p>
          </div>
          <div className={adminDividedListClassName}>
            {vouchers.map((v) => (
              <VoucherRow key={v.id} voucher={v} products={productOptions} />
            ))}
          </div>
        </section>
      )}

      <section className="admin-glass flex flex-col gap-3 p-5 sm:p-6" aria-label="Tạo khuyến mãi">
        <h2 className="text-lg font-semibold">Tạo khuyến mãi</h2>
        <VoucherForm products={productOptions} />
      </section>
    </div>
  );
}
