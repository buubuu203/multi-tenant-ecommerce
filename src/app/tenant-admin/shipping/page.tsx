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
} from '../styles';
import { shippingBlockedReason } from '@/lib/shipping-availability';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusBadge } from '../StatusBadge';
import { getDictionary, getLocale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Vận chuyển' };

export default async function ShippingPage() {
  const { tenantId } = await requireTenantAdmin();
  const dict = await getDictionary(await getLocale());
  const db = getScopedDb(tenantId);
  // V1 Configurable Shipping — a tenant-authored list, ordered for display
  // (see TenantShippingMethod's doc comment for why this is a list rather
  // than one row per fixed method like TenantPaymentMethod).
  const shippingMethods = await db.tenantShippingMethod.findMany({
    where: { tenantId },
    orderBy: { sortOrder: 'asc' },
  });

  // Checkout requires at least one ENABLED method, so "no methods" was
  // never the only blocked state — a store with three methods all switched
  // off is equally unable to take an order. Derived from the rows already
  // fetched, by a shared pure predicate so the rule can be tested directly.
  const blockedReason = shippingBlockedReason(shippingMethods);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Thiết lập · Vận chuyển"
        title={dict.admin.shipping}
        description={dict.admin.shippingEstimateDescription}
        helpSectionId="van-chuyen"
      />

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
        <div className="flex flex-col gap-3">
          {shippingMethods.map((method) => (
            <section key={method.id} className={adminPanelClassName}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <h3 className={adminPanelTitleClassName}>{method.name}</h3>
                <span className="flex flex-wrap items-center gap-1.5">
                  {/* Shared badges rather than prose, so a method's state is
                    scannable and reads the same as every other status in
                    the admin. Text labels, never colour alone. */}
                  <StatusBadge
                    status={method.enabled ? 'Đã bật' : 'Đã tắt'}
                    tone={method.enabled ? 'success' : 'neutral'}
                  />
                  {/* Both states stay visible when a method is default but
                    disabled — hiding either would misrepresent the row —
                    but Default drops to neutral so it stops competing with
                    the state that actually decides checkout. */}
                  {method.isDefault && (
                    <StatusBadge status="Mặc định" tone={method.enabled ? 'info' : 'neutral'} />
                  )}
                </span>
              </div>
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
                  <input name="name" defaultValue={method.name} className={adminInputClassName} />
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
                    {/* The one-default rule stated where it applies, rather
                      than only in the page description: setting this
                      unsets whichever method currently holds it. */}
                    <span className="text-muted-foreground">
                      Được chọn sẵn ở checkout. Chỉ một phương thức được là mặc định — chọn phương
                      thức này sẽ bỏ mặc định khỏi phương thức đang giữ nó.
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
            </section>
          ))}
        </div>

        <section aria-labelledby="add-shipping" className={adminPanelClassName}>
          <h3 id="add-shipping" className={adminPanelTitleClassName}>
            Thêm phương thức giao hàng
          </h3>
          <ActionForm
            action={createShippingMethodAction}
            submitLabel="Thêm phương thức giao hàng"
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
    </div>
  );
}
