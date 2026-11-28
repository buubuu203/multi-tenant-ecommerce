import { listBanners } from '@/lib/banner-mutations';
import { ActionForm } from '@/components/ActionForm';
import { createBannerAction, updateBannerAction, deleteBannerAction } from '../actions';
import { ConfirmActionForm } from '@/components/ConfirmActionForm';
import { BannerImageUpload } from '../BannerImageUpload';
import {
  adminInputClassName,
  adminLabelClassName,
  adminPanelClassName,
  adminPanelFlushClassName,
  adminPanelTitleClassName,
  adminSubtleClassName,
} from '../styles';
import { StatusBadge } from '../StatusBadge';
import type { Dictionary } from '@/lib/i18n';

// QA round (2026-11-23): recommended ratio moved to 16:5 — this is still
// the ratio ImageCropModal forces on upload (canvas.height = outputWidth /
// aspectRatio), so following the recommendation gets a merchant a banner
// that fills BannerCarousel.tsx's frame edge-to-edge with no letterbox.
// It's a RECOMMENDATION, not a hard requirement: the frame itself (21:9,
// blurred backdrop + object-contain foreground) already displays ANY
// aspect ratio in full, never cropping — that's what lets older banners
// uploaded before this change (or at some other ratio) keep rendering
// correctly, just with soft blurred bars on the sides instead of filling
// edge-to-edge.
const BANNER_ASPECT_RATIO = 16 / 5;
const DESKTOP_OUTPUT_WIDTH = 2688;
const MOBILE_OUTPUT_WIDTH = 1344;

/**
 * The "Banner" tab inside Giao diện — board 10 + board 16.
 *
 * Moved here from the now-redirect-only /tenant-admin/banners route (see
 * that file). A separate set of Server Actions from the branding form
 * beside it (create/update/delete banner, not updateBrandingAction), so
 * unlike the other three Giao diện tabs this one is fetched and rendered
 * only while actually selected, rather than kept mounted and CSS-hidden.
 */
