import type { TenantProduct } from '@/app/_storefront/get-tenant-products';

export const GIFT_BUDGETS = ['under_300k', 'under_700k', 'under_1500k', 'any'] as const;
export const GIFT_OCCASIONS = ['birthday', 'anniversary', 'thanks', 'celebration', 'any'] as const;
export const GIFT_STYLES = ['cute', 'minimal', 'colorful', 'classic', 'any'] as const;

export type GiftBudget = (typeof GIFT_BUDGETS)[number];
export type GiftOccasion = (typeof GIFT_OCCASIONS)[number];
export type GiftStyle = (typeof GIFT_STYLES)[number];

export type GiftFinderFilters = {
  budget: GiftBudget;
  occasion: GiftOccasion;
  style: GiftStyle;
};

export type GiftRecommendation = {
  product: TenantProduct;
  price: number;
  occasionTerms: string[];
  styleTerms: string[];
};

const budgetCaps: Record<GiftBudget, number | null> = {
  under_300k: 300_000,
  under_700k: 700_000,
  under_1500k: 1_500_000,
  any: null,
};

const occasionKeywords: Record<Exclude<GiftOccasion, 'any'>, string[]> = {
  birthday: ['sinh nhật', 'birthday', 'happy birthday', 'tuổi mới'],
  anniversary: ['kỷ niệm', 'anniversary', 'ngày cưới', 'wedding anniversary'],
  thanks: ['cảm ơn', 'thank you', 'thanks', 'tri ân', 'appreciation'],
  celebration: ['chúc mừng', 'congratulations', 'graduation', 'tốt nghiệp'],
};

const styleKeywords: Record<Exclude<GiftStyle, 'any'>, string[]> = {
  cute: ['dễ thương', 'cute', 'kawaii', 'chibi', 'ngộ nghĩnh'],
  minimal: ['tối giản', 'minimal', 'minimalist', 'đơn giản'],
  colorful: ['nhiều màu', 'colorful', 'rực rỡ', 'vibrant'],
  classic: ['cổ điển', 'classic', 'retro', 'vintage', 'truyền thống'],
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function matchingTerms(text: string, keywords: string[]): string[] {
  const normalizedText = ` ${normalizeText(text)} `;
  return keywords.filter((keyword) => normalizedText.includes(` ${normalizeText(keyword)} `));
}

export function findGiftRecommendations(
  products: TenantProduct[],
  filters: GiftFinderFilters,
): GiftRecommendation[] {
  const maxPrice = budgetCaps[filters.budget];

  return products
    .flatMap((product) => {
      const affordableVariants = product.variants.filter(
        (variant) => variant.available > 0 && (maxPrice === null || variant.price <= maxPrice),
      );
      if (affordableVariants.length === 0) return [];

      const text = [product.name, product.category ?? '', product.descriptionExcerpt ?? ''].join(
        ' ',
      );

      const occasionTerms =
        filters.occasion === 'any' ? [] : matchingTerms(text, occasionKeywords[filters.occasion]);
      if (filters.occasion !== 'any' && occasionTerms.length === 0) return [];

      const styleTerms =
        filters.style === 'any' ? [] : matchingTerms(text, styleKeywords[filters.style]);
      if (filters.style !== 'any' && styleTerms.length === 0) return [];

      const price = Math.min(...affordableVariants.map((variant) => variant.price));
      return [{ product, price, occasionTerms, styleTerms }];
    })
    .sort((a, b) => a.price - b.price || a.product.name.localeCompare(b.product.name));
}
