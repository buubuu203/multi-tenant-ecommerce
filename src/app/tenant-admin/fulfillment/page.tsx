import { redirect } from 'next/navigation';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';

/**
 * Board 10: "Vận hành (fulfillment)" is no longer a separate destination —
 * its content moved to Đơn hàng's "Cần chuẩn bị" tab (FulfillmentSection,
 * in ../orders/FulfillmentSection.tsx). This route is kept, exactly as the
 * brief requires ("GIỮ route cũ bằng redirect"), so a bookmark or a link
 * from elsewhere in the app still goes somewhere real instead of 404ing.
 *
 * Still calls requireTenantAdmin() itself, even though the shared layout
 * also does: tests/admin-page-authorization.test.ts documents why a
 * layout's own check is not enough — a child segment can start rendering
 * and streaming before the layout's early return is settled (the exact
 * /platform-admin incident that test guards against). Nothing is read or
 * rendered either way — this is a redirect, not a page with content.
 */
export default async function FulfillmentRedirect() {
  await requireTenantAdmin();
  redirect('/tenant-admin/orders?tab=can-chuan-bi');
}
