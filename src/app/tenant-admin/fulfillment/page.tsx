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
  // Board 28: the destination tab's key is now the FulfillmentCategory
  // value itself ("ready_to_fulfill"), not an ad-hoc string — the top-level
  // tab row grew from one "Cần chuẩn bị" tab (Task 3) into all five
  // categories once Task 4 wired in real counts (see orders/page.tsx).
  redirect('/tenant-admin/orders?tab=ready_to_fulfill');
}
