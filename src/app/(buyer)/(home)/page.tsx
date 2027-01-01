import Link from 'next/link';
import { getCurrentTenant } from '../../_storefront/get-current-tenant';
import { getTenantProducts } from '../../_storefront/get-tenant-products';
import { resolveBranding, resolveFooterContact } from '../../_storefront/resolve-branding';
import { getRequestOrigin } from '@/lib/seo/request-origin';
import { buildStoreJsonLd, buildWebSiteJsonLd } from '@/lib/seo/store-seo';
import { StorefrontHeader } from '../../_storefront/StorefrontHeader';
import { StorefrontHero } from '../../_storefront/StorefrontHero';
import { BannerCarousel } from '../../_storefront/BannerCarousel';
import { getActiveBanners } from '../../_storefront/get-active-banners';
import { ProductList } from '../../_storefront/ProductList';
import { PlatformMessage } from '../../_storefront/PlatformMessage';
import { CartProvider } from '../../_storefront/cart-context';
import { CartWidget } from '../../_storefront/CartWidget';
import { CartToastProvider } from '../../_storefront/CartToast';
import { getEnabledPaymentMethods } from '@/lib/payments/payment-service';
import { getEnabledShippingMethods } from '@/lib/shipping-service';
import { getCurrentPrivacyNotice } from '@/lib/privacy-mutations';
import { getLocale, getDictionary } from '@/lib/i18n';
import { Icon } from '../../_storefront/Icon';
import { TrustStrip } from '../../_storefront/TrustStrip';
import { ReviewCarousel, type TopReview } from '../../_storefront/ReviewCarousel';
import { RecentlyViewed } from '../../_storefront/RecentlyViewed';
import { getTopReviews } from '@/lib/review-mutations';
import { GiftFinder } from '../../_storefront/GiftFinder';
import { StoreStats } from '../../_storefront/StoreStats';
import { NewArrivals } from '../../_storefront/NewArrivals';
import { WishlistProvider } from '../../_storefront/wishlist-context';
import { CompareProvider } from '../../_storefront/compare-context';
import { CompareDrawer } from '../../_storefront/CompareDrawer';
import { VoucherShowcase } from '../../_storefront/VoucherShowcase';
import { getPublicVouchers } from '@/lib/public-vouchers';
import { CategoryGrid } from '../../_storefront/CategoryGrid';
import { BestSellersTeaser } from '../../_storefront/BestSellersTeaser';

// This page's content depends on the request's hostname (resolved by
// src/proxy.ts into the x-tenant-id header). Force dynamic rendering so
// Next.js never caches or statically serves one tenant's rendered page to
// another tenant's requests.
export const dynamic = 'force-dynamic';

