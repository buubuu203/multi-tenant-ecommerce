import type { Metadata } from 'next';
import { getCurrentTenant } from '../../_storefront/get-current-tenant';
import { resolveBranding } from '../../_storefront/resolve-branding';
import { StorefrontHeader } from '../../_storefront/StorefrontHeader';
import { Breadcrumb } from '../../_storefront/Breadcrumb';
import { getLocale, getDictionary } from '@/lib/i18n';
import { getRequestOrigin } from '@/lib/seo/request-origin';
import { buildBreadcrumbJsonLd } from '@/lib/seo/breadcrumb-jsonld';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const [tenant, origin] = await Promise.all([getCurrentTenant(), getRequestOrigin()]);
  if (!tenant) return {};

  const storeName = tenant.branding?.storeName || tenant.name;
  const title = `Chính sách mua hàng — ${storeName}`;
  const description = `Chính sách mua hàng và đổi trả tại ${storeName}. Vui lòng kiểm tra kỹ trước khi đặt hàng.`;
  const url = origin ? `${origin}/policy` : undefined;

  return {
    title,
    description,
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      title,
      description,
      ...(url ? { url } : {}),
      siteName: storeName,
      locale: 'vi_VN',
      type: 'website',
    },
    twitter: { card: 'summary', title, description },
  };
}

export default async function PurchasePolicyPage() {
  const [tenant, origin] = await Promise.all([getCurrentTenant(), getRequestOrigin()]);
  const branding = tenant ? resolveBranding(tenant, tenant.branding) : null;
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  const breadcrumbJsonLd = origin
    ? buildBreadcrumbJsonLd(origin, [
        { name: dict.common.home, url: '/' },
        { name: dict.common.policy },
      ])
    : null;

  return (
    <>
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      )}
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
