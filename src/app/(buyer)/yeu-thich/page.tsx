import type { Metadata } from 'next';
import { getCurrentTenant } from '../../_storefront/get-current-tenant';
import { resolveBranding } from '../../_storefront/resolve-branding';
import { StorefrontHeader } from '../../_storefront/StorefrontHeader';
import { Breadcrumb } from '../../_storefront/Breadcrumb';
import { getTenantProducts } from '../../_storefront/get-tenant-products';
import { getLocale, getDictionary } from '@/lib/i18n';
import { WishlistProvider } from '../../_storefront/wishlist-context';
import { WishlistGrid } from './WishlistGrid';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getCurrentTenant();
  if (!tenant) return {};

  const storeName = tenant.branding?.storeName || tenant.name;
  return {
    title: `Yêu thích — ${storeName}`,
    robots: { index: false, follow: false },
  };
}

export default async function WishlistPage() {
  const tenant = await getCurrentTenant();
  const branding = tenant ? resolveBranding(tenant, tenant.branding) : null;
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const products = await getTenantProducts();

  return (
    <WishlistProvider>
      {branding && (
        <StorefrontHeader
          branding={branding}
          backHref="/"
          backLabel={dict.common.back}
          searchPlaceholder={dict.products.searchPlaceholder}
        />
      )}
      <Breadcrumb items={[{ label: dict.common.home, href: '/' }, { label: dict.wishlist.title }]} />
      <main className="flex flex-1 flex-col gap-6 py-2">
        <h1 className="display-section" style={{ fontSize: 'clamp(26px, 4vw, 36px)', margin: 0 }}>
          {dict.wishlist.title}
        </h1>
        <WishlistGrid products={products} />
      </main>
    </WishlistProvider>
  );
}
