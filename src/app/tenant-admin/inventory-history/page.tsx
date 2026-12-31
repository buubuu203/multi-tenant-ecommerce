import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { AdminPageHeader } from '../AdminPageHeader';
import { EmptyState } from '../EmptyState';
import {
  adminPageClassName,
  adminPanelClassName,
  adminSubtleClassName,
} from '../styles';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Lịch sử kho' };

const TYPE_LABELS: Record<string, string> = {
  restock: '📦 Nhập kho',
  sale: '🛒 Bán hàng',
  adjustment: '✏️ Điều chỉnh',
  return_stock: '↩️ Trả hàng',
};

export default async function InventoryHistoryPage() {
  const { tenantId } = await requireTenantAdmin();
  const db = getScopedDb(tenantId);

  const movements = await db.inventoryMovement.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  const variantIds = [...new Set(movements.map((m: { productVariantId: string }) => m.productVariantId))];
  const variants = variantIds.length > 0
    ? await db.productVariant.findMany({
        where: { id: { in: variantIds }, tenantId },
        include: { product: { select: { name: true } } },
      })
    : [];
  const variantMap = new Map(variants.map((v: { id: string }) => [v.id, v]));

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        title="Lịch sử kho"
        description="Các thay đổi tồn kho gần đây"
      />

      {movements.length === 0 ? (
        <EmptyState title="Trống" reason="Chưa có thay đổi tồn kho nào được ghi nhận." />
      ) : (
        <div className={adminPanelClassName}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr>
                <th style={thStyle}>Thời gian</th>
                <th style={thStyle}>Sản phẩm</th>
                <th style={thStyle}>Loại</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Số lượng</th>
                <th style={thStyle}>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m: { id: string; productVariantId: string; type: string; quantity: number; note: string | null; createdAt: Date }) => {
                const variant = variantMap.get(m.productVariantId) as { id: string; sku: string | null; product: { name: string } } | undefined;
                return (
                  <tr key={m.id}>
                    <td style={tdStyle} className={adminSubtleClassName}>
                      {m.createdAt.toLocaleString('vi-VN', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td style={tdStyle}>
                      {variant?.product?.name ?? '—'}
                      {variant?.sku && (
                        <span className={adminSubtleClassName}> ({variant.sku})</span>
                      )}
                    </td>
                    <td style={tdStyle}>
                      {TYPE_LABELS[m.type] ?? m.type}
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 600 }}>
                      <span style={{ color: m.quantity > 0 ? 'var(--success, #16a34a)' : 'var(--danger, #dc2626)' }}>
                        {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                      </span>
                    </td>
                    <td style={tdStyle} className={adminSubtleClassName}>
                      {m.note ?? '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const thStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '8px 12px',
  borderBottom: '2px solid var(--admin-border, #e5e7eb)',
  fontSize: 12,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.03em',
};

const tdStyle: React.CSSProperties = {
  padding: '8px 12px',
  borderBottom: '1px solid var(--admin-border, #e5e7eb)',
};