export default async function StorefrontHomePage() {
  const tenant = await getCurrentTenant();
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  if (!tenant) {
    return (
      <PlatformMessage title={dict.storefront.storeNotFound} body={dict.storefront.storeNotFoundBody} />
    );
  }

  if (tenant.status === 'suspended') {
    return (
      <PlatformMessage
        title={dict.storefront.storeSuspended}
        body={dict.storefront.storeSuspendedBody}
      />
    );
  }

  if (tenant.status === 'archived') {
    return <PlatformMessage title={dict.storefront.storeArchived} body={dict.storefront.storeArchivedBody} />;
  }

  const branding = resolveBranding(tenant, tenant.branding);
  const comingSoon = tenant.status === 'pending';
  const [products, enabledPaymentMethods, enabledShippingMethods, privacyNotice, banners, origin, topReviewsRaw, publicVouchers] =
    await Promise.all([
      comingSoon ? Promise.resolve([]) : getTenantProducts(),
      getEnabledPaymentMethods(tenant.id),
      getEnabledShippingMethods(tenant.id),
      getCurrentPrivacyNotice(tenant.id),
      comingSoon ? Promise.resolve([]) : getActiveBanners(),
      getRequestOrigin(),
      comingSoon ? Promise.resolve([] as Awaited<ReturnType<typeof getTopReviews>>) : getTopReviews(tenant.id),
      comingSoon ? Promise.resolve([]) : getPublicVouchers(tenant.id),
    ]);
  const topReviews: TopReview[] = topReviewsRaw.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    customerName: r.customer.name,
    productId: r.product.id,
    productName: r.product.name,
    productImage: r.product.media[0]?.url ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
  // Organization JSON-LD for search engines, home page only (Google's own
  // guidance for site-level Organization markup). Omitted when the origin
  // can't be resolved — same guard sitemap.ts/robots.ts use, since an
  // absolute url is required and there is no tenant-safe fallback host.
  const contact = resolveFooterContact(tenant.branding);
  const storeJsonLd = origin
    ? buildStoreJsonLd({
        storeName: branding.storeName,
        tagline: contact.tagline,
        ogDescription: contact.ogDescription,
        origin,
        logoUrl: branding.logoUrl,
        socialUrls: [contact.facebookUrl, contact.tiktokUrl, contact.zaloUrl, contact.instagramUrl],
      })
    : null;
  const webSiteJsonLd = origin
    ? buildWebSiteJsonLd({ storeName: branding.storeName, origin })
    : null;
  // Step 39: CartWidget's quantity controls need each variant's current
  // availability to cap increments (see CartWidget.tsx) — it has no other
  // access to product data, so this flat id -> available map is passed
  // down alongside it, built once here from the same `products` ProductList
  // already receives (no extra fetch).
  const availabilityByVariant = Object.fromEntries(
    products.flatMap((product) =>
      product.variants.map((variant) => [variant.id, variant.available]),
    ),
  );
  const weightGramsByVariant = Object.fromEntries(
    products.flatMap((product) =>
      product.variants.map((variant) => [variant.id, product.weightGrams]),
    ),
  );
  // Storefront Carousel/Banner (V1): tenant-curated banners replace the
  // generic StorefrontHero when at least one exists — a "coming soon"
  // store never shows banners regardless (it has nothing to promote yet).
  return (
    <CartToastProvider>
    <CartProvider>
    <WishlistProvider>
    <CompareProvider allProducts={products}>
      {storeJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(storeJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      {webSiteJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(webSiteJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      )}
      {/* A banner-having store renders BannerCarousel below instead of
          StorefrontHero, which is the page's only other <h1> — leaving the
          home page with zero level-1 headings whenever banners are
          configured (PoPrint's case). Search engines weight a page's h1
          heavily for ranking; this sr-only one guarantees exactly one
          keyword-bearing h1 is always server-rendered, independent of
          which hero variant shows visually. */}
      <h1 className="sr-only">
        {contact.tagline ? `${branding.storeName} — ${contact.tagline}` : branding.storeName}
      </h1>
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
      {banners.length > 0 ? (
        <BannerCarousel banners={banners} />
      ) : (
        <StorefrontHero
          branding={branding}
          comingSoon={comingSoon}
          dict={dict}
          // The hero is the whole page only when there is no
          // catalogue under it; ProductList renders nothing for an
          // empty product list.
          fillViewport={comingSoon || products.length === 0}
        />
      )}
      {!comingSoon && publicVouchers.length > 0 && <VoucherShowcase vouchers={publicVouchers} />}
      {!comingSoon && products.length > 0 && (() => {
        const catMap = new Map<string, number>();
        for (const p of products) {
          if (p.category) catMap.set(p.category, (catMap.get(p.category) ?? 0) + 1);
        }
        const cats = [...catMap.entries()]
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count);
        return cats.length >= 2 ? <CategoryGrid categories={cats} /> : null;
      })()}
      {!comingSoon && products.length > 0 && <BestSellersTeaser products={products} />}
      {!comingSoon && products.length > 0 && <NewArrivals products={products} />}
      {!comingSoon && products.length > 0 && <GiftFinder products={products} />}
      {!comingSoon && products.length === 0 && (
        <section
          className="glass flex flex-col items-center gap-3 px-6 py-14 text-center"
          style={{ borderRadius: 'var(--radius-card)' }}
        >
          <Icon name="box" size={40} style={{ color: 'var(--ink-3)' }} />
          <h2 className="title-card" style={{ margin: 0 }}>
            {dict.storefront.emptyCatalogHeading}
          </h2>
          <p className="max-w-md text-sm" style={{ color: 'var(--ink-2)' }}>
            {dict.storefront.emptyCatalogBody}
          </p>
        </section>
      )}
      {!comingSoon && products.length > 0 && <ProductList products={products} />}
      {!comingSoon && topReviews.length > 0 && (
        <ReviewCarousel
          reviews={topReviews}
          title={dict.storefront.customerReviews}
          subtitle={dict.storefront.whatCustomersSay}
        />
      )}
      {!comingSoon && products.length > 0 && <RecentlyViewed products={products} currentProductId="" />}
      {!comingSoon && products.length > 0 && <TrustStrip />}
      {/* StoreStats hidden — too few data points to display */}
      <CompareDrawer />
    </CompareProvider>
    </WishlistProvider>
    </CartProvider>
    </CartToastProvider>
  );
}
