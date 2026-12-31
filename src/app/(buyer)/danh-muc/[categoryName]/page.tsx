import type { Metadata } from 'next';
import Link from 'next/link';
import { getCurrentTenant } from '../../../_storefront/get-current-tenant';
import { getTenantProducts } from '../../../_storefront/get-tenant-products';
import { resolveBranding } from '../../../_storefront/resolve-branding';
import { StorefrontHeader } from '../../../_storefront/StorefrontHeader';
import { ProductList } from '../../../_storefront/ProductList';
import { CartProvider } from '../../../_storefront/cart-context';
import { CartWidget } from '../../../_storefront/CartWidget';
import { CartToastProvider } from '../../../_storefront/CartToast';
import { WishlistProvider } from '../../../_storefront/wishlist-context';
import { getEnabledPaymentMethods } from '@/lib/payments/payment-service';
import { getEnabledShippingMethods } from '@/lib/shipping-service';
import { getCurrentPrivacyNotice } from '@/lib/privacy-mutations';
import { getLocale, getDictionary } from '@/lib/i18n';
import { Icon } from '../../../_storefront/Icon';
import { Breadcrumb } from '../../../_storefront/Breadcrumb';
import { PlatformMessage } from '../../../_storefront/PlatformMessage';
import { CompareProvider } from '../../../_storefront/compare-context';
import { CompareDrawer } from '../../../_storefront/CompareDrawer';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categoryName: string }>;
}): Promise<Metadata> {
  const { categoryName } = await params;
  const decoded = decodeURIComponent(categoryName);
  const tenant = await getCurrentTenant();
  const branding = tenant ? resolveBranding(tenant, tenant.branding) : null;
  return {
    title: `${decoded} — ${branding?.storeName ?? 'Cửa hàng'}`,
    description: `Sản phẩm trong phân loại ${decoded}`,
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ categoryName: string }>;
}) {
  const { categoryName } = await params;
  const decoded = decodeURIComponent(categoryName);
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
  const categoryProducts = allProducts.filter((p) => p.category === decoded);

  const [enabledPaymentMethods, enabledShippingMethods, privacyNotice] = await Promise.all([
    getEnabledPaymentMethods(tenant.id),
    getEnabledShippingMethods(tenant.id),
    getCurrentPrivacyNotice(tenant.id),
  ]);

  const availabilityByVariant = Object.fromEntries(
    categoryProducts.flatMap((product) =>
      product.variants.map((variant) => [variant.id, variant.available]),
    ),
  );
  const weightGramsByVariant = Object.fromEntries(
    categoryProducts.flatMap((product) =>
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
              { label: decoded },
            ]}
          />

          <section className="flex flex-col gap-4">
            <h1 className="title-section" style={{ margin: 0 }}>
              {decoded}
            </h1>
            <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
              {categoryProducts.length} sản phẩm
            </p>
          </section>

          {categoryProducts.length > 0 ? (
            <ProductList products={categoryProducts} />
          ) : (
            <section
              className="glass flex flex-col items-center gap-3 px-6 py-14 text-center"
              style={{ borderRadius: 'var(--radius-card)' }}
            >
              <Icon name="box" size={40} style={{ color: 'var(--ink-3)' }} />
              <h2 className="title-card" style={{ margin: 0 }}>
                Chưa có sản phẩm nào trong phân loại này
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
