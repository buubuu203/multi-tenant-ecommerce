import { redirect } from 'next/navigation';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';

/**
 * Board 10: this page used to be a second, read-only summary of bank
 * transfer status with an "Edit under Payments" link. The Payments page's
 * own Bank transfer section (#pm-bank) already shows the same Enabled /
 * Ready / provider badges immediately above its edit form — carrying a
 * second copy of that summary into a tab would duplicate it on the same
 * page rather than merge it, so this route now sends the merchant
 * straight to that card instead ("thẻ tóm tắt + nút Sửa": the card IS the
 * summary, and it is already the edit form, so no separate "Sửa" button
 * is needed to reach it). See OPEN_QUESTIONS.md for this reading of the
 * brief, in case a literal separate summary card is wanted later.
 *
 * Still calls requireTenantAdmin() itself — see FulfillmentRedirect's
 * comment (../fulfillment/page.tsx) for why the shared layout's own check
 * is not sufficient on its own.
 */
export default async function BankTransferRedirect() {
  await requireTenantAdmin();
  redirect('/tenant-admin/payments#pm-bank');
}
