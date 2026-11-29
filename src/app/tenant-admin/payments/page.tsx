import type { Metadata } from 'next';
import Link from 'next/link';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { isProviderConfigured } from '@/lib/payments/payment-service';
import {
  countPaymentsNeedingReview,
  listPaymentReconciliation,
  listPaymentExceptions,
  REVIEW_REASON_LABEL,
  REVIEW_REASON_ACTION,
  EXCEPTION_LABEL,
  EXCEPTION_ACTION,
} from '@/lib/payment-reconciliation';
import { ActionForm } from '@/components/ActionForm';
import { updateTenantPaymentMethodAction } from '../actions';
import {
  adminPageClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
  adminInputClassName,
  adminLabelClassName,
  adminHelpTextClassName,
  adminEyebrowClassName,
  adminButtonSecondaryClassName,
} from '../styles';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusBadge } from '../StatusBadge';
import { Modal } from '../Modal';
import { PaymentOperationsSection } from './PaymentOperationsSection';
import { BankTransferForm } from './BankTransferForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Thanh toán' };

type BankConfig = {
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  baUuid?: string;
};

/** One row in the "Giao dịch cần xem" inbox — merges the two existing
 * exception sources (payment-reconciliation's cross-checks and its
 * rejected-delivery evidence) rather than inventing a third. */
type InboxItem = {
  key: string;
  orderReference: string | null;
  title: string;
  detail: string;
};

const INBOX_PREVIEW_LIMIT = 6;

/**
 * Board 10 (Admin-Payments): one page, no "Phương thức / Giao dịch" tabs.
 *
 * The daily task — what needs a look — leads on the left. Configuration,
 * which is rare, lives behind a "Cấu hình" button that opens a modal
 * around the EXISTING BankTransferForm, unchanged. The full transaction
 * table and its filters (previously the "Giao dịch" tab, before that the
 * standalone /tenant-admin/payment-operations route) is now
 * PaymentOperationsSection unchanged, shown in a modal opened by "Xem tất
 * cả giao dịch" — gated by ?modal= rather than ?tab=, so its own filter
 * form and "Theo trạng thái" links keep working exactly as before while
 * staying inside the modal.
 *
 * No Server Action here is new or changed: updateTenantPaymentMethodAction
 * and BankTransferForm's submit are identical to the previous page's.
 */
