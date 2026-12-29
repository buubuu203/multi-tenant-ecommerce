import type { MetadataRoute } from 'next';
import { getCurrentTenant } from './_storefront/get-current-tenant';
import { resolveBranding } from './_storefront/resolve-branding';

export const dynamic = 'force-dynamic';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const tenant = await getCurrentTenant();
  const branding = tenant ? resolveBranding(tenant, tenant.branding) : null;
  const name = branding?.storeName ?? 'Store';

  return {
    name,
    short_name: name.length > 12 ? name.slice(0, 12) : name,
    description: `${name} — Cửa hàng trực tuyến`,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: branding?.primaryColor ?? '#3b3b3b',
    icons: [
      ...(branding?.logoUrl
        ? [
            { src: branding.logoUrl, sizes: '192x192', type: 'image/png' },
            { src: branding.logoUrl, sizes: '512x512', type: 'image/png' },
          ]
        : []),
    ],
  };
}
