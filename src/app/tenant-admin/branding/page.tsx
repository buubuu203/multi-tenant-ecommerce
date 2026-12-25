import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { getDictionary, getLocale } from '@/lib/i18n';
import { ActionForm } from '@/components/ActionForm';
import { updateBrandingAction } from '../actions';
import { TelegramTestButton } from '../TelegramTestButton';
import {
  adminInputClassName,
  adminLabelClassName,
  adminPageClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
} from '../styles';
import { AdminPageHeader } from '../AdminPageHeader';
import { AdminTabs } from '../AdminTabs';
import { BannersSection } from './BannersSection';
import { BrandIdentitySection } from './BrandIdentitySection';
import { resolveBranding } from '../../_storefront/resolve-branding';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Giao diện' };

const TAB_KEYS = ['thuong-hieu', 'banner', 'chan-trang', 'thong-bao'] as const;
type TabKey = (typeof TAB_KEYS)[number];

function resolveTab(value: string | string[] | undefined): TabKey {
  return (TAB_KEYS as readonly string[]).includes(value as string)
    ? (value as TabKey)
    : 'thuong-hieu';
}

/**
 * Board 10 + boards 15/16/32: "Giao diện" merges four previously separate
 * destinations into one page with four tabs —
 *  - Thương hiệu     (this page's original "Store identity" + assets)
 *  - Banner          (the old /tenant-admin/banners route — its own
 *                      Server Actions, so it is fetched only on this tab)
 *  - Chân trang và liên hệ (this page's original footer section)
 *  - Thông báo       (this page's original Telegram section)
 *
 * Thương hiệu / Chân trang / Thông báo all save through the SAME
 * updateBrandingAction transaction (unchanged — this revamp is UI only,
 * never business logic), so their fields stay mounted across every tab and
 * are only CSS-hidden when another tab is active. Unmounting them would
 * drop their values from the one shared form submit.
 */
