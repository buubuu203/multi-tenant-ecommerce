'use server';

import { revalidatePath } from 'next/cache';
import {
  csvFingerprint,
  toPreview,
  type ImportPreview,
  type ImportOutcomeView,
} from '@/lib/product-csv-preview';
import { planProductCsv, applyProductCsv } from '@/lib/product-csv-apply';
import { redirect } from 'next/navigation';
import { requireTenantAdmin } from '@/lib/auth/require-tenant-admin';
import { getScopedDb } from '@/lib/db/tenant-db';
import { getDictionary, getLocale } from '@/lib/i18n';
import { sendTelegramMessage } from '@/lib/notifications/telegram';
import {
  updateBranding,
  updateBrandingLogoUrl,
  updateBrandingFaviconUrl,
  updateDesignTokens,
} from '@/lib/branding-mutations';
import { createProduct, updateProduct, deleteProduct, deleteProducts } from '@/lib/product-mutations';
import {
  createProductCategory,
  deleteProductCategory,
  updateProductCategory,
} from '@/lib/product-category-mutations';
import {
  uploadProductMediaFile,
  deleteProductMediaFile,
  uploadBrandingLogoFile,
  uploadBrandingFaviconFile,
  deleteBrandingLogoFile,
  buildProductMediaPathname,
  type MediaKind,
} from '@/lib/blob-storage';
import { DESIGN_TOKEN_FILE_MAX_BYTES, parseDesignTokens } from '@/lib/design-tokens';
import {
  addProductMedia,
  removeProductMedia,
  reorderProductMedia,
} from '@/lib/product-media-mutations';

import { createVariantOption } from '@/lib/variant-option-mutations';
import {
  createVariantOptionValue,
  deleteVariantOptionValue,
} from '@/lib/variant-option-value-mutations';
import { createProductOption, deleteProductOption } from '@/lib/product-option-mutations';
import { generateProductVariants, type GenerationResult } from '@/lib/variant-generation';
import { updateProductVariant } from '@/lib/product-variant-mutations';
import { updateOrderStatus } from '@/lib/order-mutations';
import {
  anonymizeCustomer,
  parseRequestReceivedDate,
  publishPrivacyNotice,
  type PrivacyActionResult,
} from '@/lib/privacy-mutations';
import {
  adjustInventoryOnHand,
  InventoryError,
  setInventoryOnHandInTx,
} from '@/lib/inventory-mutations';
import { updateTenantPaymentMethod } from '@/lib/tenant-payment-mutations';
import { markManualPaymentReceived } from '@/lib/payments/payment-service';
import {
  createShippingMethod,
  updateShippingMethod,
  deleteShippingMethod,
} from '@/lib/shipping-mutations';
import { createBanner, updateBanner, deleteBanner, type BannerInput } from '@/lib/banner-mutations';
import { deleteBannerImageFile } from '@/lib/blob-storage';
import {
  upsertProductDiscount,
  deleteProductDiscount,
  type DiscountInput,
} from '@/lib/discount-mutations';
import type { PaymentMethod, PaymentProviderType } from '@/generated/prisma/client';
import type { ActionResult } from '@/lib/action-result';
import type { Dictionary } from '@/lib/i18n/dictionaries';

function localizePrivacyResult<T>(
  result: PrivacyActionResult<T>,
  messages: Dictionary['privacy']['errors'],
): ActionResult<T> {
  if (result.success) return result;
  return { success: false, error: messages[result.error] };
}

