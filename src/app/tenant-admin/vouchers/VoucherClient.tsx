"use client";

import { useActionState, useState } from "react";
import { createVoucherAction, updateVoucherAction, deleteVoucherAction } from "./actions";
import {
  adminInputClassName,
  adminLabelClassName,
  adminButtonPrimaryClassName,
  adminButtonSecondaryClassName,
  adminButtonDangerClassName,
} from "../styles";
import { DateTimePicker } from "@/components/DateTimePicker";

function formatVnd(price: number): string {
  return `${price.toLocaleString("vi-VN")} ₫`;
}

type ProductOption = { id: string; name: string };

type VoucherData = {
  id: string;
  triggerType: string;
  code: string | null;
  label: string | null;
  discountType: string;
  discountValue: number;
  scope: string;
  products: { productId: string }[];
  minOrderAmount: number | null;
  maxDiscount: number | null;
  maxUses: number | null;
  usedCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  enabled: boolean;
  createdAt: Date;
};

/**
 * Board 20 review note (phát hiện trên local): a voucher can be
 * "enabled" and still not actually running — scheduled for later, past
 * its end date, or out of uses — and a bare "Inactive" badge didn't say
 * which. This names the real reason, computed from data already on the
 * row (no new query, no API call).
 */
function voucherStatusInfo(voucher: VoucherData): {
  label: string;
  tone: "success" | "neutral" | "warning";
} {
  const now = new Date();
  if (!voucher.enabled) return { label: "Đã tắt", tone: "neutral" };
  if (voucher.startsAt && now < voucher.startsAt) {
    return { label: "Đã lên lịch — chưa tới ngày bắt đầu", tone: "warning" };
  }
  if (voucher.endsAt && now > voucher.endsAt) {
    return { label: "Hết hạn", tone: "neutral" };
  }
  if (voucher.maxUses !== null && voucher.usedCount >= voucher.maxUses) {
    return { label: "Đã dùng hết lượt", tone: "neutral" };
  }
  return { label: "Đang chạy", tone: "success" };
}

const STATUS_TONE_CLASS: Record<"success" | "neutral" | "warning", string> = {
  success:
    "border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-400",
  neutral: "border-border bg-surface-muted text-muted-foreground",
  warning:
    "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-400",
};

function formatDateRange(startsAt: Date | null, endsAt: Date | null): string | null {
  if (!startsAt && !endsAt) return null;
  if (startsAt && endsAt) {
    return `${startsAt.toLocaleDateString("vi-VN")} – ${endsAt.toLocaleDateString("vi-VN")}`;
  }
  if (startsAt) return `Từ ${startsAt.toLocaleDateString("vi-VN")}`;
  return `Đến ${endsAt!.toLocaleDateString("vi-VN")}`;
}

function ProductPicker({
  products,
  selectedIds,
  onChange,
}: {
  products: ProductOption[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const filtered = search
    ? products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    : products;

  return (
    <div className="flex flex-col gap-2">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Tìm sản phẩm…"
        className={adminInputClassName}
      />
      <div className="max-h-40 overflow-y-auto rounded-md border border-border">
        {filtered.length === 0 ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">Không tìm thấy sản phẩm</p>
        ) : (
          filtered.map((p) => (
            <label
              key={p.id}
              className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-surface-muted"
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(p.id)}
                onChange={(e) => {
                  if (e.target.checked) {
                    onChange([...selectedIds, p.id]);
                  } else {
                    onChange(selectedIds.filter((id) => id !== p.id));
                  }
                }}
                className="size-3.5 rounded border-border"
              />
              <span className="truncate">{p.name}</span>
            </label>
          ))
        )}
      </div>
      {selectedIds.length > 0 && (
        <p className="text-xs text-muted-foreground">Đã chọn {selectedIds.length} sản phẩm</p>
      )}
    </div>
  );
}

