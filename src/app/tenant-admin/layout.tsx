import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { requireTenantAdmin, NotTenantAdminError } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { getCurrentTenant } from '../_storefront/get-current-tenant';
import { resolveBranding } from '../_storefront/resolve-branding';
import { TenantTheme } from '@/components/TenantTheme';
import { Toaster } from '@/components/Toast';
import { AdminNav } from './AdminNav';
import {
  adminContainerClassName,
  adminButtonSecondaryClassName,
} from './styles';
import { AdminAccountBar } from '@/components/AdminAccountBar';
import { AdminDenied } from '@/components/AdminDenied';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { getLocale, getDictionary } from '@/lib/i18n';
import { CommandPalette } from './CommandPalette';

// Browser tabs for the buyer storefront and this admin area were
// rendering identically (same title, same tenant favicon — see the root
// layout's own generateMetadata), making them indistinguishable when
// both were open at once. This overrides both for every /tenant-admin/*
// route: Next.js metadata merges down through nested layouts, so a
// title/icons set here always wins over the root's. The favicon is a
// fixed, tenant-INDEPENDENT inline SVG (a gear badge) — deliberately not
// the tenant's own uploaded favicon, so the two tabs never look the same
// no matter which tenant is signed in.
const ADMIN_FAVICON =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%23ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="24" height="24" rx="6" fill="%231d1d1f" stroke="none"/><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H10.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  );

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getCurrentTenant();
  const storeName = tenant?.branding?.storeName || tenant?.name || 'Store';
  return {
    // A template, not a fixed string: every /tenant-admin/* page below
    // exports its own one-line `title` (e.g. "Catalog"), which Next slots
    // into "%s" here — so every admin tab reads "<Page> – <Store> Quản
    // trị" instead of all fifteen of them sharing this exact same title,
    // which made them indistinguishable with several open at once (the
    // same problem this file's favicon override already solved once for
    // "admin tab vs buyer tab"). A page with no title of its own falls
    // back to `default`.
    title: { template: `%s – ${storeName} Quản trị`, default: `${storeName} – Quản trị` },
    description: `${storeName} tenant admin`,
    icons: { icon: ADMIN_FAVICON },
  };
}

// Phase 1 of the admin route split: this layout now owns the chrome
// (theme, header, tab nav) that used to live inside the single giant
// page.tsx — every section is its own route under /tenant-admin/* and
// only fetches its own data; this layout fetches only what the CHROME
// itself needs (tenant name, branding for TenantTheme, the primary
// domain for "View storefront"), once, shared across every section.
export default async function TenantAdminLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);

  let tenantId: string;
  try {
    ({ tenantId } = await requireTenantAdmin());
  } catch (e) {
    if (e instanceof NotTenantAdminError) {
      // The shared denied shell, so a signed-in user refused this store's
      // admin still sees who they are and can sign out. Deliberately
      // rendered BEFORE getScopedDb() is ever reached below — no tenant
      // data, branding included, is read on the unauthorized path.
      return <AdminDenied surface="Store Admin" />;
    }
    throw e; // e.g. Next.js's internal redirect signal from redirectToSignIn()
  }

  const db = getScopedDb(tenantId);
  const headerList = await headers();
  const [tenant, branding, primaryDomain] = await Promise.all([
    db.tenant.findUnique({ where: { id: tenantId } }),
    db.branding.findUnique({ where: { tenantId } }),
    db.domain.findFirst({ where: { tenantId, isPrimary: true } }),
  ]);
  const themeBranding = resolveBranding(tenant ?? { name: 'Store' }, branding);
  const proto = headerList.get('x-forwarded-proto') ?? 'http';
  const currentHost = headerList.get('host') ?? '';
  const portSuffix = currentHost.includes(':') ? `:${currentHost.split(':')[1]}` : '';

  return (
    <TenantTheme branding={themeBranding} className="admin-chrome flex flex-1 flex-col">
      <Toaster />
      <CommandPalette />

      {/* Board 11/12 (glass skin): no separate top bar. One grid owns the
          body — a glass sidebar card (store, navigation, account) and the
          page column — so the two cannot drift apart. Single column below
          lg, where the nav collapses to a focus-trapped drawer. */}
      <div
        className={`${adminContainerClassName} grid flex-1 grid-cols-1 items-start gap-5 py-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-6 lg:py-7`}
      >
        <aside className="admin-glass flex flex-col gap-3 p-4 print:hidden lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:py-5">
          <div className="px-2 pt-1">
            <p className="admin-kicker">{dict.admin.tenantAdmin}</p>
            <p className="mt-1 truncate text-2xl font-semibold tracking-tight">
              {tenant?.name ?? '(unknown tenant)'}
            </p>
          </div>
          <AdminNav />
          <div className="flex flex-wrap items-stretch gap-2 border-t border-border pt-3 lg:flex-col">
            {primaryDomain && (
              <a
                href={`${proto}://${primaryDomain.hostname}${portSuffix}/`}
                target="_blank"
                rel="noreferrer"
                className={`${adminButtonSecondaryClassName} min-w-0 flex-1 lg:w-full lg:flex-none`}
              >
                {dict.admin.viewStorefront}
                <span aria-hidden="true">↗</span>
              </a>
            )}
            <LocaleSwitcher className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-surface px-5 text-sm font-semibold lg:w-full" />
            <div className="w-full basis-full">
              <AdminAccountBar />
            </div>
          </div>
        </aside>

        {/* minmax(0,1fr) above is load-bearing: without it a wide child
            (a table, a long order id) would force the grid column wider
            than the viewport and reintroduce horizontal scrolling. */}
        <main className="flex min-w-0 flex-col gap-6">{children}</main>
      </div>
    </TenantTheme>
  );
}
