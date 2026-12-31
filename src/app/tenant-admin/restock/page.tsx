import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { markRestockNotifiedAction } from '../actions';
import { ActionForm } from '@/components/ActionForm';
import { AdminPageHeader } from '../AdminPageHeader';
import { EmptyState } from '../EmptyState';
import { StatusBadge } from '../StatusBadge';
import { adminPageClassName, adminPanelClassName, adminButtonQuietClassName } from '../styles';

export const metadata: Metadata = { title: 'Thông báo có hàng' };
export const dynamic = 'force-dynamic';

export default async function RestockPage() {
  const { tenantId } = await requireTenantAdmin();
  const db = getScopedDb(tenantId);

  const [notifications, pendingCount] = await Promise.all([
    db.restockNotification.findMany({
      where: { tenantId },
      orderBy: [{ notified: 'asc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        productVariant: {
          include: {
            product: { select: { name: true } },
            inventory: { select: { onHand: true, reserved: true } },
          },
        },
      },
    }),
    db.restockNotification.count({ where: { tenantId, notified: false } }),
  ]);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        title="Thông báo có hàng"
        description={`${notifications.length} đăng ký · ${pendingCount} chờ thông báo`}
      />

      <Link href="/tenant-admin/inventory-history" className={adminButtonQuietClassName} style={{ alignSelf: 'flex-start' }}>
        📋 Xem lịch sử kho
      </Link>

      {notifications.length === 0 ? (
        <EmptyState
          title="Chưa có đăng ký nào"
          reason="Khi khách hàng đăng ký nhận thông báo hết hàng, chúng sẽ hiển thị ở đây."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {notifications.map((n) => {
            const totalStock = n.productVariant.inventory.reduce(
              (sum: number, inv: { onHand: number; reserved: number }) =>
                sum + Math.max(0, inv.onHand - inv.reserved),
              0,
            );
            const inStock = totalStock > 0;

            return (
              <div key={n.id} className={adminPanelClassName}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-sm font-medium truncate">
                      {n.productVariant.product.name}
                    </span>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span>{n.name}</span>
                      <span>· {n.phone}</span>
                      <span>· {n.createdAt.toLocaleDateString('vi-VN')}</span>
                      {inStock && (
                        <span className="font-medium text-green-600">
                          ✓ Đã có hàng ({totalStock})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {n.notified ? (
                      <StatusBadge status="active" />
                    ) : (
                      <ActionForm
                        action={markRestockNotifiedAction}
                        submitLabel="Đã thông báo"
                        className="inline"
                      >
                        <input type="hidden" name="notificationId" value={n.id} />
                      </ActionForm>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
