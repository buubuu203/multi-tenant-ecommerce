import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { renderDescriptionMarkdown } from "@/lib/markdown";
import { applyDiscount } from "@/lib/discounts";

export type TenantProductVariantOption = {
  variantOptionId: string;
  optionName: string;
  variantOptionValueId: string;
  valueLabel: string;
};

export type TenantProductVariant = {
  id: string;
  // Product Discount (V1): the EFFECTIVE price — already discounted, if
  // the product has an active discount — computed server-side via the
  // same applyDiscount() helper order-mutations.ts uses to actually
  // charge, so display and charge can never disagree. `originalPrice` is
  // only ever set (non-null) when a discount is currently active; it is
  // NOT "the price before some historical discount," it's "what you'd
  // pay without today's discount."
  price: number;
  originalPrice: number | null;
  discountPercent: number | null;
  discountAmount: number;
  sku: string | null;
  // Only ever used to detect the pre-existing simple-product sentinel
  // (combinationKey === ""), the same convention already established in
  // product-mutations.ts and the Tenant Admin UI — never used to resolve a
  // customer's option selection to a variant. See resolveVariant() in
  // ProductList.tsx, which matches purely on `options` (real
  // ProductVariantOptionValue relationships), never on this field.
  combinationKey: string;
  options: TenantProductVariantOption[];
  // Step 39: derived stock availability (onHand - reserved) for this
  // variant's Inventory row, at read time. Deliberately the ONLY inventory
  // number exposed to the storefront — raw onHand/reserved are Tenant
  // Admin-only concepts (see tenant-admin/page.tsx's StockControl) and
  // must never reach customer-facing code. 0 if no Inventory row exists
  // for this variant (should not happen in practice — every variant gets
  // one at creation time — but treated as "nothing available" rather than
  // throwing, since this is a read path serving a public page).
  available: number;
};

export type TenantProductMedia = {
  id: string;
  type: "image" | "video";
  url: string;
  sortOrder: number;
};

export type TenantProduct = {
  id: string;
  name: string;
  weightGrams: number;
  category: string | null;
  // Product Description Rich Text: Product.description is stored as plain
  // Markdown in the database (no schema change), but this purpose-built
  // read shape hands the storefront ALREADY-SANITIZED HTML, never the raw
  // Markdown string — rendered once here (server-side, via
  // renderDescriptionMarkdown()) rather than in ProductList.tsx, which is a
  // Client Component and must never bundle the Markdown parser/sanitizer
  // into client JS. null means the merchant hasn't set a description.
  descriptionHtml: string | null;
  // Plain-text teaser for the product CARD (line-clamped, no room for real
  // formatting) — derived from the already-sanitized descriptionHtml by
  // stripping tags, never from the raw Markdown directly. Safe to do this
  // way (not a second security boundary) since the input has already
  // passed through renderDescriptionMarkdown()'s sanitizer by this point.
  descriptionExcerpt: string | null;
  // Step 50: ordered media gallery (replaces Step 44's single imageUrl
  // field — there is no separate "primary image" field: the first item
  // (sortOrder 0) IS the primary media everywhere the app needs one, per
  // the approved design's "don't duplicate the URL into multiple places"
  // rule. Empty array means no media set.
  media: TenantProductMedia[];
  variants: TenantProductVariant[];
  discountEndsAt: string | null;
  soldCount: number;
  isFeatured: boolean;
  createdAt: string;
};

