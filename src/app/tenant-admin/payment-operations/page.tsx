import { redirect } from 'next/navigation';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';

/**
 * Board 10: "Vận hành thanh toán (payment operations)" is no longer a
 * separate destination — its content moved to Thanh toán's "Giao dịch" tab
 * (PaymentOperationsSection, in ../payments/PaymentOperationsSection.tsx).
 * Kept as a redirect, per the brief's "GIỮ route cũ bằng redirect".
 *
 * Still calls requireTenantAdmin() itself — see FulfillmentRedirect's
 * comment (../fulfillment/page.tsx) for why the shared layout's own check
 * is not sufficient on its own.
 */
export default async function PaymentOperationsRedirect() {
  await requireTenantAdmin();
  redirect('/tenant-admin/payments?modal=giao-dich');
}