// Independently re-checks auth + authorization before touching the
// database — the tenant-admin/layout.tsx gate is not treated as
// sufficient on its own (same rule as Platform Admin's mutations).
//
// tenantId is NEVER read from formData here — the only tenant identity
// this action ever uses is the trusted value requireTenantAdmin() itself
// verifies (Clerk metadata role + tenantId matched against the
// hostname-resolved tenant). There is no field for a client to tamper
// with, by construction.
export async function updateBrandingAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId, role } = await requireTenantAdmin();
  // Telegram credentials are owner-only (2026-11-25, explicit request):
  // a "tenant_staff" submission simply never carries these fields into
  // the mutation at all, rather than being rejected outright — every
  // OTHER branding field (name, logo, footer...) still saves normally
  // for staff. updateBranding()'s own `undefined` field = "leave
  // unchanged" semantics means omitting them here can never blank out
  // whatever the owner already configured.
  const isOwner = role === 'tenant_admin';

  const result = await updateBranding(tenantId, {
    storeName: String(formData.get('storeName') ?? ''),
    tagline: String(formData.get('tagline') ?? ''),
    ogDescription: String(formData.get('ogDescription') ?? ''),
    logoUrl: String(formData.get('logoUrl') ?? ''),
    faviconUrl: String(formData.get('faviconUrl') ?? ''),
    address: String(formData.get('address') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    contactEmail: String(formData.get('contactEmail') ?? ''),
    businessId: String(formData.get('businessId') ?? ''),
    facebookUrl: String(formData.get('facebookUrl') ?? ''),
    tiktokUrl: String(formData.get('tiktokUrl') ?? ''),
    zaloUrl: String(formData.get('zaloUrl') ?? ''),
    instagramUrl: String(formData.get('instagramUrl') ?? ''),
    announcementText: String(formData.get('announcementText') ?? ''),
    announcementUrl: String(formData.get('announcementUrl') ?? ''),
    seasonalEffect: String(formData.get('seasonalEffect') ?? ''),
    ...(isOwner
      ? {
          telegramBotToken: String(formData.get('telegramBotToken') ?? ''),
          telegramChatId: String(formData.get('telegramChatId') ?? ''),
        }
      : {}),
  });

  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

/**
 * Sends a one-off test message to whatever Telegram bot token + chat id
 * is CURRENTLY SAVED for this tenant (never values straight off the
 * form — an admin must Save first, then Test, so this always verifies
 * what's actually live rather than an unsaved draft). Lets an admin
 * confirm their bot/chat id setup works without waiting for a real order.
 *
 * Owner-only, same posture as the Telegram fields in updateBrandingAction
 * above — a "tenant_staff" account cannot see, change or probe the
 * configured bot/chat id at all.
 */
export async function sendTestTelegramNotificationAction(): Promise<ActionResult> {
  const { tenantId, role } = await requireTenantAdmin();
  if (role !== 'tenant_admin') {
    return { success: false, error: 'Chỉ chủ cửa hàng mới có thể gửi thử thông báo Telegram.' };
  }
  const branding = await getScopedDb(tenantId).branding.findUnique({
    where: { tenantId },
    select: { storeName: true, telegramBotToken: true, telegramChatId: true },
  });
  if (!branding?.telegramBotToken || !branding?.telegramChatId) {
    return {
      success: false,
      error: 'Vui lòng lưu Bot Token và Chat ID trước khi gửi thử.',
    };
  }
  const result = await sendTelegramMessage(
    branding.telegramBotToken,
    branding.telegramChatId,
    `✅ Kết nối Telegram thành công cho <b>${branding.storeName ?? 'cửa hàng'}</b>. Bạn sẽ nhận được thông báo ở đây mỗi khi có đơn hàng mới.`,
  );
  if (!result.success) {
    return { success: false, error: result.error };
  }
  return { success: true, data: undefined };
}

export async function publishPrivacyNoticeAction(
  _prevState: ActionResult<{ version: number }> | null,
  formData: FormData,
): Promise<ActionResult<{ version: number }>> {
  const { tenantId, userId } = await requireTenantAdmin();
  const dict = await getDictionary(await getLocale());
  if (!userId) {
    return { success: false, error: dict.privacy.errors.adminIdentityInvalid };
  }

  const result = await publishPrivacyNotice(tenantId, userId, {
    controllerName: String(formData.get('controllerName') ?? ''),
    contactEmail: String(formData.get('contactEmail') ?? ''),
    noticeTextVi: String(formData.get('noticeTextVi') ?? ''),
    noticeTextEn: String(formData.get('noticeTextEn') ?? ''),
  });
  if (result.success) revalidatePath('/tenant-admin', 'layout');
  return localizePrivacyResult(result, dict.privacy.errors);
}

export async function anonymizeCustomerAction(
  _prevState: ActionResult<{ affectedOrderCount: number }> | null,
  formData: FormData,
): Promise<ActionResult<{ affectedOrderCount: number }>> {
  const { tenantId, userId } = await requireTenantAdmin();
  const dict = await getDictionary(await getLocale());
  if (!userId) {
    return { success: false, error: dict.privacy.errors.adminIdentityInvalid };
  }
  if (formData.get('confirmPrivacyRequest') !== 'on') {
    return {
      success: false,
      error: dict.privacy.errors.confirmationRequired,
    };
  }

  const received = parseRequestReceivedDate(String(formData.get('requestReceivedAt') ?? ''));
  if (!received.success) {
    return { success: false, error: dict.privacy.errors[received.error] };
  }

  const result = await anonymizeCustomer(
    tenantId,
    String(formData.get('customerId') ?? ''),
    userId,
    received.data,
  );
  if (result.success) revalidatePath('/tenant-admin', 'layout');
  return localizePrivacyResult(result, dict.privacy.errors);
}

export async function uploadBrandingLogoAction(
  formData: FormData,
): Promise<ActionResult<{ url: string }>> {
  const { tenantId } = await requireTenantAdmin();
  const file = formData.get('file');
  if (!(file instanceof File)) return { success: false, error: 'Chưa chọn file logo.' };

  const result = await uploadBrandingLogoFile(tenantId, file);
  if ('error' in result) return { success: false, error: result.error };
  const saved = await updateBrandingLogoUrl(tenantId, result.url);
  if (!saved.success) {
    try {
      await deleteBrandingLogoFile(tenantId, result.url);
    } catch (error) {
      console.error('uploadBrandingLogoAction: orphaned blob cleanup failed:', error);
    }
    return saved as ActionResult<{ url: string }>;
  }
  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: result };
}

export async function uploadBrandingFaviconAction(
  formData: FormData,
): Promise<ActionResult<{ url: string }>> {
  const { tenantId } = await requireTenantAdmin();
  const file = formData.get('file');
  if (!(file instanceof File)) return { success: false, error: 'Chưa chọn file favicon.' };

  const result = await uploadBrandingFaviconFile(tenantId, file);
  if ('error' in result) return { success: false, error: result.error };
  const saved = await updateBrandingFaviconUrl(tenantId, result.url);
  if (!saved.success) return saved as ActionResult<{ url: string }>;
  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: result };
}

export async function uploadDesignTokensAction(formData: FormData): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const file = formData.get('file');
  if (!(file instanceof File)) return { success: false, error: 'Chưa chọn file design token.' };
  if (!file.name.toLowerCase().endsWith('.md')) {
    return { success: false, error: 'Vui lòng tải lên file Markdown (.md) chứa design token.' };
  }
  if (file.size > DESIGN_TOKEN_FILE_MAX_BYTES) {
    return { success: false, error: 'File design token phải nhỏ hơn 1MB.' };
  }

  const parsed = parseDesignTokens(await file.text());
  if (!parsed.config)
    return { success: false, error: parsed.error ?? 'Không tìm thấy design token hợp lệ.' };

  const result = await updateDesignTokens(tenantId, parsed.config);
  if (result.success) revalidatePath('/tenant-admin', 'layout');
  return result;
}

