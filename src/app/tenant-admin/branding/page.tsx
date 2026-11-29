import type { Metadata } from 'next';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { getDictionary, getLocale } from '@/lib/i18n';
import { ActionForm } from '@/components/ActionForm';
import { updateBrandingAction } from '../actions';
import { BrandingUploadControls } from '../BrandingUploadControls';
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
  const { tenantId } = await requireTenantAdmin();
  const params = await searchParams;
  const tab = resolveTab(params.tab);

  const tabs = TAB_KEYS.map((key) => ({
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
        className="flex max-w-5xl flex-col gap-4"
        stickyFooter
      >
        <div className={`flex flex-col gap-4 ${hiddenUnless('thuong-hieu')}`}>
          <section aria-labelledby="brand-identity" className={adminPanelClassName}>
            <h3 id="brand-identity" className={adminPanelTitleClassName}>
              Nhận diện cửa hàng
            </h3>
            <label className={adminLabelClassName}>
              Tên cửa hàng
              <input
                name="storeName"
                defaultValue={branding?.storeName ?? ''}
                placeholder={tenant?.name}
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Khẩu hiệu (không bắt buộc)
              <input
                name="tagline"
                defaultValue={branding?.tagline ?? ''}
                placeholder="Một dòng ngắn hiện dưới tên cửa hàng ở chân trang"
                className={adminInputClassName}
              />
            </label>
            <label className={adminLabelClassName}>
              Mô tả SEO / chia sẻ mạng xã hội (không bắt buộc)
              <textarea
                name="ogDescription"
                defaultValue={branding?.ogDescription ?? ''}
                placeholder="Một câu dài hơn cho kết quả tìm kiếm Google và bản xem trước liên kết trên Facebook/Zalo — để trống thì dùng khẩu hiệu ở trên"
                rows={2}
                className={adminInputClassName}
              />
              <span className="text-xs text-muted-foreground">
                Hiện trên Google và bản xem trước liên kết (Facebook, Zalo, Messenger). Khẩu hiệu ở
                trên giữ ngắn gọn cho chân trang và tiêu đề thẻ chia sẻ; ô này có thể là một câu đầy
                đủ.
              </span>
            </label>
          </section>
          <section aria-labelledby="brand-assets" className={adminPanelClassName}>
            <h3 id="brand-assets" className={adminPanelTitleClassName}>
              Logo, favicon và design tokens
            </h3>
            <BrandingUploadControls
              initialLogoUrl={branding?.logoUrl ?? ''}
              initialFaviconUrl={branding?.faviconUrl ?? ''}
              hasTokens={Boolean(branding?.designTokens)}
            />
          </section>
        </div>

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
      </ActionForm>
    </div>
  );
}
