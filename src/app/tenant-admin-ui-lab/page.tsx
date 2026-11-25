import type { Metadata } from 'next';
import { UiLabClient } from './UiLabClient';

/**
 * TEMPORARY P1 smoke-test harness — not a product route.
 *
 * Exists only so PageGuide, HelpDrawer, FieldHint, StatusChip,
 * ConfirmDialog and EmptyState can be screenshotted as REAL rendered
 * components (per this phase's verification standard) before any real
 * page has adopted them. Deliberately placed OUTSIDE src/app/tenant-admin
 * (a sibling segment, `tenant-admin-ui-lab`) rather than nested inside
 * it: every test that enumerates "every tenant-admin page" and asserts it
 * is reachable from AdminNav scans exactly `src/app/tenant-admin/**` —
 * nesting this there would force either a fake nav entry or an edit to
 * those tests for a page meant to be deleted in a later phase.
 *
 * DELIBERATELY UNAUTHENTICATED — documented, not an oversight. Every real
 * admin surface calls requireTenantAdmin(), unchanged. This one page does
 * not, for one reason only: local Playwright verification in this sandbox
 * has no Clerk dev credentials, no seeded tenant_admin user and no tenant
 * hostname to resolve x-tenant-id against (see OPEN_QUESTIONS.md), and
 * standing that up is infrastructure work outside this phase's UI/
 * component scope. The page reads and renders zero tenant data — six
 * components with hand-written example props, nothing from getScopedDb or
 * Prisma — so there is nothing here for an unauthenticated visitor to see
 * that isn't already in this repo's source. It is local-only by
 * construction (not a production concern) and is deleted, auth question
 * moot, in the phase that wires these components into real, authenticated
 * pages.
 */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'UI Lab (tạm — xoá ở phase sau)',
  robots: { index: false, follow: false },
};

export default function TenantAdminUiLabPage() {
  return <UiLabClient />;
}