// Same rule as updateBrandingAction: independently re-checks auth +
// authorization; tenantId is NEVER read from formData — only productId
// (which product) comes from the client, never which tenant.
export async function createProductAction(
  _prevState: ActionResult<{ productId: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ productId: string }>> {
  const { tenantId } = await requireTenantAdmin();

  // Step 50: at least one media item is required for a manually-created
  // product (CSV import remains media-optional — see product-csv.ts,
  // unchanged — createProduct() itself never enforces this, only this
  // manual-form action does).
  let media: { url: string; type: MediaKind }[];
  try {
    media = JSON.parse(String(formData.get('media') ?? '[]'));
  } catch {
    return { success: false, error: 'Dữ liệu media không hợp lệ.' };
  }
  if (media.length === 0) {
    return { success: false, error: 'Cần ít nhất một ảnh hoặc video sản phẩm.' };
  }

  const result = await createProduct(tenantId, {
    name: String(formData.get('name') ?? ''),
    price: String(formData.get('price') ?? ''),
    weightGrams: String(formData.get('weightGrams') ?? ''),
    status: String(formData.get('status') ?? ''),
    description: String(formData.get('description') ?? ''),
    categoryId: String(formData.get('categoryId') ?? ''),
    media,
  });

  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
    // Add Product now lives on its own page (/tenant-admin/products/new)
    // rather than inline on the dashboard — redirect back to the Catalog
    // tab (where the product list now lives, see Phase 1's route split)
    // on success, same as the old inline form's implicit "stay on the
    // page with the product list" behavior.
    redirect('/tenant-admin/catalog');
  } else {
    // The media files named in `media` were already uploaded to Blob by
    // earlier uploadProductMediaAction calls (before this form was ever
    // submitted) — if the product itself fails to create (validation
    // error, variant generation failure, etc.), no ProductMedia row ever
    // gets created to reference them, so they'd otherwise be orphaned
    // forever. Best-effort: a failed cleanup here must not mask the real
    // error being returned to the caller.
    for (const item of media) {
      try {
        await deleteProductMediaFile(tenantId, item.url);
      } catch (e) {
        console.error('createProductAction: orphaned blob cleanup failed:', e);
      }
    }
  }
  return result;
}

// Step 50: uploads exactly one file to this tenant's Vercel Blob
// namespace. Called imperatively from the client (not via a <form
// action=...> submit) as soon as a file is selected, so the Tenant Admin
// UI can show per-file upload progress before the product itself is
// created. Returns only the resulting public URL + classified type —
// never any storage credential, which never reaches the browser at all.
export async function uploadProductMediaAction(
  formData: FormData,
): Promise<ActionResult<{ url: string; type: MediaKind }>> {
  const { tenantId } = await requireTenantAdmin();

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return { success: false, error: 'Chưa chọn file.' };
  }

  const result = await uploadProductMediaFile(tenantId, file);
  if ('error' in result) {
    return { success: false, error: result.error };
  }
  return { success: true, data: result };
}

// Mints the pathname a video client-upload will use, WITHOUT handling any
// file bytes — those go straight from the browser to Vercel Blob (see
// product-media/upload-video/route.ts), never through this server. The
// pathname still has to embed the authenticated tenantId (the same
// convention every other product-media blob uses — see
// buildProductMediaPathname()'s own comment), and requireTenantAdmin() is
// the only trustworthy source for that id, so the client asks for one
// here rather than constructing it itself.
export async function createProductVideoPathnameAction(
  fileName: string,
): Promise<ActionResult<{ pathname: string }>> {
  const { tenantId } = await requireTenantAdmin();
  return { success: true, data: { pathname: buildProductMediaPathname(tenantId, fileName) } };
}

// Cleans up a file the admin uploaded but then removed from the gallery
// before submitting the "Add product" form — otherwise it would be an
// orphaned blob with no ProductMedia row ever pointing at it. Best-effort:
// deleteProductMediaFile() already scopes by tenantId in the blob path.
export async function deleteUploadedProductMediaAction(formData: FormData): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const url = String(formData.get('url') ?? '');
  if (!url) {
    return { success: false, error: 'Không có URL.' };
  }
  try {
    await deleteProductMediaFile(tenantId, url);
  } catch (e) {
    console.error('deleteUploadedProductMediaAction: blob delete failed:', e);
  }
  return { success: true, data: undefined };
}

// --- Product media on an EXISTING product (edit-time) -------------------
// Same rule as every action in this file: tenantId comes exclusively from
// requireTenantAdmin(); productId/mediaId are the only client-supplied
// identifiers, and product-media-mutations.ts independently re-verifies
// tenant ownership of both the product and the media row before writing
// anything.

export async function addProductMediaAction(
  formData: FormData,
): Promise<ActionResult<{ ids: string[] }>> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  let media: { url: string; type: MediaKind }[];
  try {
    media = JSON.parse(String(formData.get('media') ?? '[]'));
  } catch {
    return { success: false, error: 'Dữ liệu media không hợp lệ.' };
  }
  const result = await addProductMedia(tenantId, productId, media);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  } else {
    // Same orphaned-blob concern as createProductAction above: `media`
    // was already uploaded to Blob before this call (imperatively, per
    // file, from ProductMediaGallery) — if addProductMedia rejects it
    // (limit exceeded, product not found), no ProductMedia row exists to
    // reference it, so it must be cleaned up here instead.
    for (const item of media) {
      try {
        await deleteProductMediaFile(tenantId, item.url);
      } catch (e) {
        console.error('addProductMediaAction: orphaned blob cleanup failed:', e);
      }
    }
  }
  return result;
}

