import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { ActionForm } from '@/components/ActionForm';
import { ConfirmActionForm } from '@/components/ConfirmActionForm';
import {
  createShippingMethodAction,
  updateShippingMethodAction,
  deleteShippingMethodAction,
} from '../actions';
import {
  adminPageClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
  adminInputClassName,
  adminLabelClassName,
  adminButtonSecondaryClassName,
} from '../styles';
import { formatVnd } from '../format';
import { shippingBlockedReason } from '@/lib/shipping-availability';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusBadge } from '../StatusBadge';
import { Modal } from '../Modal';
import { getDictionary, getLocale } from '@/lib/i18n';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Vận chuyển' };

export default async function ShippingPage({
  searchParams,
}: {
  searchParams: Promise<{ editMethod?: string }>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const dict = await getDictionary(await getLocale());
  const db = getScopedDb(tenantId);
  const params = await searchParams;
  // V1 Configurable Shipping — a tenant-authored list, ordered for display
  // (see TenantShippingMethod's doc comment for why this is a list rather
  // than one row per fixed method like TenantPaymentMethod).
  const shippingMethods = await db.tenantShippingMethod.findMany({
    where: { tenantId },
    orderBy: { sortOrder: 'asc' },
  });
  const method = shippingMethods.find((row) => row.id === params.editMethod) ?? null;

  // Checkout requires at least one ENABLED method, so "no methods" was
  // never the only blocked state — a store with three methods all switched
  // off is equally unable to take an order. Derived from the rows already
  // fetched, by a shared pure predicate so the rule can be tested directly.
  const blockedReason = shippingBlockedReason(shippingMethods);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader eyebrow="Thiết lập · Vận chuyển" title={dict.admin.shipping} helpSectionId="van-chuyen" />

      {blockedReason && (
        // role="alert": this is not decorative copy, it is the store
        // telling the merchant it cannot take orders right now.
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          <strong className="font-semibold">{blockedReason}</strong>{' '}
          {shippingMethods.length === 0
            ? 'Thêm một phương thức bên dưới và bật nó.'
            : 'Bật ít nhất một phương thức bên dưới.'}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        {/* Board 10 (Admin-Shipping): "Phương thức đang có" is a table —
            Tên / Phí — not one card per method. Each row's "Sửa" opens
            the existing edit form (unchanged fields, Lưu/Xóa, mặc định,
            bật/tắt) in a modal instead of leaving it always expanded. */}
        <section aria-labelledby="existing-shipping" className={adminPanelClassName}>
          <h3 id="existing-shipping" className={adminPanelTitleClassName}>
            Phương thức đang có
          </h3>
          {shippingMethods.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có phương thức giao hàng nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs tracking-wide text-muted-foreground uppercase">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Tên
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Phí
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {shippingMethods.map((method) => (
                    <tr key={method.id}>
                      <td className="py-3 pr-3 align-middle">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium">{method.name}</span>
                          {/* Shared badges rather than prose, so a method's
                              state is scannable and reads the same as every
                              other status in the admin. Text labels, never
                              colour alone. Both states stay visible when a
                              method is default but disabled — Default drops
                              to neutral so it stops competing with the
                              state that actually decides checkout. */}
                          <StatusBadge
                            status={method.enabled ? 'Đã bật' : 'Đã tắt'}
                            tone={method.enabled ? 'success' : 'neutral'}
                          />
                          {method.isDefault && (
                            <StatusBadge
                              status="Mặc định"
                              tone={method.enabled ? 'info' : 'neutral'}
                            />
                          )}
                        </span>
                      </td>
                      <td className="money py-3 pr-3 text-right align-middle font-semibold whitespace-nowrap">
                        {formatVnd(method.amount)}
                      </td>
                      <td className="py-3 text-right align-middle">
                        <Link
                          href={`/tenant-admin/shipping?editMethod=${method.id}`}
                          aria-label={`Sửa phương thức giao hàng ${method.name}`}
                          className={`${adminButtonSecondaryClassName} px-3 py-1 text-xs whitespace-nowrap`}
                        >
                          Sửa
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <span className="text-xs text-muted-foreground">
            Sửa hoặc xóa không làm đổi đơn đã đặt.
          </span>
        </section>

        <section aria-labelledby="add-shipping" className={adminPanelClassName}>
          <h3 id="add-shipping" className={adminPanelTitleClassName}>
            Thêm phương thức
          </h3>
          <ActionForm
            action={createShippingMethodAction}
            submitLabel="Thêm phương thức"
            successMessage="Đã thêm phương thức giao hàng."
            className="max-w-md"
          >
            <label className={adminLabelClassName}>
              Tên
              <input name="name" placeholder="Tiêu chuẩn" className={adminInputClassName} />
            </label>
            <label className={adminLabelClassName}>
              <span className="flex flex-wrap items-baseline gap-1.5">
                {dict.admin.shippingBaseAmountLabel}
              </span>
              <input
                name="amount"
                inputMode="numeric"
                placeholder="20000"
                className={adminInputClassName}
              />
              <span className="text-xs text-muted-foreground">
                {dict.admin.shippingBaseAmountHint}
              </span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" name="enabled" />
              Đã bật
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" name="isDefault" />
              Phương thức mặc định
            </label>
          </ActionForm>
        </section>
      </div>

      {method && (
        <Modal
          title={`Sửa phương thức · ${method.name}`}
          closeHref="/tenant-admin/shipping"
        >
          {method.isDefault && !method.enabled && (
            <p className="text-xs text-amber-700 dark:text-amber-500">
              Đây là phương thức mặc định nhưng đang tắt, nên checkout sẽ không đề xuất nó.
            </p>
          )}
          <ActionForm
            action={updateShippingMethodAction}
            submitLabel="Lưu"
            // One of these per method, so the visible word is enough in
            // place but useless in a list of buttons. The accessible name
            // carries the method's own name.
            submitAriaLabel={`Lưu phương thức giao hàng ${method.name}`}
            successMessage="Đã lưu phương thức giao hàng."
          >
            <input type="hidden" name="methodId" value={method.id} />
            <label className={adminLabelClassName}>
              Tên
              <input
                name="name"
                defaultValue={method.name}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              <span className="flex flex-wrap items-baseline gap-1.5">
                {dict.admin.shippingBaseAmountLabel}
              </span>
              <input
                name="amount"
                inputMode="numeric"
                defaultValue={String(method.amount)}
                className={adminInputClassName}
              />
              <span className="text-xs text-muted-foreground">
                {dict.admin.shippingBaseAmountHint}
              </span>
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" name="enabled" defaultChecked={method.enabled} />
              Đã bật
            </label>
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                name="isDefault"
                defaultChecked={method.isDefault}
                className="mt-0.5"
              />
              <span className="flex flex-col gap-0.5">
                Phương thức mặc định
                {/* The one-default rule stated where it applies: setting
                    this unsets whichever method currently holds it. */}
                <span className="text-muted-foreground">
                  Được chọn sẵn ở checkout. Chỉ một phương thức được là mặc định — chọn phương thức
                  này sẽ bỏ mặc định khỏi phương thức đang giữ nó.
                </span>
              </span>
            </label>
          </ActionForm>
          {/* Delete is separated by a rule and sits alone, so it is never
              adjacent to Save in the scan path. */}
          <div className="border-t border-border pt-3">
            <ConfirmActionForm
              action={deleteShippingMethodAction}
              submitLabel="Xóa"
              successMessage="Đã xóa phương thức giao hàng."
              confirmMessage={`Xóa "${method.name}"? Khách sẽ không còn chọn được phương thức này ở checkout. Đơn đã đặt với phương thức này giữ nguyên dữ liệu đã lưu, không bị ảnh hưởng.`}
              variant="danger"
            >
              <input type="hidden" name="methodId" value={method.id} />
            </ConfirmActionForm>
          </div>
        </Modal>
      )}
    </div>
  );
}
