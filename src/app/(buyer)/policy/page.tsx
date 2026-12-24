import { getCurrentTenant } from '../../_storefront/get-current-tenant';
import { resolveBranding } from '../../_storefront/resolve-branding';
import { StorefrontHeader } from '../../_storefront/StorefrontHeader';
import { Breadcrumb } from '../../_storefront/Breadcrumb';
import { getLocale, getDictionary } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function PurchasePolicyPage() {
  const tenant = await getCurrentTenant();
  const branding = tenant ? resolveBranding(tenant, tenant.branding) : null;
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  return (
    <>
      {branding && (
        <StorefrontHeader
          branding={branding}
          backHref="/"
          backLabel={dict.common.back}
          searchPlaceholder={dict.products.searchPlaceholder}
        />
      )}
      <Breadcrumb items={[{ label: dict.common.home, href: '/' }, { label: dict.common.policy }]} />
      <main className="flex flex-1 flex-col gap-6 py-2">
        <div className="flex flex-col gap-1">
          <h1 className="display-section" style={{ fontSize: 'clamp(26px, 4vw, 36px)', margin: 0 }}>
            {dict.common.purchasePolicy}
          </h1>
        </div>
        <div className="glass p-6 sm:p-8" style={{ borderRadius: 'var(--radius-card)' }}>
          <p className="text-sm leading-7" style={{ color: 'var(--ink-2)' }}>
            Không hỗ trợ đổi trả, vui lòng kiểm tra kỹ trước khi đặt.
          </p>
        </div>
      </main>
    </>
  );
}