export async function removeProductMediaAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  const mediaId = String(formData.get('mediaId') ?? '');
  const result = await removeProductMedia(tenantId, productId, mediaId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function reorderProductMediaAction(formData: FormData): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  let orderedMediaIds: string[];
  try {
    orderedMediaIds = JSON.parse(String(formData.get('orderedMediaIds') ?? '[]'));
  } catch {
    return { success: false, error: 'Dữ liệu sắp xếp không hợp lệ.' };
  }
  const result = await reorderProductMedia(tenantId, productId, orderedMediaIds);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// Same rule: independently re-checks auth + authorization; tenantId is
// NEVER read from the CSV file or formData. Each row is imported via the
// existing createProduct() — no duplicated/conflicting validation.
/**
 * Read-only validation pass over a product CSV.
 *
 * Authorizes exactly like every other admin action, reads the tenant's own
 * product names through the scoped client, and hands both to a pure
 * classifier. It never calls importProductsFromCsv() and performs no write
 * of any kind — see product-csv-preview.ts.
 */
export async function previewProductsImportAction(
  _prevState: ActionResult<ImportPreview> | null,
  formData: FormData,
): Promise<ActionResult<ImportPreview>> {
  const { tenantId } = await requireTenantAdmin();

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return { success: false, error: 'Chưa chọn file.' };
  }
  if (file.size === 0) {
    return { success: false, error: 'File rỗng.' };
  }

  const csvText = await file.text();

  // Read-only: planProductCsv parses, resolves existing SKUs through the
  // tenant-scoped client and classifies. It writes nothing.
  const planned = await planProductCsv(tenantId, csvText);
  if ('error' in planned) {
    return { success: false, error: planned.error };
  }

  return {
    success: true,
    data: toPreview(planned.plan, csvFingerprint(csvText)),
  };
}