export default async function BrandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tenantId, role } = await requireTenantAdmin();
  const isOwner = role === 'tenant_admin';
  const params = await searchParams;
  const tab = resolveTab(params.tab);

  const tabs = TAB_KEYS.filter((key) => key !== 'thong-bao' || isOwner).map((key) => ({
    key,
    label: {
      'thuong-hieu': 'Thương hiệu',
      banner: 'Banner',
      'chan-trang': 'Chân trang và liên hệ',
      'thong-bao': 'Thông báo',
    }[key],
    href: key === 'thuong-hieu' ? '/tenant-admin/branding' : `/tenant-admin/branding?tab=${key}`,
    active: tab === key,
  }));

  if (tab === 'banner') {
    const [dict] = await Promise.all([getDictionary(await getLocale())]);
    return (
      <div className={adminPageClassName}>
        <AdminPageHeader
          eyebrow="Thiết lập · Giao diện"
          title="Giao diện"
          description="Thương hiệu, banner, chân trang và thông báo của cửa hàng."
          helpSectionId="thuong-hieu"
        />
        <AdminTabs tabs={tabs} ariaLabel="Các mục trong Giao diện" />
        <BannersSection tenantId={tenantId} dict={dict} />
      </div>
    );
  }

  const db = getScopedDb(tenantId);
  const tenant = await db.tenant.findUnique({ where: { id: tenantId } });
  const branding = await db.branding.findUnique({ where: { tenantId } });
  // Same resolver the storefront itself uses, so the preview's colour
  // can never show something checkout and the buyer pages would not.
  const resolvedBranding = resolveBranding(tenant ?? { name: 'Store' }, branding);

  const hiddenUnless = (key: TabKey) => (tab === key ? '' : 'hidden');

  return (
    <div className={adminPageClassName}>
      <AdminPageHeader
        eyebrow="Thiết lập · Giao diện"
        title="Giao diện"
        description="Thương hiệu, banner, chân trang và thông báo của cửa hàng."
        helpSectionId="thuong-hieu"
      />
      <AdminTabs tabs={tabs} ariaLabel="Các mục trong Giao diện" />

      {/* Board 15/16 (StoreInfo): sticky save bar at the page level — safe
          here (unlike Catalog's per-product disclosures, board 17/18)
          because this form stays the ONE instance mounted across every
          non-Banner tab, never repeated in a list. */}
      <ActionForm
        action={updateBrandingAction}
        submitLabel="Lưu thương hiệu"
        successMessage="Đã lưu thương hiệu."
        className="flex max-w-6xl flex-col gap-4"
        stickyFooter
      >
        <div className={hiddenUnless('thuong-hieu')}>
          <BrandIdentitySection
            initialStoreName={branding?.storeName ?? ''}
            tenantNameFallback={tenant?.name ?? 'Store'}
            initialTagline={branding?.tagline ?? ''}
            initialOgDescription={branding?.ogDescription ?? ''}
            initialLogoUrl={branding?.logoUrl ?? ''}
            initialFaviconUrl={branding?.faviconUrl ?? ''}
            hasTokens={Boolean(branding?.designTokens)}
            primaryColor={resolvedBranding.primaryColor}
          />
        </div>

        <section
          aria-labelledby="brand-seasonal"
          className={`${adminPanelClassName} ${hiddenUnless('thuong-hieu')}`}
        >
          <h3 id="brand-seasonal" className={adminPanelTitleClassName}>
            Hiệu ứng theo mùa
          </h3>
          <p className="text-xs text-muted-foreground">
            Hiệu ứng hạt rơi trên storefront. &quot;Tự động&quot; chọn theo ngày: Noel → tuyết, Tết → tiền, Valentine → trái tim, Xuân → hoa anh đào.
          </p>
          <label className={adminLabelClassName}>
            Loại hiệu ứng
            <select
              name="seasonalEffect"
              defaultValue={branding?.seasonalEffect ?? 'auto'}
              className={adminInputClassName}
            >
              <option value="auto">Tự động (theo ngày)</option>
              <option value="snow">❄️ Tuyết rơi (Noel)</option>
              <option value="money">🧧 Tiền rơi (Tết)</option>
              <option value="hearts">💝 Trái tim (Valentine)</option>
              <option value="sakura">🌸 Hoa anh đào (Xuân)</option>
              <option value="confetti">🎉 Confetti (Lễ hội)</option>
              <option value="fireflies">✨ Đom đóm (Hè)</option>
              <option value="leaves">🍂 Lá rơi (Thu)</option>
              <option value="none">Tắt</option>
            </select>
          </label>
        </section>

        <section
          aria-labelledby="brand-announcement"
          className={`${adminPanelClassName} ${hiddenUnless('chan-trang')}`}
        >
          <h3 id="brand-announcement" className={adminPanelTitleClassName}>
            Thanh thông báo (Announcement Bar)
          </h3>
          <p className="text-xs text-muted-foreground">
            Hiển thị một dòng thông báo ngắn phía trên trang chủ — ví dụ: &quot;Miễn phí ship đơn từ 300k&quot;.
            Để trống để ẩn.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <label className={adminLabelClassName}>
              Nội dung thông báo
              <input
                name="announcementText"
                defaultValue={branding?.announcementText ?? ''}
                placeholder="VD: Miễn phí ship đơn từ 300k"
                maxLength={200}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Link (tùy chọn)
              <input
                name="announcementUrl"
                defaultValue={branding?.announcementUrl ?? ''}
                placeholder="VD: /products hoặc https://..."
                className={adminInputClassName}
              />
            </label>
          </div>
        </section>

        {/* Storefront footer (UI/UX revamp, Board 5): every field here is
            optional — the storefront footer shows each line only when
            it's filled in, never a placeholder, so leaving any of these
            blank is a normal, supported state, not a draft. */}
        <section
          aria-labelledby="brand-footer"
          className={`${adminPanelClassName} ${hiddenUnless('chan-trang')}`}
        >
          <h3 id="brand-footer" className={adminPanelTitleClassName}>
            Thông tin liên hệ ở chân trang
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <label className={adminLabelClassName}>
              Địa chỉ
              <input
                name="address"
                defaultValue={branding?.address ?? ''}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Điện thoại
              <input
                name="phone"
                defaultValue={branding?.phone ?? ''}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Email liên hệ
              <input
                name="contactEmail"
                type="email"
                defaultValue={branding?.contactEmail ?? ''}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Mã số kinh doanh
              <input
                name="businessId"
                defaultValue={branding?.businessId ?? ''}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Liên kết Facebook
              <input
                name="facebookUrl"
                defaultValue={branding?.facebookUrl ?? ''}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Liên kết Instagram
              <input
                name="instagramUrl"
                placeholder="https://www.instagram.com/..."
                defaultValue={branding?.instagramUrl ?? ''}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Liên kết TikTok Shop
              <input
                name="tiktokUrl"
                defaultValue={branding?.tiktokUrl ?? ''}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Liên kết Zalo
              <input
                name="zaloUrl"
                defaultValue={branding?.zaloUrl ?? ''}
                className={adminInputClassName}
              />
            </label>
          </div>
        </section>
        {/* Owner-only (2026-11-25, explicit request): a "tenant_staff"
            account never even sees this section exists, let alone its
            current values — not just a disabled field, which would still
            reveal whether Telegram is configured. Enforced again,
            independently, server-side in updateBrandingAction and
            sendTestTelegramNotificationAction — this hidden section is a
            UX courtesy, never the actual authorization boundary. */}
        {isOwner && (
        <section
          aria-labelledby="brand-telegram"
          className={`${adminPanelClassName} ${hiddenUnless('thong-bao')}`}
        >
          <h3 id="brand-telegram" className={adminPanelTitleClassName}>
            Thông báo đơn hàng mới (Telegram)
          </h3>
          <p className="text-xs text-muted-foreground">
            Nhận tin nhắn Telegram ngay khi có đơn hàng mới. Để trống cả hai ô để tắt tính năng này.
            Cách lấy thông tin: nhắn <code>/newbot</code> cho{' '}
            <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="underline">
              @BotFather
            </a>{' '}
            trên Telegram để tạo bot và lấy Bot Token, sau đó nhắn bất kỳ tin nào cho bot của bạn
            rồi mở <code>https://api.telegram.org/bot&lt;TOKEN&gt;/getUpdates</code> để lấy Chat ID.
          </p>
          <label className={adminLabelClassName}>
            Bot Token
            <input
              name="telegramBotToken"
              defaultValue={branding?.telegramBotToken ?? ''}
              placeholder="123456789:AAExampleTokenFromBotFather"
              autoComplete="off"
              className={adminInputClassName}
            />
          </label>
          <label className={adminLabelClassName}>
            Chat ID
            <input
              name="telegramChatId"
              defaultValue={branding?.telegramChatId ?? ''}
              placeholder="123456789"
              autoComplete="off"
              className={adminInputClassName}
            />
          </label>
          {branding?.telegramBotToken && branding?.telegramChatId && <TelegramTestButton />}
        </section>
        )}
      </ActionForm>
    </div>
  );
}