// Same pattern as get-current-tenant.ts: reads the trusted x-tenant-id
// header (resolved by src/proxy.ts from the verified request hostname) and
// queries the plain prisma client with an explicit tenantId filter. Not
// getScopedDb() — the storefront only ever handles the single
// hostname-resolved tenant, so there is no "other tenant" reachable from
// this code path in the first place (same reasoning as get-current-tenant.ts).
//
// Loads products with their non-archived variants and each variant's
// option-value pairs, then resolves option/value display names via two
// tenant-scoped lookups (not per-product/per-variant — a flat, constant
// number of extra queries regardless of how many products/variants exist,
// so this does not introduce an N+1 pattern). combinationKey is fetched
// only to preserve the existing simple-product detection convention; it is
// never used for selection resolution.
export async function getTenantProducts(): Promise<TenantProduct[]> {
  const headerList = await headers();
  const tenantId = headerList.get("x-tenant-id");

  if (!tenantId) {
    return [];
  }

  const [products, variantOptions, variantOptionValues] = await Promise.all([
    prisma.product.findMany({
      // Same "has something to sell" rule the single-product read applies.
      // Without it the grid and the related-products rail would keep
      // linking to a product whose page now returns 404.
      where: { tenantId, status: "active", variants: { some: { status: { not: "archived" } } } },
      orderBy: { createdAt: "asc" },
      include: {
        variants: {
          where: { status: { not: "archived" } },
          include: { optionValues: true },
        },
        media: { orderBy: { sortOrder: "asc" } },
        discount: true,
        category: true,
      },
    }),
    prisma.variantOption.findMany({ where: { tenantId } }),
    prisma.variantOptionValue.findMany({ where: { tenantId } }),
  ]);

  const optionNameById = new Map(variantOptions.map((o) => [o.id, o.name]));
  const valueLabelById = new Map(variantOptionValues.map((v) => [v.id, v.value]));

  // Step 39: one flat, tenant-scoped Inventory read alongside the two
  // option/value lookups above — same "constant number of extra queries,
  // not per-product/per-variant" N+1-avoidance reasoning already
  // documented for variantOptions/variantOptionValues. Explicit tenantId
  // filter, same trust boundary as the rest of this function (plain
  // prisma client, not getScopedDb() — see this function's own doc
  // comment for why).
  const [inventoryRows, soldAgg] = await Promise.all([
    prisma.inventory.findMany({ where: { tenantId } }),
    prisma.orderItem.groupBy({
      by: ['productVariantId'],
      where: { order: { tenantId, status: { not: 'cancelled' } } },
      _sum: { quantity: true },
    }),
  ]);
  const availableByVariant = new Map(inventoryRows.map((inv) => [inv.productVariantId, inv.onHand - inv.reserved]));
  const soldByVariant = new Map(soldAgg.map((row) => [row.productVariantId, row._sum.quantity ?? 0]));

  return products.map((product) => {
    const soldCount = product.variants.reduce((sum, v) => sum + (soldByVariant.get(v.id) ?? 0), 0);
    return mapTenantProduct(product, optionNameById, valueLabelById, availableByVariant, false, soldCount);
  });
}

// Raw shape shared by both getTenantProducts()'s and getTenantProduct()'s
// underlying Prisma queries (same `include`) — factored out purely to
// avoid duplicating the option/value/availability mapping logic between
// the two, not a new abstraction over anything else.
type RawTenantProduct = {
  id: string;
  name: string;
  weightGrams: number;
  createdAt: Date;
  isFeatured: boolean;
  category: { name: string } | null;
  description: string | null;
  media: { id: string; type: string; url: string; sortOrder: number }[];
  // Product Discount (V1): at most one row, per Discount.@@unique([productId]).
  discount: { discountType: "percentage" | "fixed_amount"; discountValue: number; enabled: boolean; startsAt: Date | null; endsAt: Date | null } | null;
  variants: {
    id: string;
    price: number;
    sku: string | null;
    combinationKey: string;
    optionValues: { variantOptionId: string; variantOptionValueId: string }[];
  }[];
};

function mapTenantProduct(
  product: RawTenantProduct,
  optionNameById: Map<string, string>,
  valueLabelById: Map<string, string>,
  availableByVariant: Map<string, number>,
  includeDescriptionHtml: boolean,
  soldCount = 0,
): TenantProduct {
  const descriptionHtml = product.description ? renderDescriptionMarkdown(product.description) : null;

  return {
    id: product.id,
    name: product.name,
    weightGrams: product.weightGrams,
    category: product.category?.name ?? null,
    descriptionHtml: includeDescriptionHtml ? descriptionHtml : null,
    descriptionExcerpt: product.description
      ? descriptionHtml?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || null
      : null,
    discountEndsAt: product.discount?.endsAt?.toISOString() ?? null,
    soldCount,
    isFeatured: product.isFeatured,
    createdAt: product.createdAt.toISOString(),
    media: product.media.map((m) => ({ id: m.id, type: m.type as "image" | "video", url: m.url, sortOrder: m.sortOrder })),
    variants: product.variants.map((variant) => {
      // Product Discount (V1): the exact same applyDiscount() call
      // order-mutations.ts uses to actually charge — display and charge
      // share one implementation, never two that could drift apart.
      const { finalPrice, originalPrice, discountPercent, discountAmount } = applyDiscount(variant.price, product.discount);
      const hasDiscount = discountPercent !== null || discountAmount > 0;
      return {
      id: variant.id,
      price: finalPrice,
      originalPrice: hasDiscount ? originalPrice : null,
      discountPercent,
      discountAmount,
      sku: variant.sku,
      combinationKey: variant.combinationKey,
      options: variant.optionValues.map((ov) => ({
        variantOptionId: ov.variantOptionId,
        optionName: optionNameById.get(ov.variantOptionId) ?? "?",
        variantOptionValueId: ov.variantOptionValueId,
        valueLabel: valueLabelById.get(ov.variantOptionValueId) ?? "?",
      })),
      available: availableByVariant.get(variant.id) ?? 0,
      };
    }),
  };
}

