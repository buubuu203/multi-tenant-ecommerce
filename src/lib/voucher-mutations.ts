import { getScopedDb } from "./db/tenant-db";
import { prisma } from "./prisma";
import type { ActionResult } from "./action-result";
import type { VoucherScope } from "./vouchers";

export type VoucherInput = {
  triggerType: "code" | "automatic";
  code: string;
  label: string;
  discountType: "percentage" | "fixed_amount";
  discountValue: string;
  scope: VoucherScope;
  productIds: string[];
  minOrderAmount: string;
  maxDiscount: string;
  maxUses: string;
  startsAt: string;
  endsAt: string;
  enabled: boolean;
};

function parseOptionalInt(value: string, label: string): { value: number | null } | { error: string } {
  const trimmed = value.trim();
  if (!trimmed) return { value: null };
  if (!/^\d+$/.test(trimmed)) return { error: `${label} phải là số nguyên.` };
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n < 0) return { error: `${label} phải là số nguyên không âm.` };
  return { value: n };
}

function parseOptionalDate(value: string, label: string): { date: Date | null } | { error: string } {
  const trimmed = value.trim();
  if (!trimmed) return { date: null };
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return { error: `${label} không hợp lệ.` };
  return { date };
}

function validateVoucherInput(input: VoucherInput) {
  const triggerType = input.triggerType === "automatic" ? "automatic" as const : "code" as const;

  let code: string | null = null;
  let label: string | null = null;

  if (triggerType === "code") {
    const rawCode = input.code.trim().toUpperCase();
    if (!rawCode) return { error: "Vui lòng nhập mã khuyến mãi." };
    if (!/^[A-Z0-9_-]+$/.test(rawCode)) return { error: "Mã chỉ được chứa chữ, số, gạch ngang và gạch dưới." };
    if (rawCode.length > 32) return { error: "Mã tối đa 32 ký tự." };
    code = rawCode;
  } else {
    const rawLabel = input.label.trim();
    if (!rawLabel) return { error: "Khuyến mãi tự động cần có nhãn hiển thị." };
    if (rawLabel.length > 100) return { error: "Nhãn tối đa 100 ký tự." };
    label = rawLabel;
  }

  if (!["percentage", "fixed_amount"].includes(input.discountType)) {
    return { error: "Loại giảm giá không hợp lệ." };
  }

  const scope = input.scope === "product" ? "product" as const : "order" as const;
  if (scope === "product" && input.productIds.length === 0) {
    return { error: "Khuyến mãi theo sản phẩm cần chọn ít nhất một sản phẩm." };
  }

  const rawValue = input.discountValue.trim();
  if (!/^\d+$/.test(rawValue)) return { error: "Giá trị giảm phải là số nguyên." };
  const discountValue = Number(rawValue);
  if (input.discountType === "percentage") {
    if (discountValue < 1 || discountValue > 100) return { error: "Phần trăm giảm phải từ 1 đến 100." };
  } else {
    if (discountValue < 1) return { error: "Số tiền giảm phải từ 1 ₫ trở lên." };
  }

  const minResult = parseOptionalInt(input.minOrderAmount, "Đơn tối thiểu");
  if ("error" in minResult) return minResult;
  const maxDiscountResult = parseOptionalInt(input.maxDiscount, "Giảm tối đa");
  if ("error" in maxDiscountResult) return maxDiscountResult;
  const maxUsesResult = parseOptionalInt(input.maxUses, "Số lần dùng tối đa");
  if ("error" in maxUsesResult) return maxUsesResult;

  const startsAtResult = parseOptionalDate(input.startsAt, "Ngày bắt đầu");
  if ("error" in startsAtResult) return startsAtResult;
  const endsAtResult = parseOptionalDate(input.endsAt, "Ngày kết thúc");
  if ("error" in endsAtResult) return endsAtResult;

  if (startsAtResult.date && endsAtResult.date && startsAtResult.date >= endsAtResult.date) {
    return { error: "Ngày bắt đầu phải trước ngày kết thúc." };
  }

  return {
    triggerType,
    code,
    label,
    discountType: input.discountType,
    discountValue,
    scope,
    productIds: input.productIds,
    minOrderAmount: minResult.value,
    maxDiscount: maxDiscountResult.value,
    maxUses: maxUsesResult.value,
    startsAt: startsAtResult.date,
    endsAt: endsAtResult.date,
    enabled: input.enabled,
  };
}