export async function importProductsAction(
  _prevState: ActionResult<ImportOutcomeView> | null,
  formData: FormData,
): Promise<ActionResult<ImportOutcomeView>> {
  const { tenantId } = await requireTenantAdmin();

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return { success: false, error: 'Chưa chọn file.' };
  }

  const csvText = await file.text();

  // Stale-confirmation guard. The client sends back the fingerprint of the
  // file it previewed; if the bytes differ, the operator is confirming a
  // preview that no longer describes this file. Optional, so the action
  // behaves exactly as before for any caller that does not send it — and
  // it is an integrity check, never an authority: the import below still
  // re-validates every row from the file itself, and no client-supplied
  // count is ever trusted.
  const expected = formData.get('previewFingerprint');
  if (typeof expected === 'string' && expected !== '') {
    if (csvFingerprint(csvText) !== expected) {
      return {
        success: false,
        error: 'File đã thay đổi kể từ lần xem trước. Vui lòng xem trước lại trước khi nhập.',
      };
    }
  }

  // One transaction for the whole file — see applyProductCsv. Replaces the
  // old row-at-a-time loop, which left earlier rows behind on failure.
  const result = await applyProductCsv(tenantId, csvText, csvFingerprint(csvText));

  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function updateProductAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();

  const productId = String(formData.get('productId') ?? '');
  const result = await updateProduct(tenantId, productId, {
    name: String(formData.get('name') ?? ''),
    price: String(formData.get('price') ?? ''),
    weightGrams: String(formData.get('weightGrams') ?? ''),
    status: String(formData.get('status') ?? ''),
    description: String(formData.get('description') ?? ''),
    categoryId: String(formData.get('categoryId') ?? ''),
  });

  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function deleteProductAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const result = await deleteProduct(tenantId, String(formData.get('productId') ?? ''));
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function deleteProductsAction(
  _prevState: ActionResult<{ deleted: number }> | null,
  formData: FormData,
): Promise<ActionResult<{ deleted: number }>> {
  const { tenantId } = await requireTenantAdmin();
  const productIds = formData.getAll('productIds').map((value) => String(value));
  const result = await deleteProducts(tenantId, productIds);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function createProductCategoryAction(
  _prevState: ActionResult<{ categoryId: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ categoryId: string }>> {
  const { tenantId } = await requireTenantAdmin();
  const result = await createProductCategory(tenantId, String(formData.get('name') ?? ''));
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function deleteProductCategoryAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const result = await deleteProductCategory(
    tenantId,
    String(formData.get('categoryId') ?? ''),
  );
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function updateProductCategoryAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const result = await updateProductCategory(
    tenantId,
    String(formData.get('categoryId') ?? ''),
    String(formData.get('name') ?? ''),
  );
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// --- Variant Options (tenant-global) -----------------------------------
// Same rule as every action above: independently re-checks auth +
// authorization; tenantId is NEVER read from formData — only IDs
// identifying WHICH row (option/value/product) come from the client.
// All database access goes through the existing tenant-scoped mutation
// functions (Steps 17-20) — no raw Prisma access here or in the page.

export async function createVariantOptionAction(
  _prevState: ActionResult<{ variantOptionId: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ variantOptionId: string }>> {
  const { tenantId } = await requireTenantAdmin();
  const result = await createVariantOption(tenantId, String(formData.get('name') ?? ''));
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function createVariantOptionValueAction(
  _prevState: ActionResult<{ variantOptionValueId: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ variantOptionValueId: string }>> {
  const { tenantId } = await requireTenantAdmin();
  const variantOptionId = String(formData.get('variantOptionId') ?? '');
  const result = await createVariantOptionValue(
    tenantId,
    variantOptionId,
    String(formData.get('value') ?? ''),
  );
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function deleteVariantOptionValueAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const variantOptionValueId = String(formData.get('variantOptionValueId') ?? '');
  const result = await deleteVariantOptionValue(tenantId, variantOptionValueId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// --- Product option assignment ------------------------------------------

export async function assignProductOptionAction(
  _prevState: ActionResult<{ productOptionId: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ productOptionId: string }>> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  const variantOptionId = String(formData.get('variantOptionId') ?? '');
  const result = await createProductOption(tenantId, productId, variantOptionId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function removeProductOptionAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productOptionId = String(formData.get('productOptionId') ?? '');
  const result = await deleteProductOption(tenantId, productOptionId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function addProductOptionInlineAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '').trim();
  const optionName = String(formData.get('optionName') ?? '').trim();
  const valuesRaw = String(formData.get('values') ?? '').trim();

  if (!optionName) return { success: false, error: 'Nhập tên tùy chọn (ví dụ: Màu sắc).' };
  if (!valuesRaw) return { success: false, error: 'Nhập ít nhất một giá trị (phân cách bằng dấu phẩy).' };

  const valueNames = [...new Set(valuesRaw.split(',').map((v) => v.trim()).filter(Boolean))];
  if (valueNames.length === 0) return { success: false, error: 'Nhập ít nhất một giá trị.' };

  const db = getScopedDb(tenantId);

  const product = await db.product.findUnique({ where: { id: productId, tenantId } });
  if (!product) return { success: false, error: 'Sản phẩm không tồn tại.' };

  let variantOption = await db.variantOption.findFirst({ where: { tenantId, name: optionName } });
  if (!variantOption) {
    variantOption = await db.variantOption.create({ data: { tenantId, name: optionName } });
  }

  for (const val of valueNames) {
    const existing = await db.variantOptionValue.findFirst({
      where: { tenantId, variantOptionId: variantOption.id, value: val },
    });
    if (!existing) {
      await db.variantOptionValue.create({
        data: { tenantId, variantOptionId: variantOption.id, value: val },
      });
    }
  }

  const existingLink = await db.productOption.findFirst({
    where: { tenantId, productId, variantOptionId: variantOption.id },
  });
  if (!existingLink) {
    await db.productOption.create({
      data: { tenantId, productId, variantOptionId: variantOption.id },
    });
  }

  // Auto-generate variants so the SKU table appears immediately
  // Use existing variant price as default, or 0
  const existingVariant = await db.productVariant.findFirst({
    where: { tenantId, productId, status: { not: 'archived' } },
    select: { price: true },
  });
  await generateProductVariants(tenantId, productId, existingVariant?.price ?? 0);

  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: undefined };
}

// --- Variant generation ---------------------------------------------------
// Thin wrapper only — all Cartesian-product/idempotency/archival logic
// lives in generateProductVariants() (Step 20/21); this action just
// validates the submitted starting price the same way validateProductInput
// does for the simple-product price field, then delegates.

export async function generateVariantsAction(
  _prevState: ActionResult<GenerationResult> | null,
  formData: FormData,
): Promise<ActionResult<GenerationResult>> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  const priceRaw = String(formData.get('defaultPrice') ?? '').trim();

  const db = getScopedDb(tenantId);
  const product = await db.product.findUnique({ where: { id: productId, tenantId } });
  if (!product) return { success: false, error: 'Sản phẩm không tồn tại.' };

  const existingVariant = await db.productVariant.findFirst({
    where: { tenantId, productId, status: { not: 'archived' } },
    select: { price: true },
  });
  let defaultPrice = existingVariant?.price ?? 0;
  if (priceRaw) {
    if (!/^\d+$/.test(priceRaw)) {
      return { success: false, error: 'Giá phải là số nguyên (VND).' };
    }
    defaultPrice = Number(priceRaw);
  }

  const result = await generateProductVariants(tenantId, productId, defaultPrice);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// --- Variant-level editing (price/SKU only) -------------------------------
// All Cartesian-generation/archival/combinationKey logic remains exclusively
// in variant-generation.ts — this action only ever updates one existing
// variant's price/sku, via the existing updateProductVariant() mutation.

export async function updateProductVariantAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productVariantId = String(formData.get('productVariantId') ?? '');
  const priceRaw = String(formData.get('price') ?? '').trim();
  const skuRaw = formData.get('sku');

  if (!/^\d+$/.test(priceRaw)) {
    return { success: false, error: 'Giá phải là số nguyên (VND), không có số thập phân.' };
  }

  const result = await updateProductVariant(tenantId, productVariantId, {
    price: Number(priceRaw),
    sku: typeof skuRaw === 'string' ? skuRaw : null,
  });
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function archiveProductVariantAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productVariantId = String(formData.get('productVariantId') ?? '');
  const db = getScopedDb(tenantId);
  const variant = await db.productVariant.findUnique({
    where: { id: productVariantId, tenantId },
  });
  if (!variant) return { success: false, error: 'Biến thể không tồn tại.' };
  await db.productVariant.update({
    where: { id: productVariantId },
    data: { status: 'archived' },
  });
  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: undefined };
}

export async function batchUpdateVariantsAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '').trim();
  const batchPriceRaw = String(formData.get('batchPrice') ?? '').trim();
  const batchStockRaw = String(formData.get('batchStock') ?? '').trim();

  if (!batchPriceRaw && !batchStockRaw) {
    return { success: false, error: 'Nhập giá hoặc tồn kho để áp dụng hàng loạt.' };
  }

  let price: number | null = null;
  if (batchPriceRaw) {
    if (!/^\d+$/.test(batchPriceRaw)) {
      return { success: false, error: 'Giá phải là số nguyên (VND).' };
    }
    price = Number(batchPriceRaw);
    if (!Number.isSafeInteger(price)) {
      return { success: false, error: 'Giá vượt quá giới hạn cho phép.' };
    }
  }

  let stock: number | null = null;
  if (batchStockRaw) {
    if (!/^-?\d+$/.test(batchStockRaw)) {
      return { success: false, error: 'Tồn kho phải là số nguyên.' };
    }
    stock = Number(batchStockRaw);
    if (!Number.isSafeInteger(stock)) {
      return { success: false, error: 'Tồn kho vượt quá giới hạn cho phép.' };
    }
    if (stock < 0) {
      return { success: false, error: 'Tồn kho không được âm.' };
    }
  }

  const db = getScopedDb(tenantId);
  const variants = await db.productVariant.findMany({
    where: { tenantId, productId, status: { not: 'archived' } },
  });
  if (variants.length === 0) {
    return { success: false, error: 'Sản phẩm chưa có biến thể.' };
  }

  try {
    await db.$transaction(async (tx) => {
      if (price !== null) {
        await tx.productVariant.updateMany({
          where: { tenantId, productId, status: { not: 'archived' } },
          data: { price },
        });
      }

      if (stock !== null) {
        for (const variant of variants) {
          await setInventoryOnHandInTx(tx, tenantId, variant.id, stock);
        }
      }
    });
  } catch (error) {
    if (error instanceof InventoryError) {
      return { success: false, error: error.message };
    }
    throw error;
  }

  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: undefined };
}

// --- Step 36: order status lifecycle ---------------------------------------
// tenantId comes exclusively from requireTenantAdmin() — never from
// formData — same rule as every action above. orderId and the requested
// status are the only client-supplied inputs; updateOrderStatus() itself
// re-verifies the order belongs to this tenant and is still `pending`
// before changing anything.

export async function updateOrderStatusAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId, userId } = await requireTenantAdmin();
  const orderId = String(formData.get('orderId') ?? '');
  const nextStatus = String(formData.get('nextStatus') ?? '');

  // Audit actor comes from the authorization helper, never from formData —
  // a client cannot claim a role or an identity.
  const result = await updateOrderStatus(tenantId, orderId, nextStatus, {
    type: 'tenant_admin',
    id: userId ?? undefined,
  });
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// Phase 2 (Orders at scale): applies the same status transition to
// several orders at once (e.g. "mark all selected fulfilled" after a
// merchant filters to pending orders and picks a batch). Reuses
// updateOrderStatus()'s existing per-order validation/authorization
// exactly — no bypass, no bulk-only code path — so an order that can't
// legally make this transition (already cancelled, etc.) fails on its own
// without blocking the rest of the batch. Reports how many succeeded so
// the merchant isn't left guessing which ones, if any, were skipped.
export async function bulkUpdateOrderStatusAction(
  _prevState: ActionResult<{ updated: number; failed: number }> | null,
  formData: FormData,
): Promise<ActionResult<{ updated: number; failed: number }>> {
  const { tenantId, userId } = await requireTenantAdmin();
  const orderIds = formData.getAll('orderIds').map(String).filter(Boolean);
  const nextStatus = String(formData.get('nextStatus') ?? '');

  if (orderIds.length === 0) {
    return { success: false, error: 'Chưa chọn đơn hàng nào.' };
  }

  let updated = 0;
  let failed = 0;
  for (const orderId of orderIds) {
    // Each order's transition writes its own event, attributed to this
    // admin; a failed one writes none, so the counts and the timelines agree.
    const result = await updateOrderStatus(tenantId, orderId, nextStatus, {
      type: 'tenant_admin',
      id: userId ?? undefined,
    });
    if (result.success) updated++;
    else failed++;
  }

  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: { updated, failed } };
}

// Confirms a bank_transfer_manual Payment after the merchant has verified
// the transfer landed in their own bank account — see
// markManualPaymentReceived's doc comment for why this is restricted to
// that one provider only.
export async function markManualPaymentReceivedAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId, userId } = await requireTenantAdmin();
  const orderId = String(formData.get('orderId') ?? '');

  const result = await markManualPaymentReceived(tenantId, orderId, {
    type: 'tenant_admin',
    id: userId ?? undefined,
  });
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// --- Step 38: minimal on-hand stock adjustment ------------------------------
// tenantId comes exclusively from requireTenantAdmin() — never from
// formData — same rule as every action above. productVariantId and the
// requested adjustment are the only client-supplied inputs;
// adjustInventoryOnHand() itself re-verifies the variant belongs to this
// tenant and enforces the onHand >= reserved / onHand >= 0 invariants
// before changing anything.

