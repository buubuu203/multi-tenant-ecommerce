import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { AdminPageHeader } from '../AdminPageHeader';
import { EmptyState } from '../EmptyState';
import { LOW_STOCK_THRESHOLD } from '@/lib/inventory-availability';
import { adminPanelClassName, adminButtonQuietClassName, adminPageClassName } from '../styles';

export const metadata: Metadata = { title: 'Cảnh báo tồn kho' };

export default async function LowStockPage() {
  const { tenantId } = await requireTenantAdmin();
  const db = getScopedDb(tenantId);

  const inventoryRows = await db.inventory.findMany({
    where: { tenantId },
    include: {
      productVariant: {
        include: {
          product: { select: { id: true, name: true } },
        },
      },
    },
  });

  type Row = {
    variantId: string;
    sku: string | null;
    productId: string;
    productName: string;
    onHand: number;
    reserved: number;
    available: number;
  };

  const all: Row[] = inventoryRows.map((inv) => ({
    variantId: inv.productVariantId,
    sku: inv.productVariant.sku,
    productId: inv.productVariant.product.id,
    productName: inv.productVariant.product.name,
    onHand: inv.onHand,
    reserved: inv.reserved,
    available: inv.onHand - inv.reserved,
  }));

  const outOfStock = all.filter((v) => v.available <= 0).sort((a, b) => a.available - b.available);
  const lowOnly = all
    .filter((v) => v.available > 0 && v.available <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => a.available - b.available);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        title="Cảnh báo tồn kho"
        description={`Sản phẩm có số lượng khả dụng ≤ ${LOW_STOCK_THRESHOLD}.`}
        actions={
          <Link href="/tenant-admin/restock" className={adminButtonQuietClassName}>
            ← Nhập kho
          </Link>
        }
      />

      {outOfStock.length > 0 && (
        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold" style={{ color: 'var(--destructive, #dc2626)' }}>
            🔴 Hết hàng ({outOfStock.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-4">Sản phẩm</th>
                  <th className="py-2 pr-4">SKU</th>
                  <th className="py-2 pr-4 text-right">Tồn kho</th>
                  <th className="py-2 pr-4 text-right">Đã giữ</th>
                  <th className="py-2 text-right">Khả dụng</th>
                </tr>
              </thead>
              <tbody>
                {outOfStock.map((v) => (
                  <tr key={v.variantId} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">
                      <Link
                        href={`/tenant-admin/catalog?highlight=${v.productId}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {v.productName}
                      </Link>
                    </td>
                    <td className="py-2 pr-4 text-muted-foreground">{v.sku || '—'}</td>
                    <td className="py-2 pr-4 text-right">{v.onHand}</td>
                    <td className="py-2 pr-4 text-right">{v.reserved}</td>
                    <td className="py-2 text-right font-semibold" style={{ color: 'var(--destructive, #dc2626)' }}>
                      {v.available}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {lowOnly.length > 0 && (
        <section className={adminPanelClassName}>
          <h2 className="text-sm font-semibold" style={{ color: '#d97706' }}>
            🟡 Sắp hết ({lowOnly.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-4">Sản phẩm</th>
                  <th className="py-2 pr-4">SKU</th>
                  <th className="py-2 pr-4 text-right">Tồn kho</th>
                  <th className="py-2 pr-4 text-right">Đã giữ</th>
                  <th className="py-2 text-right">Khả dụng</th>
                </tr>
              </thead>
              <tbody>
                {lowOnly.map((v) => (
                  <tr key={v.variantId} className="border-b border-border last:border-0">
                    <td className="py-2 pr-4">
                      <Link
                        href={`/tenant-admin/catalog?highlight=${v.productId}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {v.productName}
                      </Link>
                    </td>
                    <td className="py-2 pr-4 text-muted-foreground">{v.sku || '—'}</td>
                    <td className="py-2 pr-4 text-right">{v.onHand}</td>
                    <td className="py-2 pr-4 text-right">{v.reserved}</td>
                    <td className="py-2 text-right font-semibold" style={{ color: '#d97706' }}>
                      {v.available}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {outOfStock.length === 0 && lowOnly.length === 0 && (
        <EmptyState
          title="Tốt lắm!"
          reason="Tất cả sản phẩm đều có đủ hàng trong kho."
        />
      )}
    </div>
  );
}