function VoucherFormFields({
  defaults,
  products,
}: {
  defaults?: VoucherData;
  products: ProductOption[];
}) {
  const [triggerType, setTriggerType] = useState(defaults?.triggerType ?? "code");
  const [discountType, setDiscountType] = useState(defaults?.discountType ?? "percentage");
  const [scope, setScope] = useState(defaults?.scope ?? "order");
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>(
    defaults?.products.map((p) => p.productId) ?? [],
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">Cách áp dụng</span>
        <input type="hidden" name="triggerType" value={triggerType} />
        <div className="flex gap-3">
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="radio"
              checked={triggerType === "code"}
              onChange={() => setTriggerType("code")}
              className="size-3.5"
            />
            Mã nhập tay
          </label>
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="radio"
              checked={triggerType === "automatic"}
              onChange={() => setTriggerType("automatic")}
              className="size-3.5"
            />
            Tự động
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          Mã nhập tay: khách nhập ở giỏ hàng. Tự động: áp dụng khi đủ điều kiện, không cần nhập.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {triggerType === "code" ? (
          <label className={adminLabelClassName}>
            Mã
            <input
              name="code"
              defaultValue={defaults?.code ?? ""}
              placeholder="VD: SALE10"
              required
              className={`${adminInputClassName} uppercase`}
            />
            <span className="text-xs font-normal text-muted-foreground">Chỉ chữ và số, không dấu</span>
          </label>
        ) : (
          <label className={adminLabelClassName}>
            Nhãn hiển thị cho khách
            <input
              name="label"
              defaultValue={defaults?.label ?? ""}
              placeholder="VD: Miễn phí vận chuyển đơn từ 500K"
              required
              className={adminInputClassName}
            />
          </label>
        )}
        <label className={adminLabelClassName}>
          Loại giảm
          <select
            name="discountType"
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value)}
            className={adminInputClassName}
          >
            <option value="percentage">Phần trăm (%)</option>
            <option value="fixed_amount">Số tiền cố định (₫)</option>
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">Phạm vi</span>
        <div className="flex gap-3">
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="radio"
              name="scope"
              value="order"
              checked={scope === "order"}
              onChange={() => setScope("order")}
              className="size-3.5"
            />
            Toàn đơn
          </label>
          <label className="flex items-center gap-1.5 text-sm">
            <input
              type="radio"
              name="scope"
              value="product"
              checked={scope === "product"}
              onChange={() => setScope("product")}
              className="size-3.5"
            />
            Sản phẩm cụ thể
          </label>
        </div>
      </div>

      {scope === "product" && (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">Sản phẩm áp dụng</span>
          <ProductPicker
            products={products}
            selectedIds={selectedProductIds}
            onChange={setSelectedProductIds}
          />
          {selectedProductIds.map((id) => (
            <input key={id} type="hidden" name="productIds" value={id} />
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <label className={adminLabelClassName}>
          {discountType === "percentage" ? "Giảm bao nhiêu %" : "Số tiền (₫)"}
          <input
            name="discountValue"
            type="number"
            min={1}
            max={discountType === "percentage" ? 100 : undefined}
            defaultValue={defaults?.discountValue ?? ""}
            required
            className={adminInputClassName}
          />
        </label>
        <label className={adminLabelClassName}>
          Đơn tối thiểu (₫)
          <input
            name="minOrderAmount"
            type="number"
            min={0}
            defaultValue={defaults?.minOrderAmount ?? ""}
            placeholder="Để trống = không điều kiện"
            className={adminInputClassName}
          />
        </label>
        {discountType === "percentage" && (
          <label className={adminLabelClassName}>
            Giảm tối đa (₫)
            <input
              name="maxDiscount"
              type="number"
              min={0}
              defaultValue={defaults?.maxDiscount ?? ""}
              placeholder="Tùy chọn, giới hạn số tiền giảm"
              className={adminInputClassName}
            />
          </label>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={adminLabelClassName}>
          Số lần dùng tối đa
          <input
            name="maxUses"
            type="number"
            min={1}
            defaultValue={defaults?.maxUses ?? ""}
            placeholder="Để trống = không giới hạn"
            className={adminInputClassName}
          />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">Bắt đầu</span>
          <DateTimePicker
            name="startsAt"
            defaultValue={defaults?.startsAt ?? null}
            placeholder="Không giới hạn"
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">Kết thúc</span>
          <DateTimePicker
            name="endsAt"
            defaultValue={defaults?.endsAt ?? null}
            placeholder="Không giới hạn"
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={defaults?.enabled ?? true}
          className="size-4 rounded border-border"
        />
        Bật
      </label>
    </>
  );
}

export function VoucherForm({ products }: { products: ProductOption[] }) {
  const [state, formAction, pending] = useActionState(
    async (_prev: unknown, formData: FormData) => createVoucherAction(formData),
    null,
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <VoucherFormFields products={products} />
      <div>
        <button type="submit" disabled={pending} className={adminButtonPrimaryClassName}>
          {pending ? "Đang tạo…" : "Tạo khuyến mãi"}
        </button>
      </div>
      {state && !state.success && (
        <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}
    </form>
  );
}

export function VoucherRow({ voucher, products }: { voucher: VoucherData; products: ProductOption[] }) {
  const [editing, setEditing] = useState(false);
  const [updateState, updateAction, updatePending] = useActionState(
    async (_prev: unknown, formData: FormData) => {
      const result = await updateVoucherAction(voucher.id, formData);
      if (result.success) setEditing(false);
      return result;
    },
    null,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    async (_prev: unknown) => deleteVoucherAction(voucher.id),
    null,
  );

  const status = voucherStatusInfo(voucher);
  const dateRange = formatDateRange(voucher.startsAt, voucher.endsAt);

  const targetedProductNames = voucher.products
    .map((vp) => products.find((p) => p.id === vp.productId)?.name)
    .filter(Boolean);

  if (editing) {
    return (
      <div className="p-5 sm:p-6">
        <form action={updateAction} className="flex flex-col gap-4">
          <VoucherFormFields defaults={voucher} products={products} />
          <div className="flex gap-2">
            <button type="submit" disabled={updatePending} className={adminButtonPrimaryClassName}>
              {updatePending ? "Đang lưu…" : "Lưu"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className={adminButtonSecondaryClassName}>
              Hủy
            </button>
          </div>
          {updateState && !updateState.success && (
            <p className="text-sm text-red-600 dark:text-red-400">{updateState.error}</p>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold">
            {voucher.triggerType === "automatic" ? (voucher.label ?? "Tự động") : voucher.code}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_TONE_CLASS[status.tone]}`}
          >
            {status.label}
          </span>
          <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted-foreground">
            {voucher.triggerType === "automatic" ? "Tự động" : "Mã"}
          </span>
          <span className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-xs text-muted-foreground">
            {voucher.scope === "product" ? "Sản phẩm" : "Toàn đơn"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {voucher.discountType === "percentage"
            ? `Giảm ${voucher.discountValue}%`
            : `Giảm ${formatVnd(voucher.discountValue)}`}
          {voucher.minOrderAmount ? ` · tối thiểu ${formatVnd(voucher.minOrderAmount)}` : ""}
          {voucher.maxDiscount ? ` · tối đa ${formatVnd(voucher.maxDiscount)}` : ""}
          {voucher.maxUses !== null
            ? ` · dùng ${voucher.usedCount}/${voucher.maxUses}`
            : ` · đã dùng ${voucher.usedCount}`}
          {dateRange ? ` · ${dateRange}` : ""}
        </p>
        {targetedProductNames.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Áp dụng cho: {targetedProductNames.join(", ")}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setEditing(true)} className={adminButtonSecondaryClassName}>
          Sửa
        </button>
        <form action={deleteAction}>
          <button type="submit" disabled={deletePending} className={adminButtonDangerClassName}>
            {deletePending ? "…" : "Xóa"}
          </button>
        </form>
      </div>
      {deleteState && !deleteState.success && (
        <p className="w-full text-sm text-red-600 dark:text-red-400">{deleteState.error}</p>
      )}
    </div>
  );
}