export async function adjustInventoryOnHandAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productVariantId = String(formData.get('productVariantId') ?? '');
  const adjustmentRaw = String(formData.get('adjustment') ?? '').trim();

  if (!/^-?\d+$/.test(adjustmentRaw)) {
    return { success: false, error: 'Số điều chỉnh phải là số nguyên.' };
  }

  const result = await adjustInventoryOnHand(tenantId, productVariantId, Number(adjustmentRaw));
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// --- Payment settings (Step 51) ------------------------------------------
// Same rule as every action in this file: independently re-checks auth +
// authorization; tenantId is NEVER read from formData.

export async function updateTenantPaymentMethodAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();

  const result = await updateTenantPaymentMethod(tenantId, {
    method: String(formData.get('method') ?? '') as PaymentMethod,
    provider: String(formData.get('provider') ?? '') as PaymentProviderType,
    enabled: formData.get('enabled') === 'on',
    bankName: String(formData.get('bankName') ?? ''),
    bankAccountNumber: String(formData.get('bankAccountNumber') ?? ''),
    bankAccountHolder: String(formData.get('bankAccountHolder') ?? ''),
    sepayBaUuid: String(formData.get('sepayBaUuid') ?? ''),
  });

  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// --- V1 Configurable Shipping -----------------------------------------
// Same independent-requireTenantAdmin()-per-action rule as every mutation
// above; tenantId is never read from formData.

export async function createShippingMethodAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();

  const result = await createShippingMethod(tenantId, {
    name: String(formData.get('name') ?? ''),
    amount: String(formData.get('amount') ?? ''),
    enabled: formData.get('enabled') === 'on',
    isDefault: formData.get('isDefault') === 'on',
  });

  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function updateShippingMethodAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const methodId = String(formData.get('methodId') ?? '');

  const result = await updateShippingMethod(tenantId, methodId, {
    name: String(formData.get('name') ?? ''),
    amount: String(formData.get('amount') ?? ''),
    enabled: formData.get('enabled') === 'on',
    isDefault: formData.get('isDefault') === 'on',
  });

  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function deleteShippingMethodAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const methodId = String(formData.get('methodId') ?? '');

  const result = await deleteShippingMethod(tenantId, methodId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

// --- Storefront Carousel/Banner (V1) --------------------------------
// Same imperative-upload-then-create split as ProductMediaGallery: the
// image is uploaded to Blob as soon as it's selected (so the admin sees a
// preview before submitting the rest of the form), then its resulting URL
// is submitted alongside the other banner fields when the form itself is
// submitted — this action never receives a raw File for the create/update
// step, only a URL string.

function bannerInputFromFormData(formData: FormData): BannerInput {
  return {
    ctaLabel: String(formData.get('ctaLabel') ?? ''),
    ctaUrl: String(formData.get('ctaUrl') ?? ''),
    enabled: formData.get('enabled') === 'on',
    sortOrder: String(formData.get('sortOrder') ?? '0'),
  };
}

export async function createBannerAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const imageUrl = String(formData.get('imageUrl') ?? '');
  const mobileImageUrl = String(formData.get('mobileImageUrl') ?? '') || null;

  const result = await createBanner(
    tenantId,
    imageUrl,
    mobileImageUrl,
    bannerInputFromFormData(formData),
  );
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
    revalidatePath('/');
  } else {
    // Same orphaned-blob concern as createProductAction: the image(s)
    // were already uploaded to Blob before this form was submitted — if
    // the banner row itself fails to create, clean them up rather than
    // leaving them dangling forever with nothing pointing at them.
    if (imageUrl) {
      try {
        await deleteBannerImageFile(tenantId, imageUrl);
      } catch (e) {
        console.error('createBannerAction: orphaned desktop blob cleanup failed:', e);
      }
    }
    if (mobileImageUrl) {
      try {
        await deleteBannerImageFile(tenantId, mobileImageUrl);
      } catch (e) {
        console.error('createBannerAction: orphaned mobile blob cleanup failed:', e);
      }
    }
  }
  return result;
}

