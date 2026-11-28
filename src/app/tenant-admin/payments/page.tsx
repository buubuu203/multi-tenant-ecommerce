import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { isProviderConfigured } from '@/lib/payments/payment-service';
import { countPaymentsNeedingReview } from '@/lib/payment-reconciliation';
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
} from '../styles';
import { AdminPageHeader } from '../AdminPageHeader';
import { StatusBadge } from '../StatusBadge';
import { PageGuide } from '../PageGuide';
import { HELP_SECTIONS } from '../help/help-content';
import { AdminTabs } from '../AdminTabs';
import { PaymentOperationsSection } from './PaymentOperationsSection';
import { BankTransferForm } from './BankTransferForm';

const paymentsGuide = HELP_SECTIONS.find((section) => section.id === 'thanh-toan')!;

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Thanh toán' };

type BankConfig = {
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  baUuid?: string;
};

/**
 * Board 10: "Phương thức" (this page's original content) and "Giao dịch"
 * (the old /tenant-admin/payment-operations route) are now tabs of one
 * section, and /tenant-admin/bank-transfer redirects to the "Phương thức"
 * tab's existing Bank transfer card (#pm-bank) rather than duplicating a
 * second summary of the same two fields.
 */
export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tenantId } = await requireTenantAdmin();
  const params = await searchParams;
  const tab = typeof params.tab === 'string' ? params.tab : '';

  // Board 29: the "Giao dịch" tab names its own needs-review count right
  // in the label ("Giao dịch · cần xem 2"), so a merchant can see there is
  // something to do without switching tabs first.
  const needsReviewCount = await countPaymentsNeedingReview(tenantId);

  const tabs = [
    {
      key: 'phuong-thuc',
      label: 'Phương thức',
      href: '/tenant-admin/payments',
      active: tab !== 'giao-dich',
    },
    {
      key: 'giao-dich',
      label: needsReviewCount > 0 ? `Giao dịch · cần xem ${needsReviewCount}` : 'Giao dịch',
      href: '/tenant-admin/payments?tab=giao-dich',
      active: tab === 'giao-dich',
    },
  ] as const;

  if (tab === 'giao-dich') {
    return (
      <div className={adminPageClassName}>
        <AdminPageHeader
          eyebrow="Thiết lập · Thanh toán"
          title="Thanh toán"
          description="Một phương thức chỉ hiện ở trang thanh toán khi vừa được bật vừa cấu hình đầy đủ."
          helpSectionId="van-hanh-thanh-toan"
        />
        <AdminTabs tabs={tabs} ariaLabel="Chế độ xem thanh toán" />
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
      </div>
    );
  }

  const db = getScopedDb(tenantId);
  // Step 51: one row per PaymentMethod at most, keyed by method — see
  // TenantPaymentMethod.@@unique([tenantId, method]).
  const tenantPaymentMethods = await db.tenantPaymentMethod.findMany({ where: { tenantId } });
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
  // second copy of the rule here — so this badge can never claim a method
  // is usable when checkout would reject it, or vice versa.
  const bankReady = isProviderConfigured(
    bankProvider,
    (bankConfig ?? null) as Record<string, unknown> | null,
  );

  // Switching provider replaces the stored config with the new provider's
  // fields (see updateTenantPaymentMethod) — so anything already saved for
  // the current provider is lost. Confirm only when there is genuinely
  // something to lose: any non-empty stored value, not just a complete one,
  // since a half-filled config is still work a merchant would have to redo.
  const hasStoredBankConfig = Object.values(bankConfig ?? {}).some(
    (value) => typeof value === 'string' && value.trim() !== '',
  );

  // Which specific manual fields are missing, so the helper text can name
  // them instead of saying "incomplete".
  const missingManual = [
    !bankConfig?.bankName && 'tên ngân hàng',
    !bankConfig?.accountNumber && 'số tài khoản',
    !bankConfig?.accountHolder && 'chủ tài khoản',
  ].filter((v): v is string => typeof v === 'string');

  return (
    <div className={adminPageClassName}>
      {/* Lead description carries only the rule that decides whether a
          customer can pay at all; the per-provider detail lives beside the
          fields it governs, which is what keeps the first control high on
          a 375px screen. */}
      <AdminPageHeader
        eyebrow="Thiết lập · Thanh toán"
        title="Thanh toán"
        description="Một phương thức chỉ hiện ở trang thanh toán khi vừa được bật vừa cấu hình đầy đủ."
        helpSectionId="thanh-toan"
      />

      <PageGuide pageId="thanh-toan" use={paymentsGuide.use} notUse={paymentsGuide.notUse} />

      <AdminTabs tabs={tabs} ariaLabel="Chế độ xem thanh toán" />

      {/* Cash on delivery — no configuration, just enable/disable. */}
      <section aria-labelledby="pm-cod" className={adminPanelClassName}>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 id="pm-cod" className={adminPanelTitleClassName}>
              Thanh toán khi nhận hàng (COD)
            </h3>
            <p className="text-xs text-muted-foreground">
              Khách trả tiền cho người giao. Không cần cấu hình gì thêm — bật là dùng được ngay.
            </p>
          </div>
          <span className="flex flex-wrap items-center gap-1.5">
            {/* "Đã bật" tách khỏi "Sẵn sàng": COD không cần cấu hình nên
                hai câu hỏi trùng nhau ở đây, nhưng vẫn hiện cả hai để
                nhất quán với Chuyển khoản bên dưới (nơi chúng khác nhau
                thật). */}
            <StatusBadge
              status={cod?.enabled ? 'Đã bật' : 'Chưa bật'}
              tone={cod?.enabled ? 'success' : 'neutral'}
            />
            <StatusBadge status="Sẵn sàng" tone="success" />
          </span>
        </div>
        <ActionForm
          action={updateTenantPaymentMethodAction}
          submitLabel="Lưu COD"
          successMessage="Đã lưu cấu hình COD."
          className="max-w-md"
        >
          <input type="hidden" name="method" value="cod" />
          <input type="hidden" name="provider" value="cod" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="enabled" defaultChecked={cod?.enabled ?? false} />
            Đã bật
          </label>
        </ActionForm>
      </section>

      {/* Bank transfer — two possible providers behind the same
        customer-facing method; manual requires bank details, SePay VA
        requires a registered bank-account UUID (set up with SePay
        directly — that account linking happens outside this app). */}
      <section aria-labelledby="pm-bank" className={adminPanelClassName}>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 id="pm-bank" className={adminPanelTitleClassName}>
              Chuyển khoản ngân hàng
            </h3>
            <p className="text-xs text-muted-foreground">
              {isSepay
                ? 'Tài khoản ảo SePay — tự động xác nhận qua webhook của SePay.'
                : 'Thủ công — bạn tự xác nhận từng giao dịch trên trang chi tiết đơn.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {/* "Đã bật" tách khỏi "Sẵn sàng/Cần thiết lập" — board 29: một
                phương thức có thể đang bật mà vẫn thiếu trường checkout
                cần. Khi chưa sẵn sàng, chip tự nêu thiếu gì thay vì chỉ
                nói chung chung. */}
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
            <StatusBadge status={isSepay ? 'SePay' : 'Thủ công'} tone="info" />
          </div>
        </div>
        <BankTransferForm
          action={updateTenantPaymentMethodAction}
          bankProvider={bankProvider}
          hasStoredBankConfig={hasStoredBankConfig}
          className="max-w-md"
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
            {/* Existing save behaviour, stated rather than changed: the
                action writes config for the SELECTED provider only, so the
                other group's values are not kept. A merchant who switches
                provider should know that before pressing Save, not after. */}
            <span className="text-xs text-muted-foreground">
              Chỉ các trường của phương thức đang chọn bên dưới được lưu. Đổi phương thức sẽ thay
              toàn bộ cấu hình đã lưu bằng các trường của phương thức mới.
            </span>
          </label>

          {/* Two providers, two labelled groups, divided by a hairline —
              rather than five flat fields whose "(manual)" and "(SePay VA)"
              suffixes were the only clue about which ones mattered. */}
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
      </section>

      {/* MoMo — platform-level credentials (env vars), no per-tenant
        config to enter; enabling it here just opts this tenant into
        the shared platform MoMo integration once it's configured. */}
      <section aria-labelledby="pm-momo" className={adminPanelClassName}>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 id="pm-momo" className={adminPanelTitleClassName}>
              MoMo
            </h3>
            <p className="text-xs text-muted-foreground">
              Dùng chung thông tin MoMo của nền tảng — không cần nhập gì ở đây.
            </p>
          </div>
          <StatusBadge
            status={momo?.enabled ? 'Đã bật' : 'Chưa bật'}
            tone={momo?.enabled ? 'success' : 'neutral'}
          />
        </div>
        <ActionForm
          action={updateTenantPaymentMethodAction}
          submitLabel="Lưu MoMo"
          successMessage="Đã lưu cấu hình MoMo."
          className="max-w-md"
        >
          <input type="hidden" name="method" value="momo" />
          <input type="hidden" name="provider" value="momo" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="enabled" defaultChecked={momo?.enabled ?? false} />
            Đã bật
          </label>
          {/* No readiness badge here on purpose: MoMo's credentials are
              platform-level environment variables, which this page cannot
              read, so any Ready/Needs setup claim would be a guess. */}
          <p className={adminHelpTextClassName}>
            Không hiện trạng thái sẵn sàng cho MoMo: việc này phụ thuộc thông tin cấp nền tảng mà
            trang này không đọc được. Nếu MoMo lỗi lúc thanh toán dù đang bật, cần người quản trị nền
            tảng kiểm tra.
          </p>
        </ActionForm>
      </section>
    </div>
  );
}
