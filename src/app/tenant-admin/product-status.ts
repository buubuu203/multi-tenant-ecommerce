export const PRODUCT_STATUSES = ["draft", "active"] as const;

// Visible labels only — the <option>/<select> VALUE submitted to
// createProductAction/updateProductAction stays the raw English enum
// (ProductStatus in prisma/schema.prisma), since that's what the Server
// Action and the database expect. Only the text an operator reads is
// Vietnamese. "archived" is deliberately absent: it is not a member of
// ProductStatus at all (see BulkDeleteProductsForm.tsx's doc comment) —
// it only exists on the separate ProductVariantStatus enum.
export const PRODUCT_STATUS_LABELS: Record<(typeof PRODUCT_STATUSES)[number], string> = {
  draft: "Bản nháp",
  active: "Đang bán",
};