export async function BannersSection({ tenantId, dict }: { tenantId: string; dict: Dictionary }) {
  const banners = await listBanners(tenantId);

  // Board 32 review note: "Sort order thành kéo thả... Nếu chưa làm
  // được, giữ ô số nhưng cấm trùng." Drag-and-drop reorder would need a
  // new Server Action (ProductMediaGallery's own reorder action is
  // scoped to product media, not banners) — out of this revamp's UI-only
  // scope. The fallback the note itself offers is kept: the number field
  // stays, and a duplicate is flagged right on the rows that share it —
  // computed from data already fetched above, no new query.
  const sortOrderCounts = new Map<number, number>();
  for (const banner of banners) {
    sortOrderCounts.set(banner.sortOrder, (sortOrderCounts.get(banner.sortOrder) ?? 0) + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        Hiện dạng carousel ở đầu trang cửa hàng, thay cho banner chào mừng mặc định. Chỉ banner đang
        bật mới hiện, xếp theo thứ tự tăng dần. Ảnh là toàn bộ banner — không chèn chữ lên trên, nên
        hãy chọn ảnh tự nó đã rõ nghĩa.
      </p>
      <p className="text-sm text-muted-foreground">{dict.admin.bannerExistingImageNote}</p>

      {/* The one creating action on the page, kept collapsed so the
          banners a merchant already has stay the first thing read. */}
      <details className={`group ${adminPanelFlushClassName}`}>
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium marker:content-none">
          <span className="inline-flex items-center gap-1.5">
            <span className="text-muted-foreground transition-transform group-open:rotate-90">
              ›
            </span>
            Thêm banner
          </span>
        </summary>
        <ActionForm
          action={createBannerAction}
          submitLabel="Thêm banner"
          successMessage="Đã tạo banner."
          className="flex max-w-md flex-col gap-4 px-4 pb-4"
        >
          <BannerImageUpload
            fieldName="imageUrl"
            variant="desktop"
            aspectRatio={BANNER_ASPECT_RATIO}
            outputWidth={DESKTOP_OUTPUT_WIDTH}
            label="Ảnh desktop"
            helpText={dict.admin.bannerDesktopHelp}
            required
          />
          <BannerImageUpload
            fieldName="mobileImageUrl"
            variant="mobile"
            aspectRatio={BANNER_ASPECT_RATIO}
            outputWidth={MOBILE_OUTPUT_WIDTH}
            label="Ảnh mobile (không bắt buộc)"
            helpText={dict.admin.bannerMobileHelp}
            removable
          />
          <label className={adminLabelClassName}>
            Nhãn nút (không bắt buộc)
            <input name="ctaLabel" placeholder="Mua ngay" className={adminInputClassName} />
          </label>
          <label className={adminLabelClassName}>
            Liên kết (không bắt buộc)
            <input
              name="ctaUrl"
              placeholder="/products/abc123 hoặc https://..."
              className={adminInputClassName}
            />
          </label>
          <p className="text-xs text-muted-foreground">{dict.admin.bannerCtaHint}</p>
          <div className="flex items-end gap-4">
            <label className={`${adminLabelClassName} w-28`}>
              Thứ tự
              <input
                name="sortOrder"
                inputMode="numeric"
                defaultValue="0"
                className={adminInputClassName}
              />
            </label>
            <label className="flex items-center gap-2 pb-2 text-xs">
              <input type="checkbox" name="enabled" defaultChecked />
              Bật
            </label>
          </div>
        </ActionForm>
      </details>

      <div className="flex flex-col gap-3">
        {banners.map((banner) => (
          <details key={banner.id} className={`group ${adminPanelClassName}`}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 marker:content-none">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="text-muted-foreground transition-transform group-open:rotate-90">
                  ›
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element -- deliberate: no image-optimization infra, see ProductList.tsx */}
                <img src={banner.imageUrl} alt="" className="h-8 w-14 rounded object-cover" />
                <span className={adminPanelTitleClassName}>Banner</span>
              </span>
              <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                <StatusBadge
                  status={banner.enabled ? 'Đang bật' : 'Đã tắt'}
                  tone={banner.enabled ? 'success' : 'neutral'}
                />
                <span className="text-xs text-muted-foreground">Thứ tự {banner.sortOrder}</span>
                {(sortOrderCounts.get(banner.sortOrder) ?? 0) > 1 && (
                  <StatusBadge status="Trùng thứ tự với banner khác" tone="warning" />
                )}
              </span>
            </summary>

            <div className="mt-4 flex flex-col gap-4">
              <ActionForm
                action={updateBannerAction}
                submitLabel="Lưu"
                submitAriaLabel={`Lưu banner thứ tự ${banner.sortOrder}`}
                successMessage="Đã lưu banner."
                className="flex flex-col gap-4"
              >
                <input type="hidden" name="bannerId" value={banner.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <BannerImageUpload
                    fieldName="imageUrl"
                    variant="desktop"
                    aspectRatio={BANNER_ASPECT_RATIO}
                    outputWidth={DESKTOP_OUTPUT_WIDTH}
                    initialUrl={banner.imageUrl}
                    label="Ảnh desktop"
                    helpText={dict.admin.bannerDesktopHelp}
                    required
                  />
                  <BannerImageUpload
                    fieldName="mobileImageUrl"
                    variant="mobile"
                    aspectRatio={BANNER_ASPECT_RATIO}
                    outputWidth={MOBILE_OUTPUT_WIDTH}
                    initialUrl={banner.mobileImageUrl ?? undefined}
                    label="Ảnh mobile (không bắt buộc)"
                    helpText={dict.admin.bannerMobileHelp}
                    removable
                  />
                </div>
                <label className={adminLabelClassName}>
                  Nhãn nút (không bắt buộc)
                  <input
                    name="ctaLabel"
                    defaultValue={banner.ctaLabel ?? ''}
                    className={adminInputClassName}
                  />
                </label>
                <label className={adminLabelClassName}>
                  Liên kết (không bắt buộc)
                  <input
                    name="ctaUrl"
                    defaultValue={banner.ctaUrl ?? ''}
                    className={adminInputClassName}
                  />
                </label>
                <p className="text-xs text-muted-foreground">{dict.admin.bannerCtaHint}</p>
                <div className="flex items-end gap-4">
                  <label className={`${adminLabelClassName} w-28`}>
                    Thứ tự
                    <input
                      name="sortOrder"
                      inputMode="numeric"
                      defaultValue={String(banner.sortOrder)}
                      className={adminInputClassName}
                    />
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-xs">
                    <input type="checkbox" name="enabled" defaultChecked={banner.enabled} />
                    Bật
                  </label>
                </div>
                {(sortOrderCounts.get(banner.sortOrder) ?? 0) > 1 && (
                  <p className="text-xs text-amber-700 dark:text-amber-500">
                    Một banner khác cũng đang để thứ tự {banner.sortOrder} — thứ tự hiển thị giữa
                    hai banner này không chắc chắn. Đổi một trong hai sang số khác để rõ ràng.
                  </p>
                )}
              </ActionForm>
              <ConfirmActionForm
                action={deleteBannerAction}
                submitLabel="Xóa banner"
                successMessage="Đã xóa banner."
                confirmMessage="Xóa banner này? Ảnh của nó sẽ bị xóa khỏi kho lưu trữ và không thể hoàn tác."
                variant="danger"
                className="border-t border-border pt-3"
              >
                <input type="hidden" name="bannerId" value={banner.id} />
              </ConfirmActionForm>
            </div>
          </details>
        ))}
        {banners.length === 0 && (
          <div className={adminSubtleClassName}>
            <p className={adminPanelTitleClassName}>Chưa có banner nào</p>
            <p className="text-xs text-muted-foreground">
              Cửa hàng đang hiện banner chào mừng mặc định. Dùng &ldquo;Thêm banner&rdquo; ở trên để
              thay bằng ảnh của riêng bạn.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
