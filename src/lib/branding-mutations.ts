import { getScopedDb } from './db/tenant-db';
import type { ActionResult } from './action-result';
import type { DesignTokenConfig } from './design-tokens';

const URL_PATTERN = /^https?:\/\//i;
const HTTPS_URL_PATTERN = /^https:\/\//i;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export type BrandingInput = {
  storeName: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor?: string;
  secondaryColor?: string;
  // Plain instructional text for a customer who chose bank_transfer at
  // checkout — no format validation beyond trimming, same as storeName.
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  // Storefront footer contact/legal block (UI/UX revamp, Board 5) — same
  // "plain text, trim to null" posture as every other field here. The
  // footer hides each line individually when its field is null, never
  // shows a placeholder.
  address?: string;
  phone?: string;
  contactEmail?: string;
  businessId?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  zaloUrl?: string;
  instagramUrl?: string;
  // Short line shown under the store name in the footer — plain text,
  // same "trim to null" posture as storeName.
  tagline?: string;
  // Longer, separate SEO/Open Graph description — see store-seo.ts.
  ogDescription?: string;
  // New-order Telegram alert — plain text, trim to null, no format
  // validation (a bot token and a chat id have no fixed, checkable shape
  // worth enforcing here; a wrong value just fails at send time, same as
  // an unreachable bank account number would).
  telegramBotToken?: string;
  telegramChatId?: string;
  announcementText?: string;
  announcementUrl?: string;
  seasonalEffect?: string;
};

/**
 * Normalizes one branding field: trims, and an empty result becomes `null`
 * (explicitly clearing the stored value so the existing fallback chain in
 * resolve-branding.ts takes effect), per the approved 4B decision.
 */
