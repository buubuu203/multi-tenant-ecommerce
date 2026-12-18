// Where a shopper can commit to buying, and what they see before they do.
//
// Single-variant products can be added from the grid; products with
// options route to their detail page before the shopper chooses a variant.
// Keep both paths clear and make image-less products retain their layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = (relative: string) => readFileSync(join(root, relative), 'utf8');

/** Source with comments stripped, so a doc comment never satisfies a check. */
function code(relative: string): string {
  return source(relative)
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

const LIST = 'src/app/_storefront/ProductList.tsx';
const CART = 'src/app/_storefront/CartWidget.tsx';

test('mobile storefront header reflows search and keeps action buttons compact', () => {
  const header = code('src/app/_storefront/StorefrontHeader.tsx');
  assert.match(header, /order-3 w-full min-w-0 sm:order-none/);
  assert.match(header, /order-2 ml-auto flex shrink-0 items-center gap-1/);

  const styles = source('src/app/globals.css');
  assert.match(styles, /@media \(max-width: 639px\)/);
  assert.match(styles, /storefront-header-icon \{\s*width:\s*44px/);
  assert.match(styles, /storefront-header-label \{\s*display:\s*none/);

  const cart = code(CART);
  assert.match(cart, /storefront-header-cart/);
  assert.match(cart, /aria-label=\{/);
});

/**
 * ProductRow renders two different things from one component: the grid
 * card when `linkToDetail` is true, and the product detail page when it
 * is false. The card branch is everything after the detail branch's own
 * `return`, which is guarded by `if (!linkToDetail)`.
 */
function productRowSource(): string {
  const src = code(LIST);
  const start = src.indexOf('export function ProductRow(');
  // ProductList is declared after ProductRow and has its own return, so
  // the search has to stop at the end of ProductRow or it picks up the
  // wrong component entirely.
  const end = src.indexOf('type SortOption');
  assert.ok(start > 0 && end > start, 'ProductRow must still be its own component');
  return src.slice(start, end);
}

function cardBranch(): string {
  const row = productRowSource();
  const guard = row.indexOf('if (!linkToDetail) {');
  assert.ok(guard > 0, 'the detail-page branch guard must still exist');
  const finalReturn = row.lastIndexOf('return (');
  assert.ok(finalReturn > guard, 'the card branch must come after the detail branch');
  return row.slice(finalReturn);
}

// ---------- card buying paths ----------

test('a simple product card can be added directly to cart', () => {
  const card = cardBranch();
  assert.match(card, /simpleVariant \? \(/);
  assert.match(card, /onClick=\{\(\) => handleAddToCart\(\)\}/);
  assert.match(card, /dict\.products\.addToCartShort/);
});

test('a product card defers variant selection to its detail page', () => {
  const card = cardBranch();
  assert.ok(!card.includes('optionsBlock'), 'variant selects belong on the detail page');
  assert.match(card, /dict\.products\.selectOptions/);
  assert.match(card, /href=\{`\/products\/\$\{product\.id\}`\}/);
});

test('the product title and variant CTA lead to the detail page', () => {
  const card = cardBranch();
  assert.match(card, /className="title-card break-words/, 'the title remains a PDP link');
  assert.match(card, /dict\.products\.selectOptions/, 'the variant CTA describes its destination');
});

test('long product names wrap instead of being clipped on the card', () => {
  const card = cardBranch();
  assert.match(card, /className="title-card break-words/);
  assert.ok(!card.includes('line-clamp-2'), 'product names must not be limited to two lines');
});

test('mobile category filters scroll horizontally and expose their selected state', () => {
  const src = code(LIST);
  assert.match(src, /flex-nowrap items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible/);
  assert.match(src, /aria-pressed=\{category === ''\}/);
  assert.match(src, /aria-pressed=\{category === option\}/);
});

test('sort options use native button semantics instead of nested listbox roles', () => {
  const src = code(LIST);
  assert.match(src, /aria-pressed=\{sort === value\}/);
  assert.doesNotMatch(src, /role="listbox"|role="option"/);
});

test('cart checkout drawer is a labelled modal with keyboard focus management', () => {
  const cart = code(CART);
  assert.match(cart, /role="dialog"/);
  assert.match(cart, /aria-modal="true"/);
  assert.match(cart, /aria-labelledby=\{dialogTitleId\}/);
  assert.match(cart, /useOverlayA11y\(open, closeCart, modalRef\)/);
});

test('banner and product media control labels follow the active locale', () => {
  const banner = code('src/app/_storefront/BannerCarousel.tsx');
  assert.match(banner, /aria-label=\{dict\.storefront\.featured\}/);
  assert.match(banner, /dict\.storefront\.showBanner/);

  const media = code('src/app/_storefront/ProductMediaCarousel.tsx');
  assert.match(media, /dict\.products\.previousMedia/);
  assert.match(media, /aria-pressed=\{i === index\}/);
});

test('the detail page still owns add to cart and variant selection', () => {
  const row = productRowSource();
  const detail = row.slice(row.indexOf('if (!linkToDetail) {'), row.lastIndexOf('return ('));

  assert.ok(detail.includes('handleAddToCart'), 'the PDP must keep add to cart');
  assert.ok(detail.includes('optionsBlock'), 'the PDP must keep variant selection');
});

test('the product page does not duplicate the locale switcher in its shared header', () => {
  const page = code('src/app/(buyer)/products/[productId]/page.tsx');
  const header = code('src/app/_storefront/StorefrontHeader.tsx');
  assert.doesNotMatch(page, /<LocaleSwitcher/);
  assert.equal((header.match(/<LocaleSwitcher\b/g) ?? []).length, 1);
});

test('checkout explains when no payment method blocks the next step', () => {
  const cart = code(CART);
  assert.match(cart, /step === "shipping" && enabledPaymentMethods\.length === 0/);
  assert.match(cart, /dict\.checkout\.noPaymentMethod/);
});

test('cart storage is not overwritten before client hydration finishes', () => {
  const cart = code('src/app/_storefront/cart-context.tsx');
  assert.match(cart, /const \[hydrated, setHydrated\] = useState\(false\)/);
  assert.match(cart, /if \(!hydrated\) return;/);
});

test('add to cart is still gated on a resolved, in-stock variant', () => {
  // Moving the button must not have loosened what it refuses to add.
  const src = code(LIST);
  assert.match(src, /disabled=\{!resolvedVariant \|\| outOfStock \|\| atAvailableLimit\}/);
  assert.match(src, /if \(!resolvedVariant \|\| outOfStock \|\| atAvailableLimit\)/);
});

// ---------- an image-less product still renders as a product ----------

test('the card always reserves its media slot', () => {
  const card = cardBranch();
  // Previously `{primaryMedia && (...)}` meant a product with no media
  // rendered no media block at all, so those cards were a different
  // height from their neighbours.
  assert.ok(
    !/\{primaryMedia && \(/.test(card),
    'the media block must not be conditionally omitted entirely',
  );
  assert.match(card, /primaryMedia \?/, 'it must choose between a thumbnail and a placeholder');
  assert.match(card, /dict\.products\.noImage/, 'and name the empty state in the active locale');
});

test('the cart falls back to a placeholder instead of dropping the thumbnail', () => {
  const cart = code(CART);
  assert.match(cart, /item\.imageUrl \?/);
  assert.match(cart, /dict\.products\.noImage/);
});

test('the placeholder is decorative, not announced as an image', () => {
  const cart = source(CART);
  const index = cart.indexOf('dict.products.noImage');
  assert.ok(index > 0);
  const block = cart.slice(Math.max(0, index - 400), index);
  assert.match(block, /aria-hidden="true"/, 'a screen reader already has the product name');
});

// ---------- the merchant can find image-less products ----------

test('the catalog flags a product with no media', () => {
  const catalog = source('src/app/tenant-admin/catalog/page.tsx');
  assert.match(catalog, /product\.media\.length === 0/, 'it must test for zero media');
  assert.match(catalog, /Thiếu ảnh/, 'and label it');
  // A warning, not an error: CSV import allows zero media by design, so
  // such a product is incomplete rather than invalid.
  //
  // Board 30 added a quick-filter chip reading "Thiếu ảnh" too (so a
  // merchant can filter the whole list down to these, not only see the
  // flag per row), which now textually precedes the per-row badge this
  // test actually cares about — lastIndexOf finds that later, per-row
  // occurrence instead.
  const index = catalog.lastIndexOf('Thiếu ảnh');
  const block = catalog.slice(Math.max(0, index - 200), index + 80);
  assert.match(block, /tone="warning"/);
});

test('nothing claims a product without an image cannot be sold', () => {
  // The flag is informational. Blocking activation would break CSV
  // import, which is explicitly allowed to create products with no
  // media — so the application must not pretend otherwise.
  const catalog = source('src/app/tenant-admin/catalog/page.tsx');
  for (const forbidden of [/cannot be sold/i, /không thể bán/i, /blocked from sale/i]) {
    assert.ok(!forbidden.test(catalog), `${forbidden} is a claim nothing enforces`);
  }
});
