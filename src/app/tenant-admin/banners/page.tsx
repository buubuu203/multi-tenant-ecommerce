import { redirect } from 'next/navigation';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';

/**
 * Board 10: "Banner" is no longer a separate destination — its content
 * moved to Giao diện's "Banner" tab (BannersSection, in
 * ../branding/BannersSection.tsx). Kept as a redirect, per the brief's
 * "GIỮ route cũ bằng redirect".
 *
 * Still calls requireTenantAdmin() itself — see FulfillmentRedirect's
 * comment (../fulfillment/page.tsx) for why the shared layout's own check
 * is not sufficient on its own.
 */
export default async function BannersRedirect() {
  await requireTenantAdmin();
  redirect('/tenant-admin/branding?tab=banner');
}
