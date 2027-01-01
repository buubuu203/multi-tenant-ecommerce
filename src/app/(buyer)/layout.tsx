import type { ReactNode } from "react";
import { getCurrentTenant } from "../_storefront/get-current-tenant";
import { resolveBranding, resolveFooterContact } from "../_storefront/resolve-branding";
import type { ResolvedBranding } from "../_storefront/resolve-branding";
import { SiteFooter } from "../_storefront/SiteFooter";
import { AnnouncementBar } from "../_storefront/AnnouncementBar";
import { FloatingContact } from "../_storefront/FloatingContact";
import { BackToTop } from "../_storefront/BackToTop";
import { SeasonalEffects } from "../_storefront/SeasonalEffects";
import { SocialProofToast } from "../_storefront/SocialProofToast";
import { WishlistProvider } from "../_storefront/wishlist-context";
import { ConsentProvider } from "../_storefront/consent-context";
import { ConsentBanner } from "../_storefront/ConsentBanner";
import { TrackStorefrontVisit } from "../_storefront/TrackPageView";
import { TenantTheme } from "@/components/TenantTheme";
import { getLocale, getDictionary } from "@/lib/i18n";
import { getScopedDb } from "@/lib/db/tenant-db";

// Shared shell for every buyer route (/, /products/[id], /orders, see the
// (home) nested group's own loading.tsx doc comment for why home has its
// own Suspense boundary and the others deliberately don't). This is where
// the skin (storefront-glass) + ground classes and the 1344px container
// now live, exactly once, instead of being copy-pasted into every page —
// each page used to carry its own <TenantTheme className="storefront-glass
// ground ..."> wrapper and its own max-w-* container div.
//
// StorefrontHeader is deliberately NOT rendered here: its rightSlot needs
// page-specific data (CartWidget's availabilityByVariant/payment/shipping
// props differ between the home listing and a single PDP, and the plain
// /orders lookup page has no cart controls at all), which a shared layout
// has no clean way to receive per-route. Each page still renders its own
// header — see each page file for why.
const DEFAULT_BRANDING: ResolvedBranding = {
  storeName: "Store",
  logoUrl: null,
  primaryColor: "#3b3b3b",
  secondaryColor: "#8a8a8a",
  designTokens: null,
};

export default async function BuyerLayout({ children }: { children: ReactNode }) {
  const tenant = await getCurrentTenant();
  const branding = tenant ? resolveBranding(tenant, tenant.branding) : DEFAULT_BRANDING;
  const contact = tenant ? resolveFooterContact(tenant.branding) : null;
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  let announcement: { text: string; url: string | null } | null = null;
  let seasonalEffect: string | null = 'auto';
  if (tenant) {
    const db = getScopedDb(tenant.id);
    const brandingRow = await db.branding.findUnique({
      where: { tenantId: tenant.id },
      select: { announcementText: true, announcementUrl: true, zaloUrl: true, seasonalEffect: true },
    });
    if (brandingRow?.announcementText) {
      announcement = { text: brandingRow.announcementText, url: brandingRow.announcementUrl };
    }
    seasonalEffect = brandingRow?.seasonalEffect ?? 'auto';
  }

  return (
    <TenantTheme branding={branding} className="storefront-glass ground flex flex-1 flex-col">
      <a href="#main-content" className="skip-to-content">
        {dict.common.skipToContent}
      </a>
      <div className="flex flex-1 flex-col px-4 pt-7 pb-16 lg:px-12">
        <div id="main-content" className="mx-auto flex w-full max-w-[1344px] flex-1 flex-col gap-7">
          {announcement && (
            <AnnouncementBar text={announcement.text} url={announcement.url} />
          )}
          <ConsentProvider>
          <WishlistProvider>
            <TrackStorefrontVisit />
            {children}
          </WishlistProvider>
          <ConsentBanner />
          </ConsentProvider>
          <SiteFooter branding={branding} contact={contact} dict={dict} />
        </div>
      </div>
      {contact?.zaloUrl && <FloatingContact zaloUrl={contact.zaloUrl} />}
      <BackToTop />
      <SocialProofToast dict={dict.socialProof} />
      <SeasonalEffects effect={seasonalEffect} />
    </TenantTheme>
  );
}
