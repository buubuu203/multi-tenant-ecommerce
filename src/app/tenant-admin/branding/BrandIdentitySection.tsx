'use client';

import { useState } from 'react';
import { BrandingUploadControls } from '../BrandingUploadControls';
import {
  adminInputClassName,
  adminLabelClassName,
  adminPanelClassName,
  adminPanelTitleClassName,
} from '../styles';

/**
 * The Thương hiệu tab's identity fields, plus a live "Xem trước cửa
 * hàng" card beside them (board 10, Admin-Branding).
 *
 * storeName, tagline and the logo are lifted into this one client
 * component so the preview can read them as the merchant types/uploads,
 * with no round trip — the fields themselves still submit through the
 * SAME ActionForm this is mounted inside (unchanged name="" attributes),
 * so nothing about what gets saved, or how, changes here.
 *
 * primaryColor has no input of its own yet (it only ever comes from an
 * uploaded design-tokens file or the Branding row itself — see
 * resolve-branding.ts), so the preview shows the value already in
 * effect rather than something typed.
 */
export function BrandIdentitySection({
  initialStoreName,
  tenantNameFallback,
  initialTagline,
  initialOgDescription,
  initialLogoUrl,
  initialFaviconUrl,
  hasTokens,
  primaryColor,
}: {
  initialStoreName: string;
  tenantNameFallback: string;
  initialTagline: string;
  initialOgDescription: string;
  initialLogoUrl: string;
  initialFaviconUrl: string;
  hasTokens: boolean;
  primaryColor: string;
}) {
  const [storeName, setStoreName] = useState(initialStoreName);
  const [tagline, setTagline] = useState(initialTagline);
  const [logoUrl, setLogoUrl] = useState(initialLogoUrl);
  const displayName = storeName.trim() || tenantNameFallback;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <div className="flex flex-col gap-4">
        <section aria-labelledby="brand-identity" className={adminPanelClassName}>
          <h3 id="brand-identity" className={adminPanelTitleClassName}>
            Nhận diện cửa hàng
          </h3>
          <label className={adminLabelClassName}>
            Tên cửa hàng
            <input
              name="storeName"
              value={storeName}
              onChange={(event) => setStoreName(event.target.value)}
              placeholder={tenantNameFallback}
              className={adminInputClassName}
            />
          </label>
          <label className={adminLabelClassName}>
            Khẩu hiệu (không bắt buộc)
            <input
              name="tagline"
              value={tagline}
              onChange={(event) => setTagline(event.target.value)}
              placeholder="Một dòng ngắn hiện dưới tên cửa hàng ở chân trang"
              className={adminInputClassName}
            />
          </label>
          <label className={adminLabelClassName}>
            Mô tả SEO / chia sẻ mạng xã hội (không bắt buộc)
            <textarea
              name="ogDescription"
              defaultValue={initialOgDescription}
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
            initialLogoUrl={initialLogoUrl}
            initialFaviconUrl={initialFaviconUrl}
            hasTokens={hasTokens}
            onLogoUrlChange={setLogoUrl}
          />
        </section>
      </div>

      {/* Sticky on desktop, plain flow below lg — same reasoning as the
          orders list's old detail panel: stays in view while the form
          beside it scrolls. */}
      <aside className="lg:sticky lg:top-20">
        <section aria-labelledby="brand-preview" className={adminPanelClassName}>
          <h3 id="brand-preview" className={adminPanelTitleClassName}>
            Xem trước cửa hàng
          </h3>
          <div className="overflow-hidden rounded-xl border border-border">
            <div
              aria-hidden="true"
              style={{ height: 6, backgroundColor: primaryColor }}
            />
            <div className="flex items-center gap-3 p-4">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- live preview of an admin-pasted/uploaded URL, not a storefront asset
                <img
                  src={logoUrl}
                  alt=""
                  className="h-10 w-10 flex-none rounded object-contain"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-sm font-semibold text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  {displayName.trim().charAt(0).toUpperCase() || '?'}
                </span>
              )}
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{displayName}</span>
                {tagline.trim() && (
                  <span className="truncate text-xs text-muted-foreground">{tagline}</span>
                )}
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Cập nhật ngay khi bạn gõ hoặc đổi logo ở bên trái — khách chỉ thấy thay đổi này sau khi
            bạn bấm &ldquo;Lưu thương hiệu&rdquo;.
          </p>
        </section>
      </aside>
    </div>
  );
}
