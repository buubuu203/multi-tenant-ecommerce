import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TenantProduct } from '../src/app/_storefront/get-tenant-products';
import { findGiftRecommendations } from '../src/lib/gift-finder';

function product({
  id,
  name = id,
  category = null,
  descriptionExcerpt = null,
  prices = [100_000],
}: {
  id: string;
  name?: string;
  category?: string | null;
  descriptionExcerpt?: string | null;
  prices?: number[];
}): TenantProduct {
  return {
    id,
    name,
    weightGrams: 100,
    category,
    descriptionHtml: null,
    descriptionExcerpt,
    discountEndsAt: null,
    soldCount: 0,
    isFeatured: false,
    createdAt: new Date().toISOString(),
    media: [],
    variants: prices.map((price, index) => ({
      id: `${id}-variant-${index}`,
      price,
      originalPrice: null,
      discountPercent: null,
      discountAmount: 0,
      sku: null,
      combinationKey: '',
      options: [],
      available: 2,
    })),
  };
}

test('gift recommendations honor the selected maximum and use the lowest in-stock price', () => {
  const products = [
    product({ id: 'in-budget', prices: [250_000, 320_000] }),
    product({ id: 'over-budget', prices: [301_000] }),
    product({ id: 'out-of-stock', prices: [90_000] }),
  ];
  products[2].variants[0].available = 0;

  const results = findGiftRecommendations(products, {
    budget: 'under_300k',
    occasion: 'any',
    style: 'any',
  });

  assert.deepEqual(
    results.map(({ product: result, price }) => [result.id, price]),
    [['in-budget', 250_000]],
  );
});

test('occasion and style filters match normalized keywords across product metadata', () => {
  const candidate = product({
    id: 'matching',
    category: 'Quà tặng',
    descriptionExcerpt: 'Thiệp sinh nhật phong cách dễ thương',
  });
  const unrelated = product({
    id: 'unrelated',
    descriptionExcerpt: 'Thiết kế tối giản',
  });

  const results = findGiftRecommendations([candidate, unrelated], {
    budget: 'any',
    occasion: 'birthday',
    style: 'cute',
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].product.id, 'matching');
  assert.deepEqual(results[0].occasionTerms, ['sinh nhật']);
  assert.deepEqual(results[0].styleTerms, ['dễ thương']);
});

test('no-preference filters do not invent occasion or style matches', () => {
  const results = findGiftRecommendations(
    [product({ id: 'b', prices: [200_000] }), product({ id: 'a', prices: [100_000] })],
    { budget: 'any', occasion: 'any', style: 'any' },
  );

  assert.deepEqual(
    results.map(({ product: result }) => result.id),
    ['a', 'b'],
  );
  assert.deepEqual(results[0].occasionTerms, []);
  assert.deepEqual(results[0].styleTerms, []);
});

test('style matching uses whole words instead of accidental substrings', () => {
  const results = findGiftRecommendations([product({ id: 'execute', name: 'Execute gift set' })], {
    budget: 'any',
    occasion: 'any',
    style: 'cute',
  });

  assert.deepEqual(results, []);
});