/**
 * Step 46: single-product lookup for the product detail page
 * (/products/[productId]). Same tenant trust boundary and query shape as
 * getTenantProducts() (plain prisma client + explicit tenantId filter,
 * trusted x-tenant-id header) — just scoped to one product id instead of
 * every active product. Returns null for: nonexistent id, a product
 * belonging to another tenant, or a `draft` product — all three
 * indistinguishable to the caller, same "don't leak which reason" posture
 * already used by getOrderForCustomer() (Step 42). Archived variants are
 * excluded from the result exactly as in getTenantProducts().
 */
export async function getTenantProduct(productId: string): Promise<TenantProduct | null> {
  const headerList = await headers();
  // The ONLY source of tenant identity: the x-tenant-id header src/proxy.ts
  // derived from the verified request hostname. Never a query param, cookie,
  // request body or anything else client-controlled.
  const tenantId = headerList.get("x-tenant-id");

  if (!tenantId) {
    return null;
  }

  return getTenantProductForTenant(tenantId, productId);
}

/**
 * The visibility decision itself, with tenantId passed in explicitly so it
 * can be exercised against a real database without a request context — the
 * same reason resolveTenantAdminAuthorization() was split out of
 * requireTenantAdmin().
 *
 * Returns null, indistinguishably, for a blank or malformed id, a
 * nonexistent id, a draft product, a product belonging to another tenant,
 * and an active product with no non-archived variant left to sell. The
 * route turns that null into notFound(), so every one of those cases is
 * one real 404 that reveals nothing about which case occurred.
 *
 * Callers must pass a tenantId they have already established from trusted
 * request context; this function does not and cannot verify its provenance.
 */
export async function getTenantProductForTenant(
  tenantId: string,
  productId: string,
): Promise<TenantProduct | null> {
  if (!tenantId.trim() || !productId.trim()) {
    return null;
  }

  const product = await prisma.product.findFirst({
    // Both id AND tenantId AND status are required to match: a correct id
    // belonging to a different tenant, or a non-active product, resolves to
    // null exactly as a nonexistent id does.
    where: { id: productId, tenantId, status: "active" },
    include: {
      variants: {
        where: { status: { not: "archived" } },
        include: { optionValues: true },
      },
      media: { orderBy: { sortOrder: "asc" } },
      discount: true,
      category: true,
    },
  });
  if (!product) {
    return null;
  }

  // A product with nothing purchasable is not a public product page.
  // `variants` above is already filtered to non-archived rows, so an empty
  // list means every variant was archived, or the product never had one.
  // There is no price to show, no Offer to emit and nothing to add to a
  // cart, so this resolves to null and the route turns it into the same
  // real 404 as a nonexistent or cross-tenant id — indistinguishably, so
  // the 404 still reveals nothing about which case occurred.
  //
  // Checked here rather than after mapping so an unsellable product also
  // skips the three option/inventory queries below.
  //
  // DELIBERATELY NOT a stock check: an out-of-stock variant still exists
  // and still has a price, and the storefront shows it with an "Out of
  // stock" button on purpose. Making stock drive the status code would
  // flap a product URL between 200 and 404 as inventory moves, which is
  // worse for crawlers and for a customer who wants to see the product.
  if (product.variants.length === 0) {
    return null;
  }

  const variantOptionIds = new Set<string>();
  const variantOptionValueIds = new Set<string>();
  for (const variant of product.variants) {
    for (const ov of variant.optionValues) {
      variantOptionIds.add(ov.variantOptionId);
      variantOptionValueIds.add(ov.variantOptionValueId);
    }
  }

  const [variantOptions, variantOptionValues, inventoryRows] = await Promise.all([
    variantOptionIds.size > 0
      ? prisma.variantOption.findMany({ where: { tenantId, id: { in: [...variantOptionIds] } } })
      : Promise.resolve([]),
    variantOptionValueIds.size > 0
      ? prisma.variantOptionValue.findMany({ where: { tenantId, id: { in: [...variantOptionValueIds] } } })
      : Promise.resolve([]),
    prisma.inventory.findMany({ where: { tenantId, productVariantId: { in: product.variants.map((v) => v.id) } } }),
  ]);

  const optionNameById = new Map(variantOptions.map((o) => [o.id, o.name]));
  const valueLabelById = new Map(variantOptionValues.map((v) => [v.id, v.value]));
  const availableByVariant = new Map(inventoryRows.map((inv) => [inv.productVariantId, inv.onHand - inv.reserved]));

  return mapTenantProduct(product, optionNameById, valueLabelById, availableByVariant, true);
}
