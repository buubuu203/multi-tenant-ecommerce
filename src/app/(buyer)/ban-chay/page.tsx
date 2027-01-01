import type { Metadata } from 'next';
import Link from 'next/link';
import { getCurrentTenant } from '../../_storefront/get-current-tenant';
import { getTenantProducts } from '../../_storefront/get-tenant-products';
import { resolveBranding } from '../../_storefront/resolve-branding';
import { StorefrontHeader } from '../../_storefront/StorefrontHeader';
import { ProductList } from '../../_storefront/ProductList';
import { CartProvider } from '../../_storefront/cart-context';
import { CartWidget } from '../../_storefront/CartWidget';
import { CartToastProvider } from '../../_storefront/CartToast';
import { WishlistProvider } from '../../_storefront/wishlist-context';
import { CompareProvider } from '../../_storefront/compare-context';
import { CompareDrawer } from '../../_storefront/CompareDrawer';
import { getEnabledPaymentMethods } from '@/lib/payments/payment-service';
import { getEnabledShippingMethods } from '@/lib/shipping-service';
import { getCurrentPrivacyNotice } from '@/lib/privacy-mutations';
import { getLocale, getDictionary } from '@/lib/i18n';
import { Icon } from '../../_storefront/Icon';
import { Breadcrumb } from '../../_storefront/Breadcrumb';
import { PlatformMessage } from '../../_storefront/PlatformMessage';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getCurrentTenant();
  const branding = tenant ? resolveBranding(tenant, tenant.branding) : null;
  return {
    title: `Bán chạy — ${branding?.storeName ?? 'Cửa hàng'}`,
    description: 'Sản phẩm bán chạy nhất',
  };
}

export default async function BestSellersPage() {
  const tenant = await getCurrentTenant();
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  if (!tenant || tenant.status !== 'active') {
    return (
      <PlatformMessage
        title={dict.storefront.storeNotFound}
        body={dict.storefront.storeNotFoundBody}
      />
    );
  }

  const branding = resolveBranding(tenant, tenant.branding);
  const allProducts = await getTenantProducts();
  const bestSellers = [...allProducts]
    .filter((p) => (p.soldCount ?? 0) > 0)
    .sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0))
    .slice(0, 30);

  const [enabledPaymentMethods, enabledShippingMethods, privacyNotice] = await Promise.all([
    getEnabledPaymentMethods(tenant.id),
    getEnabledShippingMethods(tenant.id),
    getCurrentPrivacyNotice(tenant.id),
  ]);

  const availabilityByVariant = Object.fromEntries(
    bestSellers.flatMap((product) =>
      product.variants.map((variant) => [variant.id, variant.available]),
    ),
  );
  const weightGramsByVariant = Object.fromEntries(
    bestSellers.flatMap((product) =>
      product.variants.map((variant) => [variant.id, product.weightGrams]),
    ),
  );

  return (
    <CartToastProvider>
      <CartProvider>
        <WishlistProvider>
          <StorefrontHeader
            branding={branding}
            searchPlaceholder={dict.products.searchPlaceholder}
            rightSlot={
              <>
                <Link
                  href="/yeu-thich"
                  className="btn-ghost storefront-header-icon"
                  aria-label={dict.wishlist.title}
                >
                  <Icon name="heart" size={18} />
                </Link>
                <Link
                  href="/orders"
                  className="btn-ghost storefront-header-icon"
                  aria-label={dict.common.myOrders}
                >
                  <Icon name="box" size={18} />
                  <span className="storefront-header-label">{dict.common.myOrders}</span>
                </Link>
                <CartWidget
                  branding={branding}
                  availabilityByVariant={availabilityByVariant}
                  weightGramsByVariant={weightGramsByVariant}
                  enabledPaymentMethods={enabledPaymentMethods}
                  enabledShippingMethods={enabledShippingMethods}
                  privacyNoticeVersionId={privacyNotice?.id ?? null}
                />
              </>
            }
          />

          <CompareProvider allProducts={allProducts}>
          <Breadcrumb
            items={[
              { label: dict.common.home, href: '/' },
              { label: 'Bán chạy' },
            ]}
          />

          <section className="flex flex-col gap-4">
            <h1 className="title-section" style={{ margin: 0 }}>
              🔥 Bán chạy nhất
            </h1>
            <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
              {bestSellers.length} sản phẩm được mua nhiều nhất
            </p>
          </section>

          {bestSellers.length > 0 ? (
            <ProductList products={bestSellers} />
          ) : (
            <section
              className="glass flex flex-col items-center gap-3 px-6 py-14 text-center"
              style={{ borderRadius: 'var(--radius-card)' }}
            >
              <Icon name="box" size={40} style={{ color: 'var(--ink-3)' }} />
              <h2 className="title-card" style={{ margin: 0 }}>
                Chưa có sản phẩm nào bán được
              </h2>
              <Link href="/" className="text-sm font-medium" style={{ color: 'var(--accent)' }}>
                Quay lại trang chủ
              </Link>
            </section>
          )}
          <CompareDrawer />
          </CompareProvider>
        </WishlistProvider>
      </CartProvider>
    </CartToastProvider>
  );
}