function trimToNull(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

function validateUrlField(raw: string, label: string): { value: string | null; error?: string } {
  const value = trimToNull(raw);
  if (value !== null && !URL_PATTERN.test(value)) {
    return { value, error: `${label} must start with http:// or https://, or be left empty.` };
  }
  return { value };
}

function validateHttpsUrlField(raw: string, label: string): { value: string | null; error?: string } {
  const value = trimToNull(raw);
  if (value !== null && !HTTPS_URL_PATTERN.test(value)) {
    return { value, error: `${label} must start with https://, or be left empty.` };
  }
  return { value };
}

function validateColorField(raw: string, label: string): { value: string | null; error?: string } {
  const value = trimToNull(raw);
  if (value !== null && !HEX_COLOR_PATTERN.test(value)) {
    return { value, error: `${label} must be a hex color like #rgb or #rrggbb, or be left empty.` };
  }
  return { value };
}

/**
 * Updates the calling tenant's own Branding row — creating it first if it
 * doesn't exist yet. Not every Tenant is guaranteed to have a Branding row
 * (confirmed by inspection: Platform Admin's createTenant() in
 * tenant-mutations.ts only creates Tenant + Domain, not Branding), so this
 * must not assume update() alone can succeed.
 *
 * SECURITY: tenantId must be the trusted value returned by
 * requireTenantAdmin() — never accepted from form input. Uses
 * getScopedDb(tenantId) exclusively, never platformDb or raw prisma.
 */
export async function updateBranding(
  tenantId: string,
  input: BrandingInput,
): Promise<ActionResult> {
  const storeName = trimToNull(input.storeName);
  const logoUrl = validateUrlField(input.logoUrl, 'Logo URL');
  const faviconUrl = validateUrlField(input.faviconUrl, 'Favicon URL');
  const primaryColor =
    input.primaryColor === undefined
      ? { value: undefined, error: undefined }
      : validateColorField(input.primaryColor, 'Primary color');
  const secondaryColor =
    input.secondaryColor === undefined
      ? { value: undefined, error: undefined }
      : validateColorField(input.secondaryColor, 'Secondary color');
  const instagramUrl =
    input.instagramUrl === undefined
      ? { value: undefined, error: undefined }
      : validateHttpsUrlField(input.instagramUrl, 'Instagram URL');

  const firstError =
    logoUrl.error ?? faviconUrl.error ?? primaryColor.error ?? secondaryColor.error ?? instagramUrl.error;
  if (firstError) {
    return { success: false, error: firstError };
  }

  const data = {
    storeName,
    logoUrl: logoUrl.value,
    faviconUrl: faviconUrl.value,
    ...(primaryColor.value !== undefined ? { primaryColor: primaryColor.value } : {}),
    ...(secondaryColor.value !== undefined ? { secondaryColor: secondaryColor.value } : {}),
    ...(input.bankName !== undefined ? { bankName: trimToNull(input.bankName) } : {}),
    ...(input.bankAccountNumber !== undefined
      ? { bankAccountNumber: trimToNull(input.bankAccountNumber) }
      : {}),
    ...(input.bankAccountHolder !== undefined
      ? { bankAccountHolder: trimToNull(input.bankAccountHolder) }
      : {}),
    ...(input.address !== undefined ? { address: trimToNull(input.address) } : {}),
    ...(input.phone !== undefined ? { phone: trimToNull(input.phone) } : {}),
    ...(input.contactEmail !== undefined ? { contactEmail: trimToNull(input.contactEmail) } : {}),
    ...(input.businessId !== undefined ? { businessId: trimToNull(input.businessId) } : {}),
    ...(input.facebookUrl !== undefined ? { facebookUrl: trimToNull(input.facebookUrl) } : {}),
    ...(input.tiktokUrl !== undefined ? { tiktokUrl: trimToNull(input.tiktokUrl) } : {}),
    ...(input.zaloUrl !== undefined ? { zaloUrl: trimToNull(input.zaloUrl) } : {}),
    ...(instagramUrl.value !== undefined ? { instagramUrl: instagramUrl.value } : {}),
    ...(input.tagline !== undefined ? { tagline: trimToNull(input.tagline) } : {}),
    ...(input.ogDescription !== undefined ? { ogDescription: trimToNull(input.ogDescription) } : {}),
    ...(input.telegramBotToken !== undefined
      ? { telegramBotToken: trimToNull(input.telegramBotToken) }
      : {}),
    ...(input.telegramChatId !== undefined ? { telegramChatId: trimToNull(input.telegramChatId) } : {}),
    ...(input.announcementText !== undefined ? { announcementText: trimToNull(input.announcementText) } : {}),
    ...(input.announcementUrl !== undefined ? { announcementUrl: trimToNull(input.announcementUrl) } : {}),
    ...(input.seasonalEffect !== undefined ? { seasonalEffect: trimToNull(input.seasonalEffect) ?? 'auto' } : {}),
  };

  try {
    const db = getScopedDb(tenantId);
    await db.branding.upsert({
      where: { tenantId },
      create: { tenantId, ...data },
      update: data,
    });
    return { success: true, data: undefined };
  } catch (e) {
    console.error('updateBranding failed:', e);
    return { success: false, error: 'Something went wrong saving branding.' };
  }
}

export async function updateDesignTokens(
  tenantId: string,
  designTokens: DesignTokenConfig,
): Promise<ActionResult> {
  try {
    await getScopedDb(tenantId).branding.upsert({
      where: { tenantId },
      create: { tenantId, designTokens },
      update: { designTokens },
    });
    return { success: true, data: undefined };
  } catch (e) {
    console.error('updateDesignTokens failed:', e);
    return { success: false, error: 'Something went wrong saving design tokens.' };
  }
}

export async function updateBrandingLogoUrl(
  tenantId: string,
  logoUrl: string,
): Promise<ActionResult> {
  try {
    await getScopedDb(tenantId).branding.upsert({
      where: { tenantId },
      create: { tenantId, logoUrl },
      update: { logoUrl },
    });
    return { success: true, data: undefined };
  } catch (e) {
    console.error('updateBrandingLogoUrl failed:', e);
    return { success: false, error: 'Something went wrong saving the logo.' };
  }
}

export async function updateBrandingFaviconUrl(
  tenantId: string,
  faviconUrl: string,
): Promise<ActionResult> {
  try {
    await getScopedDb(tenantId).branding.upsert({
      where: { tenantId },
      create: { tenantId, faviconUrl },
      update: { faviconUrl },
    });
    return { success: true, data: undefined };
  } catch (e) {
    console.error('updateBrandingFaviconUrl failed:', e);
    return { success: false, error: 'Something went wrong saving the favicon.' };
  }
}