export async function updateBannerAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const bannerId = String(formData.get('bannerId') ?? '');
  const newImageUrl = String(formData.get('imageUrl') ?? '') || null;
  const newMobileImageUrl = String(formData.get('mobileImageUrl') ?? '') || null;

  const result = await updateBanner(
    tenantId,
    bannerId,
    newImageUrl,
    newMobileImageUrl,
    bannerInputFromFormData(formData),
  );
  if (result.success) {
    // The update succeeded, so any PREVIOUS image that was just replaced
    // is now an orphan — delete it. Never delete a URL that's still in
    // use (e.g. the desktop image wasn't replaced, or the mobile image
    // was left unchanged).
    const { previousImageUrl, previousMobileImageUrl } = result.data;
    if (newImageUrl && newImageUrl !== previousImageUrl) {
      try {
        await deleteBannerImageFile(tenantId, previousImageUrl);
      } catch (e) {
        console.error('updateBannerAction: previous desktop blob cleanup failed:', e);
      }
    }
    if (previousMobileImageUrl && previousMobileImageUrl !== newMobileImageUrl) {
      try {
        await deleteBannerImageFile(tenantId, previousMobileImageUrl);
      } catch (e) {
        console.error('updateBannerAction: previous mobile blob cleanup failed:', e);
      }
    }
    revalidatePath('/tenant-admin', 'layout');
    revalidatePath('/');
    return { success: true, data: undefined };
  }

  // The banner update itself failed — clean up any newly uploaded blob(s)
  // that would otherwise be orphaned (same posture as createBannerAction).
  if (newImageUrl) {
    try {
      await deleteBannerImageFile(tenantId, newImageUrl);
    } catch (e) {
      console.error('updateBannerAction: orphaned desktop blob cleanup failed:', e);
    }
  }
  if (newMobileImageUrl) {
    try {
      await deleteBannerImageFile(tenantId, newMobileImageUrl);
    } catch (e) {
      console.error('updateBannerAction: orphaned mobile blob cleanup failed:', e);
    }
  }
  return result;
}

export async function deleteBannerAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const bannerId = String(formData.get('bannerId') ?? '');

  const result = await deleteBanner(tenantId, bannerId);
  if (result.success) {
    try {
      await deleteBannerImageFile(tenantId, result.data.imageUrl);
    } catch (e) {
      console.error('deleteBannerAction: desktop blob delete failed:', e);
    }
    if (result.data.mobileImageUrl) {
      try {
        await deleteBannerImageFile(tenantId, result.data.mobileImageUrl);
      } catch (e) {
        console.error('deleteBannerAction: mobile blob delete failed:', e);
      }
    }
    revalidatePath('/tenant-admin', 'layout');
    revalidatePath('/');
    return { success: true, data: undefined };
  }
  return result;
}

// --- Product Discount (V1) -------------------------------------------

export async function upsertProductDiscountAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');

  const input: DiscountInput = {
    discountType: String(formData.get('discountType') ?? 'percentage'),
    discountValue: String(formData.get('discountValue') ?? ''),
    enabled: formData.get('enabled') === 'on',
    startsAt: String(formData.get('startsAt') ?? ''),
    endsAt: String(formData.get('endsAt') ?? ''),
  };

  const result = await upsertProductDiscount(tenantId, productId, input);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
    revalidatePath('/');
  }
  return result;
}

export async function deleteProductDiscountAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');

  const result = await deleteProductDiscount(tenantId, productId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
    revalidatePath('/');
  }
  return result;
}

// --- Reviews -----------------------------------------------------------------

export async function updateReviewStatusAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const reviewId = String(formData.get('reviewId') ?? '');
  const status = String(formData.get('status') ?? '');
  if (status !== 'approved' && status !== 'rejected') {
    return { success: false, error: 'Trạng thái không hợp lệ.' };
  }
  const { updateReviewStatus } = await import('@/lib/review-mutations');
  const result = await updateReviewStatus(tenantId, reviewId, status);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function deleteReviewAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const reviewId = String(formData.get('reviewId') ?? '');
  const { deleteReview } = await import('@/lib/review-mutations');
  const result = await deleteReview(tenantId, reviewId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function answerQuestionAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const questionId = String(formData.get('questionId') ?? '');
  const answer = String(formData.get('answer') ?? '');
  const { answerQuestion } = await import('@/lib/question-mutations');
  const result = await answerQuestion(tenantId, questionId, answer);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function deleteQuestionAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const questionId = String(formData.get('questionId') ?? '');
  const { deleteQuestion } = await import('@/lib/question-mutations');
  const result = await deleteQuestion(tenantId, questionId);
  if (result.success) {
    revalidatePath('/tenant-admin', 'layout');
  }
  return result;
}

export async function markRestockNotifiedAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const notificationId = String(formData.get('notificationId') ?? '');
  const db = (await import('@/lib/db/tenant-db')).getScopedDb(tenantId);
  const record = await db.restockNotification.findFirst({
    where: { id: notificationId, tenantId },
  });
  if (!record) return { success: false, error: 'Không tìm thấy.' };
  await db.restockNotification.update({
    where: { id: notificationId },
    data: { notified: true },
  });
  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: undefined };
}

