import { getScopedDb } from './db/tenant-db';

/**
 * "Thiết lập để mở bán" — board 11's 8-step checklist.
 *
 * Every step is derived from data the admin already has — no new DB field,
 * no new table, per ADMIN_INVENTORY.md's C1 note. Each step is a simple
 * existence/any-enabled check against a model this app already reads
 * elsewhere (Product, ProductMedia, TenantPaymentMethod,
 * TenantShippingMethod, Banner, Branding, PrivacyNoticeVersion) — nothing
 * here writes, and nothing here is itself a business rule (a store can
 * already accept orders at 0/8; this is a merchant-facing checklist, not a
 * gate).
 */
export type OnboardingStepId =
  | 'product_media'
  | 'payment_method'
  | 'shipping_method'
  | 'banner'
  | 'branding'
  | 'footer_contact'
  | 'privacy'
  | 'telegram';

export type OnboardingStep = {
  id: OnboardingStepId;
  label: string;
  done: boolean;
  href: string;
};

export type OnboardingChecklist = {
  steps: OnboardingStep[];
  doneCount: number;
  total: number;
  /** The first not-done step, in a sensible doing-order — null once 8/8. */
  next: OnboardingStep | null;
};

export async function getOnboardingChecklist(tenantId: string): Promise<OnboardingChecklist> {
  const db = getScopedDb(tenantId);

  const [
    productMediaCount,
    enabledPaymentMethodCount,
    enabledShippingMethodCount,
    bannerCount,
    branding,
    privacyNotice,
  ] = await Promise.all([
    db.productMedia.count({ where: { tenantId } }),
    db.tenantPaymentMethod.count({ where: { tenantId, enabled: true } }),
    db.tenantShippingMethod.count({ where: { tenantId, enabled: true } }),
    db.banner.count({ where: { tenantId } }),
    db.branding.findUnique({
      where: { tenantId },
      select: {
        storeName: true,
        logoUrl: true,
        faviconUrl: true,
        address: true,
        phone: true,
        contactEmail: true,
        telegramBotToken: true,
        telegramChatId: true,
      },
    }),
    db.privacyNoticeVersion.findFirst({ where: { tenantId }, select: { id: true } }),
  ]);

  const hasFooterContact = Boolean(
    branding?.address?.trim() || branding?.phone?.trim() || branding?.contactEmail?.trim(),
  );

  // Board 27, section 6 — the same 8-step list board 11 originally
  // specified, restated with one correction this pass makes: a single
  // "has at least one product with a photo" step (not two separate
  // product/product-media steps — in practice media can't exist without
  // a product, so the pair always completed together anyway), freeing a
  // slot for the 8th item board 27 adds: an explicit, clearly-optional
  // Telegram step, so the list matches what's actually checked here one
  // to one with what a merchant reads on screen.
  const steps: OnboardingStep[] = [
    {
      id: 'branding',
      label: 'Điền tên, logo và favicon cửa hàng',
      done: Boolean(
        branding?.storeName?.trim() || branding?.logoUrl?.trim() || branding?.faviconUrl?.trim(),
      ),
      href: '/tenant-admin/branding',
    },
    {
      id: 'banner',
      label: 'Thêm banner cho trang chủ',
      done: bannerCount > 0,
      href: '/tenant-admin/branding?tab=banner',
    },
    {
      id: 'footer_contact',
      label: 'Điền thông tin liên hệ ở chân trang',
      done: hasFooterContact,
      href: '/tenant-admin/branding?tab=chan-trang',
    },
    {
      id: 'product_media',
      label: 'Thêm ảnh cho ít nhất một sản phẩm',
      done: productMediaCount > 0,
      href: '/tenant-admin/catalog',
    },
    {
      id: 'shipping_method',
      label: 'Bật ít nhất một phương thức giao hàng',
      done: enabledShippingMethodCount > 0,
      href: '/tenant-admin/shipping',
    },
    {
      id: 'payment_method',
      label: 'Bật ít nhất một phương thức thanh toán',
      done: enabledPaymentMethodCount > 0,
      href: '/tenant-admin/payments',
    },
    {
      id: 'privacy',
      label: 'Công bố chính sách quyền riêng tư',
      done: Boolean(privacyNotice),
      href: '/tenant-admin/privacy',
    },
    {
      id: 'telegram',
      label: 'Bật thông báo đơn hàng qua Telegram (tùy chọn)',
      done: Boolean(branding?.telegramBotToken?.trim() && branding?.telegramChatId?.trim()),
      href: '/tenant-admin/branding?tab=thong-bao',
    },
  ];

  const doneCount = steps.filter((step) => step.done).length;
  return {
    steps,
    doneCount,
    total: steps.length,
    next: steps.find((step) => !step.done) ?? null,
  };
}