export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const params = await searchParams;
  const modal = typeof params.modal === 'string' ? params.modal : '';

  const db = getScopedDb(tenantId);
  const now = new Date();
  const [tenantPaymentMethods, needsReviewCount, reconciliation, exceptions] = await Promise.all([
    db.tenantPaymentMethod.findMany({ where: { tenantId } }),
    // Counted across the WHOLE tenant dataset, same count the old
    // "Giao dịch · cần xem N" tab label used.
    countPaymentsNeedingReview(tenantId, now),
    listPaymentReconciliation(tenantId, { needsReview: true }, now),
    listPaymentExceptions(tenantId, {}),
  ]);
  const paymentMethodByMethod = new Map(tenantPaymentMethods.map((row) => [row.method, row]));

  const cod = paymentMethodByMethod.get('cod');
  const bank = paymentMethodByMethod.get('bank_transfer');
  const momo = paymentMethodByMethod.get('momo');

  const bankConfig = (bank?.config ?? null) as BankConfig | null;
  const bankProvider = bank?.provider ?? 'bank_transfer_manual';
  const isSepay = bankProvider === 'bank_transfer_sepay_va';

  // Readiness is DISPLAY-ONLY and deliberately derived from the very
  // predicate that gates the storefront's method selector
  // (isProviderConfigured, exported from payment-service) rather than a
  // second copy of the rule here.
  const bankReady = isProviderConfigured(
    bankProvider,
    (bankConfig ?? null) as Record<string, unknown> | null,
  );
  const hasStoredBankConfig = Object.values(bankConfig ?? {}).some(
    (value) => typeof value === 'string' && value.trim() !== '',
  );
  const missingManual = [
    !bankConfig?.bankName && 'tên ngân hàng',
    !bankConfig?.accountNumber && 'số tài khoản',
    !bankConfig?.accountHolder && 'chủ tài khoản',
  ].filter((v): v is string => typeof v === 'string');

  // The inbox: every row from this tenant's needs-review cross-checks,
  // plus every rejected-delivery exception — the same two datasets the
  // old "Giao dịch" tab showed, just merged into one mailbox instead of
  // two separate sections.
  const reviewItems: InboxItem[] = reconciliation.rows
    .filter((row) => row.reviewReasons.length > 0)
    .flatMap((row) =>
      row.reviewReasons.map((reason) => ({
        key: `review-${row.orderReference}-${reason}`,
        orderReference: row.orderReference,
        title: REVIEW_REASON_LABEL[reason],
        detail: REVIEW_REASON_ACTION[reason],
      })),
    );
  const exceptionItems: InboxItem[] = exceptions.rows.map((row, index) => ({
    key: `exception-${row.orderReference ?? 'none'}-${row.category}-${index}`,
    orderReference: row.orderReference,
    title: EXCEPTION_LABEL[row.category],
    detail: EXCEPTION_ACTION[row.category],
  }));
  const inboxItems = [...reviewItems, ...exceptionItems];
  const inboxTotal = needsReviewCount + exceptions.totalCount;
  const inboxShown = inboxItems.slice(0, INBOX_PREVIEW_LIMIT);

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Thiết lập · Thanh toán"
        title="Thanh toán"
        helpSectionId="thanh-toan"
        actions={
          <Link href="/tenant-admin/payments?modal=giao-dich" className={adminButtonSecondaryClassName}>
            Xem tất cả giao dịch
          </Link>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {/* Daily task: what needs a look. */}
        <section aria-labelledby="inbox" className={adminPanelClassName}>
          <h3 id="inbox" className={adminPanelTitleClassName}>
            Giao dịch cần xem{inboxTotal > 0 ? ` · ${inboxTotal}` : ''}
          </h3>
          {inboxShown.length === 0 ? (
            <p className={adminHelpTextClassName}>Không có giao dịch nào cần xem lại.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {inboxShown.map((item) => (
                <li
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">
                      {item.orderReference ? item.orderReference.slice(0, 8).toUpperCase() : 'Đơn không xác định'}
                      {' · '}
                      {item.title}
                    </span>
                    <span className="text-xs text-muted-foreground">{item.detail}</span>
                  </div>
                  {item.orderReference && (
                    <Link
                      href={`/tenant-admin/orders/${item.orderReference}`}
                      aria-label={`Mở đơn ${item.orderReference}`}
                      className={adminButtonSecondaryClassName}
                    >
                      Mở đơn
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
          {inboxTotal > inboxShown.length && (
            <Link
              href="/tenant-admin/payments?modal=giao-dich"
              className="text-sm underline underline-offset-2"
            >
              Xem tất cả {inboxTotal} giao dịch
            </Link>
          )}
        </section>

        {/* Configuration: rare, so it is a row + a button, not a form
            that is open by default. */}
        <section aria-labelledby="methods" className={adminPanelClassName}>
          <h3 id="methods" className={adminPanelTitleClassName}>
            Cách khách trả tiền
          </h3>
          <ul className="flex flex-col divide-y divide-border">
            <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-semibold">Thanh toán khi nhận hàng (COD)</span>
                <span className="text-xs text-muted-foreground">
                  Sẵn sàng, không cần cấu hình.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={cod?.enabled ? 'Đã bật' : 'Chưa bật'}
                  tone={cod?.enabled ? 'success' : 'neutral'}
                />
                <ActionForm
                  action={updateTenantPaymentMethodAction}
                  submitLabel={cod?.enabled ? 'Tắt' : 'Bật'}
                  submitAriaLabel={cod?.enabled ? 'Tắt thanh toán khi nhận hàng' : 'Bật thanh toán khi nhận hàng'}
                  successMessage={cod?.enabled ? 'Đã tắt COD.' : 'Đã bật COD.'}
                  className="inline-flex"
                >
                  <input type="hidden" name="method" value="cod" />
                  <input type="hidden" name="provider" value="cod" />
                  {/* Same enabled-checkbox semantics the old form used
                      (`formData.get('enabled') === 'on'`) — present only
                      to flip the CURRENT state to the opposite one. */}
                  {!cod?.enabled && <input type="hidden" name="enabled" value="on" />}
                </ActionForm>
              </div>
            </li>

            <li className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-semibold">Chuyển khoản ngân hàng</span>
                <span className="text-xs text-muted-foreground">
                  {isSepay
                    ? 'Tài khoản ảo SePay · tự động xác nhận'
                    : bankConfig?.bankName
                      ? `${bankConfig.bankName} · thủ công`
                      : 'Thủ công'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={bank?.enabled ? 'Đã bật' : 'Chưa bật'}
                  tone={bank?.enabled ? 'success' : 'neutral'}
                />
                <StatusBadge
                  status={
                    bankReady
                      ? 'Sẵn sàng'
                      : `Cần thiết lập: thiếu ${(isSepay ? ['UUID tài khoản SePay'] : missingManual).join(', ')}`
                  }
                  tone={bankReady ? 'success' : 'warning'}
                />
                <Link href="/tenant-admin/payments?modal=bank" className={adminButtonSecondaryClassName}>
                  Cấu hình
                </Link>
              </div>
            </li>

            <li className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-semibold">MoMo</span>
                <span className="text-xs text-muted-foreground">
                  Dùng chung thông tin MoMo của nền tảng — không cần nhập gì ở đây.
                </span>
                {/* No readiness badge here on purpose: MoMo's credentials
                    are platform-level environment variables, which this
                    page cannot read, so any Ready/Needs setup claim would
                    be a guess. */}
                <span className="text-xs text-muted-foreground">
                  Không hiện trạng thái sẵn sàng cho MoMo: việc này phụ thuộc thông tin cấp nền tảng mà
                  trang này không đọc được.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={momo?.enabled ? 'Đã bật' : 'Chưa bật'}
                  tone={momo?.enabled ? 'success' : 'neutral'}
                />
                <ActionForm
                  action={updateTenantPaymentMethodAction}
                  submitLabel={momo?.enabled ? 'Tắt' : 'Bật'}
                  submitAriaLabel={momo?.enabled ? 'Tắt MoMo' : 'Bật MoMo'}
                  successMessage={momo?.enabled ? 'Đã tắt MoMo.' : 'Đã bật MoMo.'}
                  className="inline-flex"
                >
                  <input type="hidden" name="method" value="momo" />
                  <input type="hidden" name="provider" value="momo" />
                  {!momo?.enabled && <input type="hidden" name="enabled" value="on" />}
                </ActionForm>
              </div>
            </li>
          </ul>
        </section>
      </div>

      {/* "Xem tất cả giao dịch" — the previous "Giao dịch" tab's whole
          section, unchanged, now inside a modal gated by ?modal=giao-dich
          instead of ?tab=giao-dich (see PaymentOperationsSection's own
          filter form and "Theo trạng thái" links, updated to match). */}
      {modal === 'giao-dich' && (
        <Modal title="Tất cả giao dịch" closeHref="/tenant-admin/payments" widthClassName="max-w-4xl">
          <PaymentOperationsSection
            tenantId={tenantId}
            searchParams={{
              provider: typeof params.provider === 'string' ? params.provider : undefined,
              category: typeof params.category === 'string' ? params.category : undefined,
              search: typeof params.search === 'string' ? params.search : undefined,
              review: typeof params.review === 'string' ? params.review : undefined,
              exception: typeof params.exception === 'string' ? params.exception : undefined,
              page: typeof params.page === 'string' ? params.page : undefined,
            }}
          />
        </Modal>
      )}

      {/* "Cấu hình" — the previous page's bank-transfer card, unchanged
          (same BankTransferForm, same fields, same ConfirmDialog on a
          provider switch), now opened on demand instead of always open. */}
      {modal === 'bank' && (
        <Modal title="Cấu hình chuyển khoản ngân hàng" closeHref="/tenant-admin/payments">
          <BankTransferForm
            action={updateTenantPaymentMethodAction}
            bankProvider={bankProvider}
            hasStoredBankConfig={hasStoredBankConfig}
          >
            <input type="hidden" name="method" value="bank_transfer" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="enabled" defaultChecked={bank?.enabled ?? false} />
              Đã bật
            </label>
            <label className={adminLabelClassName}>
              Phương thức đối soát
              <select name="provider" defaultValue={bankProvider} className={adminInputClassName}>
                <option value="bank_transfer_manual">Thủ công (tự xác nhận từng giao dịch)</option>
                <option value="bank_transfer_sepay_va">Tài khoản ảo SePay (tự động xác nhận)</option>
              </select>
              <span className="text-xs text-muted-foreground">
                Chỉ các trường của phương thức đang chọn bên dưới được lưu. Đổi phương thức sẽ thay
                toàn bộ cấu hình đã lưu bằng các trường của phương thức mới.
              </span>
            </label>

            <fieldset className="flex flex-col gap-3 border-t border-border pt-3">
              <legend className={adminEyebrowClassName}>Chuyển khoản thủ công</legend>
              {!isSepay && missingManual.length > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-500">
                  Cần thiết lập: thêm {missingManual.join(', ')} bên dưới. Cả ba đều bắt buộc trước khi
                  bật chuyển khoản thủ công.
                </p>
              )}
              <label className={adminLabelClassName}>
                Tên ngân hàng
                <input
                  name="bankName"
                  defaultValue={bankConfig?.bankName ?? ''}
                  placeholder="Vietcombank"
                  className={adminInputClassName}
                />
              </label>
              <label className={adminLabelClassName}>
                Số tài khoản
                <input
                  name="bankAccountNumber"
                  defaultValue={bankConfig?.accountNumber ?? ''}
                  placeholder="0123456789"
                  className={adminInputClassName}
                />
              </label>
              <label className={adminLabelClassName}>
                Chủ tài khoản
                <input
                  name="bankAccountHolder"
                  defaultValue={bankConfig?.accountHolder ?? ''}
                  placeholder="NGUYEN VAN A"
                  className={adminInputClassName}
                />
              </label>
            </fieldset>

            <fieldset className="flex flex-col gap-3 border-t border-border pt-3">
              <legend className={adminEyebrowClassName}>Tài khoản ảo SePay</legend>
              {isSepay && !bankConfig?.baUuid && (
                <p className="text-xs text-amber-700 dark:text-amber-500">
                  Cần thiết lập: thêm UUID tài khoản SePay bên dưới. Bắt buộc trước khi bật tài khoản
                  ảo SePay.
                </p>
              )}
              <label className={adminLabelClassName}>
                UUID tài khoản ngân hàng SePay
                <input
                  name="sepayBaUuid"
                  defaultValue={bankConfig?.baUuid ?? ''}
                  placeholder="Lấy từ trang quản trị SePay"
                  className={adminInputClassName}
                />
                <span className="text-xs text-muted-foreground">
                  Được tạo khi bạn đăng ký tài khoản ngân hàng với SePay — việc liên kết đó diễn ra
                  bên SePay, không phải ở đây.
                </span>
              </label>
            </fieldset>
          </BankTransferForm>
        </Modal>
      )}
    </div>
  );
}