export async function saveOrderNoteAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const orderId = String(formData.get('orderId') ?? '');
  const adminNote = String(formData.get('adminNote') ?? '').trim() || null;
  const db = (await import('@/lib/db/tenant-db')).getScopedDb(tenantId);
  const order = await db.order.findFirst({ where: { id: orderId, tenantId } });
  if (!order) return { success: false, error: 'Không tìm thấy đơn hàng.' };
  await db.order.update({ where: { id: orderId }, data: { adminNote } });
  revalidatePath('/tenant-admin/orders', 'layout');
  return { success: true, data: undefined };
}

export async function duplicateProductAction(
  _prevState: ActionResult<{ productId: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ productId: string }>> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  const db = getScopedDb(tenantId);

  const source = await db.product.findFirst({
    where: { id: productId, tenantId },
    include: {
      media: { orderBy: { sortOrder: 'asc' } },
      variants: {
        where: { status: 'active' },
        include: { optionValues: true },
      },
    },
  });
  if (!source) return { success: false, error: 'Không tìm thấy sản phẩm.' };

  const defaultLocation = await db.location.findFirst({
    where: { tenantId, isDefault: true },
  });
  if (!defaultLocation) return { success: false, error: 'Không tìm thấy kho mặc định.' };

  const newProductId = await db.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: `${source.name} (Bản sao)`,
        status: 'draft',
        weightGrams: source.weightGrams,
        description: source.description,
        categoryId: source.categoryId,
        tenantId,
      },
    });

    for (let i = 0; i < source.media.length; i++) {
      await tx.productMedia.create({
        data: {
          tenantId,
          productId: product.id,
          type: source.media[i].type,
          url: source.media[i].url,
          sortOrder: i,
        },
      });
    }

    const productOptions = await db.productOption.findMany({
      where: { productId: source.id, tenantId },
    });
    for (const po of productOptions) {
      await tx.productOption.create({
        data: { tenantId, productId: product.id, variantOptionId: po.variantOptionId },
      });
    }

    for (const variant of source.variants) {
      const newVariant = await tx.productVariant.create({
        data: {
          tenantId,
          productId: product.id,
          price: variant.price,
          sku: variant.sku ? `${variant.sku}-COPY` : null,
          status: 'active',
          combinationKey: variant.combinationKey,
        },
      });

      for (const ov of variant.optionValues) {
        await tx.productVariantOptionValue.create({
          data: {
            tenantId,
            productId: product.id,
            productVariantId: newVariant.id,
            variantOptionId: ov.variantOptionId,
            variantOptionValueId: ov.variantOptionValueId,
          },
        });
      }

      await tx.inventory.create({
        data: {
          tenantId,
          productVariantId: newVariant.id,
          locationId: defaultLocation.id,
          onHand: 0,
          reserved: 0,
        },
      });
    }

    return product.id;
  });

  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: { productId: newProductId } };
}

export async function saveCustomerNoteAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const customerId = String(formData.get('customerId') ?? '');
  const adminNote = String(formData.get('adminNote') ?? '').trim() || null;
  const db = getScopedDb(tenantId);
  const customer = await db.customer.findFirst({ where: { id: customerId, tenantId } });
  if (!customer) return { success: false, error: 'Không tìm thấy khách hàng.' };
  await db.customer.update({ where: { id: customerId }, data: { adminNote } });
  revalidatePath('/tenant-admin/customers', 'layout');
  return { success: true, data: undefined };
}

export async function updateCustomerTagsAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const customerId = String(formData.get('customerId') ?? '');
  const tagsRaw = String(formData.get('tags') ?? '');
  const tags = tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const db = getScopedDb(tenantId);
  const customer = await db.customer.findFirst({ where: { id: customerId, tenantId } });
  if (!customer) return { success: false, error: 'Không tìm thấy khách hàng.' };
  await db.customer.update({ where: { id: customerId }, data: { tags } });
  revalidatePath('/tenant-admin/customers', 'layout');
  return { success: true, data: undefined };
}

export async function toggleProductStatusAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  const db = getScopedDb(tenantId);
  const product = await db.product.findFirst({ where: { id: productId, tenantId }, select: { status: true } });
  if (!product) return { success: false, error: 'Không tìm thấy sản phẩm.' };
  const newStatus = product.status === 'active' ? 'draft' : 'active';
  await db.product.update({ where: { id: productId }, data: { status: newStatus } });
  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: undefined };
}

export async function toggleProductFeaturedAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  const db = getScopedDb(tenantId);
  const product = await db.product.findFirst({ where: { id: productId, tenantId }, select: { isFeatured: true } });
  if (!product) return { success: false, error: 'Không tìm thấy sản phẩm.' };
  await db.product.update({ where: { id: productId }, data: { isFeatured: !product.isFeatured } });
  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: undefined };
}

export async function quickEditProductAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const { tenantId } = await requireTenantAdmin();
  const productId = String(formData.get('productId') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  const categoryName = String(formData.get('category') ?? '').trim();
  if (!name) return { success: false, error: 'Tên sản phẩm không được để trống.' };

  const db = getScopedDb(tenantId);
  const product = await db.product.findFirst({ where: { id: productId, tenantId } });
  if (!product) return { success: false, error: 'Không tìm thấy sản phẩm.' };

  let categoryId: string | null = null;
  if (categoryName) {
    const existing = await db.productCategory.findFirst({
      where: { tenantId, name: categoryName },
    });
    if (existing) {
      categoryId = existing.id;
    } else {
      const created = await db.productCategory.create({
        data: { tenantId, name: categoryName },
      });
      categoryId = created.id;
    }
  }

  await db.product.update({
    where: { id: productId },
    data: { name, categoryId },
  });

  revalidatePath('/tenant-admin', 'layout');
  return { success: true, data: undefined };
}