export async function createVoucher(
  tenantId: string,
  input: VoucherInput,
): Promise<ActionResult<{ id: string }>> {
  const validated = validateVoucherInput(input);
  if ("error" in validated) return { success: false, error: validated.error };

  const db = getScopedDb(tenantId);
  if (validated.code) {
    const existing = await db.voucher.findUnique({
      where: { tenantId_code: { tenantId, code: validated.code } },
    });
    if (existing) return { success: false, error: "Đã có khuyến mãi dùng mã này." };
  }
  if (validated.label) {
    const existing = await db.voucher.findUnique({
      where: { tenantId_label: { tenantId, label: validated.label } },
    });
    if (existing) return { success: false, error: "Đã có khuyến mãi dùng nhãn này." };
  }

  const { productIds, ...voucherData } = validated;

  try {
    const voucher = await db.voucher.create({
      data: {
        tenantId,
        ...voucherData,
        products: productIds.length > 0
          ? { create: productIds.map((productId) => ({ productId })) }
          : undefined,
      },
    });
    return { success: true, data: { id: voucher.id } };
  } catch (e) {
    console.error("createVoucher failed:", e);
    return { success: false, error: "Có lỗi xảy ra khi tạo khuyến mãi." };
  }
}

export async function updateVoucher(
  tenantId: string,
  voucherId: string,
  input: VoucherInput,
): Promise<ActionResult> {
  const validated = validateVoucherInput(input);
  if ("error" in validated) return { success: false, error: validated.error };

  const db = getScopedDb(tenantId);
  const existing = await db.voucher.findUnique({ where: { id: voucherId, tenantId } });
  if (!existing) return { success: false, error: "Không tìm thấy khuyến mãi." };

  if (validated.code && validated.code !== existing.code) {
    const duplicate = await db.voucher.findUnique({
      where: { tenantId_code: { tenantId, code: validated.code } },
    });
    if (duplicate) return { success: false, error: "Đã có khuyến mãi dùng mã này." };
  }
  if (validated.label && validated.label !== existing.label) {
    const duplicate = await db.voucher.findUnique({
      where: { tenantId_label: { tenantId, label: validated.label } },
    });
    if (duplicate) return { success: false, error: "Đã có khuyến mãi dùng nhãn này." };
  }

  const { productIds, ...voucherData } = validated;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.voucher.update({
        where: { id: voucherId, tenantId },
        data: voucherData,
      });
      await tx.voucherProduct.deleteMany({ where: { voucherId, voucher: { tenantId } } });
      if (productIds.length > 0) {
        await tx.voucherProduct.createMany({
          data: productIds.map((productId) => ({ voucherId, productId })),
        });
      }
    });
    return { success: true, data: undefined };
  } catch (e) {
    console.error("updateVoucher failed:", e);
    return { success: false, error: "Có lỗi xảy ra khi lưu khuyến mãi." };
  }
}

export async function deleteVoucher(tenantId: string, voucherId: string): Promise<ActionResult> {
  const db = getScopedDb(tenantId);
  try {
    await db.voucher.deleteMany({ where: { id: voucherId, tenantId } });
    return { success: true, data: undefined };
  } catch (e) {
    console.error("deleteVoucher failed:", e);
    return { success: false, error: "Có lỗi xảy ra khi xóa khuyến mãi." };
  }
}

export async function listVouchers(tenantId: string) {
  const db = getScopedDb(tenantId);
  return db.voucher.findMany({
    where: { tenantId },
    include: {
      products: {
        select: { productId: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}
