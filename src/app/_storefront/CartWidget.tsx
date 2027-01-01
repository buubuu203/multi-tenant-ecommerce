"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { tenantAccentStyle } from "@/components/TenantTheme";
import { Icon } from "./Icon";
import type { ResolvedBranding } from "./resolve-branding";
import { useCart } from "./cart-context";
import { checkoutAction, getCurrentCartPrices, validateVoucherAction, findAutoPromotionAction } from "./checkout-actions";
import type { AutoPromotionResult } from "./checkout-actions";
import { reconcileCartPrices, PRICE_CHANGE_NOTICE } from "@/lib/cart-reconcile";
import { useConsent } from "./consent-context";
import { trackCheckoutStarted, trackOrderPlaced } from "./tracking";
import { filterAddressOptions } from "@/lib/address-search";
import { isValidVietnamesePhone } from "@/lib/validation/phone";
import type { PaymentInstructions } from "@/lib/payments/provider";
import { translatePaymentInstructions } from "@/lib/payments/payment-instructions-i18n";
import type { ShippingMethodOption } from "@/lib/shipping-service";
import { estimateShippingAmount } from "@/lib/shipping-estimate";
import { useDictionary } from "@/lib/i18n/use-dictionary";
import { useOverlayA11y } from "@/components/useOverlayA11y";
import { FreeShippingBar } from "./FreeShippingBar";
import { burstConfetti } from "./confetti";

function formatVnd(price: number): string {
  return `${price.toLocaleString("vi-VN")} ₫`;
}

const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Step 51: labels only — which of these actually appear is driven by
// `enabledPaymentMethods` (server-resolved from TenantPaymentMethod), not
// hardcoded per tenant. All three remain valid PaymentMethod values; a
// tenant simply may not have enabled/configured all of them.
const PAYMENT_LABEL_KEYS: Record<string, [string, string]> = {
  cod: ["cod", "codHint"],
  momo: ["momo", "momoHint"],
  bank_transfer: ["bankTransfer", "bankTransferHint"],
};

const inputClassName = "field-glass";
const errorInputClassName = "field-glass field-glass-error";

function SearchableAddressInput({
  id,
  value,
  options,
  placeholder,
  noResultsText,
  error,
  disabled = false,
  onChange,
}: {
  id: string;
  value: string;
  options: string[];
  placeholder: string;
  noResultsText: string;
  error: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listId = `${id}-options`;
  const filteredOptions = filterAddressOptions(options, value);
  const inputClass = error ? errorInputClassName : inputClassName;

  function selectOption(option: string) {
    onChange(option);
    setActiveIndex(-1);
    setIsOpen(false);
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen && !disabled}
        aria-controls={isOpen && !disabled ? listId : undefined}
        aria-activedescendant={
          activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
        }
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setActiveIndex(-1);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && filteredOptions.length > 0) {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex((index) => Math.min(index + 1, filteredOptions.length - 1));
          } else if (event.key === "ArrowUp" && filteredOptions.length > 0) {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex((index) =>
              index <= 0 ? filteredOptions.length - 1 : index - 1,
            );
          } else if (event.key === "Enter" && isOpen && filteredOptions.length > 0) {
            event.preventDefault();
            selectOption(filteredOptions[activeIndex] ?? filteredOptions[0]);
          } else if (event.key === "Escape") {
            setIsOpen(false);
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        disabled={disabled}
        className={`field-glass-lg ${inputClass} disabled:opacity-50`}
      />
      {isOpen && !disabled && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-lg border shadow-lg"
          style={{
            background: "var(--surface, #fff)",
            borderColor: "var(--border, #e5e7eb)",
            color: "var(--ink)",
          }}
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => (
              <button
                type="button"
                id={`${listId}-${index}`}
                key={option}
                role="option"
                aria-selected={value === option}
                tabIndex={-1}
                onPointerDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectOption(option)}
                className="block w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-black/5"
                style={
                  activeIndex === index
                    ? { background: "var(--field-fill, #f3f4f6)" }
                    : undefined
                }
              >
                {option}
              </button>
            ))
          ) : (
            <p
              role="option"
              aria-selected="false"
              aria-disabled="true"
              className="px-3 py-2 text-sm"
              style={{ color: "var(--ink-2)" }}
            >
              {noResultsText}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

type FieldErrors = Partial<Record<"name" | "email" | "phone" | "address" | "ward" | "city" | "shippingMethod", string>>;

// Vietnam's July 2025 administrative reform collapsed the old
// province/district/ward 3-tier structure into a 2-tier province/ward
// structure (63 provinces -> 34, ~10000 wards -> ~3300) — see
// public/vn-address.json (fetched from a real, current dataset — see
// order-mutations.ts's validateShippingInput comment for why "district"
// is no longer collected at all). Fetched once, lazily, only when the
// drawer is actually opened — no reason to ship/parse ~65KB of address
// data on every storefront page load before a customer ever opens the
// cart.
type VnProvince = { province: string; wards: string[] };

type CheckoutState =
  | { status: "idle" }
  | { status: "validating" }
  | { status: "submitting" }
  | { status: "success"; orderId: string; instructions: PaymentInstructions }
  | { status: "error"; message: string };

// Phase 3 (checkout as a sequence): the drawer's content used to be one
// long scroll — cart, contact, address, shipping method, and payment all
// visible/scrollable at once. The fields and validation are unchanged;
// only how much is shown at a time changed. "success" isn't a step here —
// it's still driven by `checkout.status === "success"`, same as before.
type CheckoutStep = "cart" | "shipping" | "payment";
const STEP_LABEL_KEYS: Record<CheckoutStep, "stepCart" | "stepShipping" | "stepPayment"> = {
  cart: "stepCart",
  shipping: "stepShipping",
  payment: "stepPayment",
};
const STEP_ORDER: CheckoutStep[] = ["cart", "shipping", "payment"];

// Small, self-contained "copy to clipboard" button — used for the order id
// and bank/VA account number in the success panel, where a customer is
// very likely to need to paste the value elsewhere (their banking app).
function CopyButton({ value, label, copiedLabel = "Copied!" }: { value: string; label: string; copiedLabel?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="btn-ghost text-[11px]"
      style={{ minHeight: "28px", padding: "4px 10px" }}
    >
      {copied ? copiedLabel : label}
    </button>
  );
}

// Full-height slide-over drawer: cart review, contact/shipping/payment
// details, and the post-checkout success/payment-instructions view, all in
// one scrollable panel with a sticky header and sticky footer — the
// previous version crammed the same content into a fixed w-80 anchored
// dropdown, which was unusable once the form fields and a QR code were
// both visible at once (see the panel in the screenshot this replaces).
//
// Step 39: availabilityByVariant is a plain id -> available lookup (not
// the full TenantProduct shape — this component only ever needs one
// number per item already in the cart) passed down from page.tsx, since
// CartWidget has no other access to product/inventory data. Used only to
// cap the "+" button client-side; it is a UX convenience, NOT a
// correctness guarantee — inventory can change between this read and
// checkout, and createOrder()'s reserveInventoryInTx() remains the sole
// authority (see handleCheckout below, unchanged from before this step).
// A variant missing from the map (e.g. no longer active) is treated as
// "unknown" rather than "zero" — it does not block incrementing, since a
// stale absence here must never be more restrictive than the real
// checkout-time check.
export function CartWidget({
  branding,
  availabilityByVariant,
  weightGramsByVariant,
  enabledPaymentMethods,
  enabledShippingMethods,
  privacyNoticeVersionId,
}: {
  // Only consumed to restate --accent/--accent-2/--accent-on at the cart
  // drawer's portal root (see the createPortal() call below) — the portal
  // escapes the DOM tree the page's TenantTheme wrapper set those on, so
  // this is the one place in the drawer that needs the tenant's own brand
  // colors passed in explicitly rather than inheriting them.
  branding: ResolvedBranding;
  availabilityByVariant: Record<string, number>;
  weightGramsByVariant: Record<string, number>;
  // Step 51: server-resolved from TenantPaymentMethod (see
  // payment-service.ts's getEnabledPaymentMethods) — UX only, so a
  // customer never sees a method the tenant hasn't configured; the real
  // enforcement is server-side in createOrder(), unaffected by this prop.
  enabledPaymentMethods: string[];
  // V1 Configurable Shipping: server-resolved from TenantShippingMethod
  // (see shipping-service.ts's getEnabledShippingMethods) — same UX-only
  // role as enabledPaymentMethods above. If the method flagged isDefault
  // is disabled/deleted, it simply won't appear here, so no entry has
  // isDefault: true — see the fallback selection logic below.
  enabledShippingMethods: ShippingMethodOption[];
  privacyNoticeVersionId: string | null;
}) {
  const { items, itemCount, updateQuantity, removeItem, clearCart, replacePrices, requestCheckoutOpen } = useCart();
  const dict = useDictionary();
  const { consent } = useConsent();
  const checkoutTracked = useRef(false);
  const paymentDict = dict.payment as Record<string, string>;
  const [open, setOpen] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const prevCountRef = useRef(itemCount);
  const dialogId = useId();
  const dialogTitleId = useId();
  const closeCart = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (itemCount > prevCountRef.current && badgeRef.current) {
      badgeRef.current.classList.remove('bounce');
      void badgeRef.current.offsetWidth;
      badgeRef.current.classList.add('bounce');
    }
    prevCountRef.current = itemCount;
  }, [itemCount]);

  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, '');
    document.title = itemCount > 0 ? `(${itemCount}) ${base}` : base;
    return () => { document.title = base; };
  }, [itemCount]);
  const [checkout, setCheckout] = useState<CheckoutState>({ status: "idle" });
  const [step, setStep] = useState<CheckoutStep>("cart");
  useOverlayA11y(open, closeCart, modalRef);

  // "Mua ngay" (Board 6): the PDP already called addItem() itself before
  // requestCheckout(), so by the time this fires the item is already in
  // `items` — this effect's only job is opening the modal straight to
  // the shipping step, not adding anything.
  useEffect(() => {
    if (!requestCheckoutOpen) return;
    // Subscribing to an external signal (cart-context's requestCheckout
    // token) and syncing local state from it — the exact case this lint
    // rule's own description carves out.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from an external signal, not a synchronization loop
    setOpen(true);
    setStep("shipping");
    if (consent === 'granted' && !checkoutTracked.current) {
      checkoutTracked.current = true;
      trackCheckoutStarted();
    }
  }, [requestCheckoutOpen, consent]);
  // Cart Price Reconciliation: set when the pre-submit price check found
  // a line whose price had moved. Its presence both shows the notice and
  // records that the customer has not yet re-confirmed the new prices.
  const [priceNotice, setPriceNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [consentedPrivacyNoticeVersionId, setConsentedPrivacyNoticeVersionId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>(enabledPaymentMethods[0] ?? "cod");
  // Default to the enabled method flagged isDefault; if none is (see doc
  // comment above), fall back to the first enabled method — this IS the
  // "choose another enabled method appropriately" behavior from the
  // approved design, achieved purely by what's in this list, never by
  // mutating TenantShippingMethod.isDefault itself.
  const [shippingMethodId, setShippingMethodId] = useState<string>(
    enabledShippingMethods.find((m) => m.isDefault)?.id ?? enabledShippingMethods[0]?.id ?? "",
  );
  // Step 32: guest-checkout contact info — no login, no session, no
  // account. Kept as plain component state, same as paymentMethod above.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  // Step 34: order-time shipping address — plain component state, same as
  // the contact-info fields above. No saved addresses, no reuse across
  // orders. `city` and `ward` hold the SELECTED province/ward names
  // (populated from vn-address.json below) — sent as-is to createOrder(),
  // which still expects the same {address, ward, district, city} shape;
  // `district` is always "" now (see order-mutations.ts).
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [ward, setWard] = useState("");
  const [note, setNote] = useState("");

  // Voucher / coupon code state
  const [voucherInput, setVoucherInput] = useState("");
  const [voucherApplied, setVoucherApplied] = useState<{ code: string; discountAmount: number } | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [voucherRevision, setVoucherRevision] = useState(0);

  // Auto-promotion: evaluated when the cart changes and no manual voucher is applied
  const [autoPromoState, setAutoPromoState] = useState<{
    items: typeof items;
    voucherRevision: number;
    result: AutoPromotionResult;
  } | null>(null);
  const autoPromo =
    autoPromoState?.items === items && autoPromoState.voucherRevision === voucherRevision
      ? autoPromoState.result
      : null;
  const privacyConsentAccepted =
    Boolean(privacyNoticeVersionId) &&
    consentedPrivacyNoticeVersionId === privacyNoticeVersionId;

  async function handleApplyVoucher() {
    if (!voucherInput.trim()) return;
    setVoucherRevision((revision) => revision + 1);
    setVoucherLoading(true);
    setVoucherError(null);
    const cartItemsForVoucher = items.map((item) => ({
      productVariantId: item.productVariantId,
      quantity: item.quantity,
    }));
    const result = await validateVoucherAction(voucherInput, subtotal, cartItemsForVoucher);
    setVoucherLoading(false);
    if (result.success) {
      setVoucherApplied({ code: result.data.code ?? voucherInput, discountAmount: result.data.discountAmount });
      setVoucherError(null);
    } else {
      setVoucherApplied(null);
      setVoucherError(result.error);
    }
  }

  function handleRemoveVoucher() {
    setVoucherRevision((revision) => revision + 1);
    setVoucherApplied(null);
    setVoucherInput("");
    setVoucherError(null);
  }

  const [provinces, setProvinces] = useState<VnProvince[]>([]);
  const [addressListLoadFailed, setAddressListLoadFailed] = useState(false);
  useEffect(() => {
    if (!open || provinces.length > 0) return;
    const controller = new AbortController();
    fetch("/vn-address.json", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Address list returned ${res.status}.`);
        return res.json();
      })
      .then((data: VnProvince[]) => {
        setProvinces(data);
        setAddressListLoadFailed(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load the Vietnam address list:", error);
        setAddressListLoadFailed(true);
      });
    return () => controller.abort();
  }, [open, provinces.length]);
  const selectedProvince = provinces.find((p) => p.province === city);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  // Client-side display convenience ONLY — the server independently
  // re-resolves the method by id and re-computes this exact same sum
  // authoritatively in createOrder()/checkoutAction() (V1 Configurable
  // Shipping); this value is never sent to the server as data, only the
  // selected method's id is (see handleCheckout below).
  // Keep the METHOD, not just its amount: "no method chosen yet" and "a
  // method that happens to cost 0" both collapse to 0 and must not be
  // shown the same way — see the summary row below.
  const selectedShippingMethod = enabledShippingMethods.find((m) => m.id === shippingMethodId);
  const canEstimateCartWeight =
    items.length > 0 &&
    items.every((item) => {
      const weightGrams = weightGramsByVariant[item.productVariantId];
      return Number.isSafeInteger(weightGrams) && weightGrams > 0;
    });
  const shippingAmountFor = (method: ShippingMethodOption) =>
    city && canEstimateCartWeight
      ? estimateShippingAmount(
          method.amount,
          city,
          items.map((item) => ({
            weightGrams: weightGramsByVariant[item.productVariantId],
            quantity: item.quantity,
          })),
        )
      : method.amount;
  const selectedShippingAmount = selectedShippingMethod
    ? shippingAmountFor(selectedShippingMethod)
    : 0;

  useEffect(() => {
    if (voucherApplied || items.length === 0) return;
    let cancelled = false;
    const cartItemsForCheck = items.map((item) => ({
      productVariantId: item.productVariantId,
      quantity: item.quantity,
    }));
    const sub = items.reduce((s, item) => s + item.price * item.quantity, 0);
    findAutoPromotionAction(cartItemsForCheck, sub).then((result) => {
      if (!cancelled) setAutoPromoState({ items, voucherRevision, result });
    });
    return () => { cancelled = true; };
  }, [items, voucherApplied, voucherRevision]);

  const activeDiscount = voucherApplied
    ? { label: voucherApplied.code, amount: voucherApplied.discountAmount, isAuto: false }
    : autoPromo
      ? { label: autoPromo.label, amount: autoPromo.discountAmount, isAuto: true }
      : null;
  const total = Math.max(0, subtotal + selectedShippingAmount - (activeDiscount?.amount ?? 0));
  // Board 8: only steps with an actual form (shipping/payment) split into
  // 2 columns against the order-summary footer — the cart step's own
  // content IS the thing the summary is summarizing, so stacking them
  // (not splitting) is still correct there.
  const checkoutSplit = step !== "cart" && checkout.status !== "success" && items.length > 0;

  // Lock page scroll while the drawer is open — a full-height overlay
  // behind a still-scrollable page reads as broken.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Step 51: fast client-side feedback only — every one of these rules is
  // re-checked authoritatively server-side in order-mutations.ts. Never
  // relies on HTML `required` alone.
  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (!name.trim()) errors.name = dict.validation.nameRequired;
    if (!email.trim() || !BASIC_EMAIL_PATTERN.test(email.trim())) errors.email = dict.validation.emailRequired;
    if (!phone.trim() || !isValidVietnamesePhone(phone)) errors.phone = dict.validation.phoneRequired;
    if (!address.trim()) errors.address = dict.validation.addressRequired;
    if (!selectedProvince) errors.city = dict.validation.cityRequired;
    if (!selectedProvince?.wards.includes(ward)) errors.ward = dict.validation.wardRequired;
    if (!shippingMethodId) errors.shippingMethod = dict.validation.shippingMethodRequired;
    return errors;
  }

  // "Continue" from Shipping & contact re-uses the exact same validate()
  // used by the final submit — this step now happens to be where every
  // one of those fields lives, so gating advancement on it means a
  // customer can never reach Payment with an invalid address/contact,
  // without duplicating the validation rules.
  function handleContinueToPayment() {
    if (!privacyNoticeVersionId || !privacyConsentAccepted) return;
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setStep("payment");
  }

  function handleBack() {
    const currentIndex = STEP_ORDER.indexOf(step);
    if (currentIndex > 0) setStep(STEP_ORDER[currentIndex - 1]);
    if (checkout.status === "error") setCheckout({ status: "idle" });
  }

  async function handleCheckout() {
    // Step 51: duplicate-submit protection — the button is disabled
    // whenever status is anything but "idle"/"error" (see the render
    // below), and this guard is the second layer: a rapid double-click
    // landing here twice while the first call is still in flight is
    // blocked by state already having left "idle".
    if (checkout.status === "validating" || checkout.status === "submitting") {
      return;
    }
    if (!privacyNoticeVersionId) {
      setCheckout({
        status: "error",
        message: dict.checkout.privacyNoticeUnavailable,
      });
      return;
    }
    if (!privacyConsentAccepted) {
      setCheckout({
        status: "error",
        message: dict.checkout.privacyConsentRequired,
      });
      return;
    }
    setCheckout({ status: "validating" });
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setCheckout({ status: "idle" });
      return;
    }

    // Cart Price Reconciliation: the cart's line prices are a
    // display-only localStorage snapshot (see cart-context.tsx), so they
    // can be stale — a discount that started or expired since the item
    // was added, an admin price edit — or tampered with outright. The
    // server has always been the one deciding what to charge, so this
    // was never a money bug; it was a consent bug, where the amount the
    // customer saw while clicking "Place order" was not the amount the
    // order would be written for. So re-read the authoritative prices
    // here and, if any moved, write them into the cart and send the
    // customer back to review it rather than submitting. The price the
    // order is actually written for is still the one createOrder()
    // re-reads for itself a moment later — this check never supplies it.
    const priceCheck = await getCurrentCartPrices(
      items.map((item) => ({ productVariantId: item.productVariantId, quantity: item.quantity })),
    );
    if (!priceCheck.success) {
      setCheckout({ status: "error", message: priceCheck.error });
      return;
    }
    const reconciliation = reconcileCartPrices(items, priceCheck.data);
    if (reconciliation.changed) {
      replacePrices(reconciliation.items);
      setPriceNotice(PRICE_CHANGE_NOTICE);
      setCheckout({ status: "idle" });
      // Back to the cart step, because that is the only step that shows
      // the per-line prices the customer is being asked to review.
      setStep("cart");
      return;
    }
    // Lines the server declined to price (archived/removed since they
    // were added) are deliberately NOT handled here: createOrder()
    // already refuses them with its own customer-facing message, and
    // duplicating that rule client-side would let the two drift.
    setPriceNotice(null);

    setCheckout({ status: "submitting" });
    const result = await checkoutAction(
      items.map((item) => ({ productVariantId: item.productVariantId, quantity: item.quantity })),
      paymentMethod,
      { name, email, phone },
      { address, ward, district: "", city, note },
      shippingMethodId,
      voucherApplied?.code ?? undefined,
      !voucherApplied && autoPromo ? autoPromo.voucherId : undefined,
      privacyNoticeVersionId,
      privacyConsentAccepted,
    );
    if (result.success) {
      // Only clear the cart on genuine success — a failed checkout must
      // leave every item exactly as the customer had it, so they can fix
      // whatever went wrong (or just retry) without re-adding anything.
      clearCart();
      if (consent === 'granted') {
        trackOrderPlaced(result.data.orderId);
      }
      checkoutTracked.current = false;
      setCheckout({ status: "success", orderId: result.data.orderId, instructions: result.data.instructions });
      burstConfetti();
    } else {
      setCheckout({ status: "error", message: result.error });
    }
  }

  function handleCartAction<T extends unknown[]>(fn: (...args: T) => void) {
    // Editing the cart after a completed/failed checkout attempt returns
    // the panel to its normal editing state — an old success/error banner
    // must not linger once the customer starts a new cart edit.
    return (...args: T) => {
      if (checkout.status !== "idle" && checkout.status !== "submitting") {
        setCheckout({ status: "idle" });
      }
      // Touching the cart after a price change is the customer reviewing
      // it — the notice has done its job and must not linger.
      setPriceNotice(null);
      // Cart changes invalidate the applied voucher's discount amount
      // (subtotal changed), so clear it and let the customer re-apply.
      if (voucherApplied) handleRemoveVoucher();
      fn(...args);
    };
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-primary storefront-header-cart"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={
          itemCount > 0
            ? `${dict.cart.cartButton} (${itemCount})`
            : dict.cart.cartButton
        }
        style={{ minHeight: "44px" }}
      >
        <Icon name="cart" size={18} />
        <span className="storefront-header-label">{dict.cart.cartButton}</span>
        {itemCount > 0 && <span ref={badgeRef} className="cartn">{itemCount}</span>}
      </button>

      {open &&
        createPortal(
          // storefront-glass re-applied here: a portal escapes the DOM tree
          // (not just the React tree), so the .storefront-glass CSS scope
          // from the page root does not reach anything rendered into
          // document.body — it has to be restated at the portal's own root.
          <div
            className="storefront-glass fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
            style={tenantAccentStyle(branding)}
          >
          {/* Backdrop */}
          <button
            type="button"
            aria-label={dict.cart.closeCart}
            onClick={() => setOpen(false)}
            className="modal-backdrop absolute inset-0"
          />

          {/* Modal — width varies by step (Board 7/8): a compact 600px
              review panel for the cart itself, widening to a 2-column
              min(1000px, 100vw-48px) layout once there's a form AND an
              order-summary column to show side by side. */}
          <div
            id={dialogId}
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            className="modal-panel relative z-10 flex max-h-full w-full min-w-0 flex-col"
            style={{
              borderRadius: "var(--radius-card)",
              maxWidth: step === "cart" ? "600px" : "min(1000px, calc(100vw - 48px))",
            }}
          >
            <div className="flex items-center gap-3 px-5 py-4 sm:px-6" style={{ borderBottom: "1px solid var(--divider)" }}>
              {step !== "cart" && checkout.status !== "success" && (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={checkout.status === "submitting"}
                  className="btn-ghost disabled:opacity-40"
                  style={{ minHeight: "36px", padding: "6px 12px" }}
                >
                  <Icon name="chevron" size={16} style={{ transform: "rotate(180deg)" }} />
                  {dict.common.back}
                </button>
              )}
              <h2 id={dialogTitleId} className="title-card flex-1" style={{ margin: 0, fontSize: "18px" }}>
                {checkout.status === "success"
                  ? dict.cart.orderConfirmed
                  : dict.cart[STEP_LABEL_KEYS[step]]}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={dict.cart.closeCart}
                className="btn-ghost"
                style={{ width: "36px", height: "36px", padding: 0 }}
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            {checkout.status !== "success" && items.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto px-5 py-3 sm:px-6" style={{ borderBottom: "1px solid var(--divider)" }}>
                {STEP_ORDER.map((s, index) => {
                  const currentIndex = STEP_ORDER.indexOf(step);
                  const isActive = s === step;
                  const isDone = index < currentIndex;
                  return (
                    <div key={s} className="flex flex-1 items-center gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-medium"
                          style={
                            isActive || isDone
                              ? { background: "var(--accent, var(--ink))", color: "var(--accent-on, var(--on-ink))" }
                              : { background: "var(--track)", color: "var(--ink-2)" }
                          }
                        >
                          {isDone ? "✓" : index + 1}
                        </span>
                        <span
                          className="text-xs whitespace-nowrap"
                          style={{ fontWeight: isActive ? 600 : 400, color: isActive ? "var(--ink)" : "var(--ink-2)" }}
                        >
                          {dict.cart[STEP_LABEL_KEYS[s]]}
                        </span>
                      </div>
                      {index < STEP_ORDER.length - 1 && (
                        // Bold/opaque once the step it leads FROM is done, faint otherwise.
                        <span
                          className="h-px flex-1"
                          style={{ background: isDone ? "var(--ink)" : "var(--divider)", opacity: isDone ? 0.4 : 1 }}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Board 8: steps 2/3 split into a form column (left, ~60%)
                and an "Đơn của bạn" summary column (right, ~40%, divider
                between) at ≥1024px, stacking to one column below that —
                the summary (subtotal/shipping/voucher/total/CTA) is the
                existing footer div just below; `checkout-split` only
                changes how these two siblings lay out, nothing moved
                between them. The "cart" step has no separate form to
                split against, so it keeps the original stacked layout. */}
            <div className={checkoutSplit ? "checkout-split" : undefined}>
            <div className="min-w-0 flex-1 overflow-y-auto px-5 py-4">
              {checkout.status === "success" ? (
                // Every provider hands back `title`/`nextAction` as a
                // stable code (see payment-instructions-i18n.ts) — this is
                // the one place this panel translates them into the
                // viewer's own locale before anything below renders it.
                (() => {
                  const instructions = translatePaymentInstructions(checkout.instructions, dict);
                  return (
                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-3 p-4" style={{ borderRadius: "var(--radius-list)", background: "var(--ok-bg, #14803c1c)" }}>
                    <span
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-base"
                      style={{ background: "var(--ok, #14803c)", color: "#fff" }}
                    >
                      ✓
                    </span>
                    <div className="min-w-0">
                      <p className="ui-text" style={{ margin: 0 }}>{dict.payment.orderPlaced}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <p className="truncate font-mono text-xs" style={{ color: "var(--ink-2)" }}>{checkout.orderId}</p>
                        <CopyButton value={checkout.orderId} label={dict.common.copy} copiedLabel={dict.common.copied} />
                      </div>
                    </div>
                  </div>

                  {/* Step 51: renders purely off the canonical PaymentInstructions
                      shape — never branches on provider name. "redirect" is
                      MoMo today, "bank_transfer" covers both manual and SePay
                      VA (the presence of qrCodeUrl/virtualAccountNumber is
                      supplementary detail on the same action, not a separate
                      rail), "none" covers cod and any not-yet-actionable case. */}
                  {instructions.type === "redirect" && (
                    <a href={instructions.redirectUrl} className="btn-primary cta w-full">
                      {instructions.nextAction}
                    </a>
                  )}

                  {instructions.type === "bank_transfer" && (
                    <div className="glass p-4" style={{ borderRadius: "var(--radius-list)" }}>
                      <p className="ui-text" style={{ margin: 0 }}>{instructions.title}</p>

                      {instructions.qrCodeUrl && (
                        <div className="mt-3 flex justify-center">
                          {/* eslint-disable-next-line @next/next/no-img-element -- provider-hosted QR image, not a static asset */}
                          <img
                            src={instructions.qrCodeUrl}
                            alt={dict.payment.paymentQrCode}
                            className="h-48 w-48 rounded-md bg-white p-2"
                            style={{ border: "1px solid var(--divider)" }}
                          />
                        </div>
                      )}

                      <div className="mt-3 flex flex-col gap-1.5 text-sm">
                        {instructions.bankName && (
                          <div className="flex items-center justify-between">
                            <span style={{ color: "var(--ink-2)" }}>{dict.payment.bank}</span>
                            <span className="font-medium">{instructions.bankName}</span>
                          </div>
                        )}
                        {(instructions.accountNumber || instructions.virtualAccountNumber) && (
                          <div className="flex items-center justify-between gap-2">
                            <span style={{ color: "var(--ink-2)" }}>
                              {instructions.virtualAccountNumber ? dict.payment.virtualAccount : dict.payment.accountNumber}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono">
                                {instructions.virtualAccountNumber ?? instructions.accountNumber}
                              </span>
                              <CopyButton
                                value={(instructions.virtualAccountNumber ?? instructions.accountNumber)!}
                                label={dict.common.copy} copiedLabel={dict.common.copied}
                              />
                            </div>
                          </div>
                        )}
                        {instructions.accountHolder && (
                          <div className="flex items-center justify-between">
                            <span style={{ color: "var(--ink-2)" }}>{dict.payment.accountHolder}</span>
                            <span className="font-medium">{instructions.accountHolder}</span>
                          </div>
                        )}
                        <div className="mt-1 flex items-center justify-between pt-1.5" style={{ borderTop: "1px solid var(--divider)" }}>
                          <span style={{ color: "var(--ink-2)" }}>{dict.payment.amount}</span>
                          <span className="money text-base font-semibold">
                            {formatVnd(instructions.amount)}
                          </span>
                        </div>
                        {instructions.expiresAt && (
                          <p className="text-xs" style={{ color: "var(--ink-2)" }}>
                            {dict.payment.expires}{" "}
                            {new Date(instructions.expiresAt).toLocaleString("en-US", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </p>
                        )}
                      </div>

                      <p className="mt-3 text-xs" style={{ color: "var(--ink-2)" }}>{instructions.nextAction}</p>
                    </div>
                  )}

                  {instructions.type === "none" && (
                    <p className="glass p-4 text-sm" style={{ borderRadius: "var(--radius-list)", color: "var(--ink-2)" }}>
                      {instructions.nextAction}
                    </p>
                  )}
                </div>
                  );
                })()
              ) : items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 py-16 text-center">
                  <p className="text-sm" style={{ color: "var(--ink-2)" }}>{dict.cart.cartEmpty}</p>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="text-xs underline underline-offset-2"
                    style={{ color: "var(--ink)" }}
                  >
                    {dict.common.continueShopping}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {step === "cart" && (
                  <>
                  {/* Cart Price Reconciliation: sits above the lines it is
                      asking the customer to look at. role="status" rather
                      than "alert" — nothing has gone wrong, and the prices
                      shown below are already correct by the time this
                      renders. */}
                  {priceNotice && (
                    <p
                      role="status"
                      className="px-3 py-2 text-sm"
                      style={{ borderRadius: "var(--radius-field)", background: "var(--field-fill)" }}
                    >
                      {priceNotice}
                    </p>
                  )}
                  <ul className="flex flex-col gap-4">
                    {items.map((item) => {
                      const available = availabilityByVariant[item.productVariantId];
                      const atAvailableLimit = typeof available === "number" && item.quantity >= available;
                      return (
                        <li key={item.productVariantId} className="flex min-w-0 items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            {/* Step 45: display-only thumbnail, same posture as
                                price — never re-fetched/re-validated here. */}
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- deliberate: no image-optimization infra, see ProductList.tsx
                              <img
                                src={item.imageUrl}
                                alt={item.productName}
                                className="object-cover"
                                style={{ width: "76px", height: "76px", borderRadius: "var(--radius-field)" }}
                              />
                            ) : (
                              // A CSV-imported product can have no media. Without
                              // this the row simply lost its thumbnail and the
                              // text jumped left, so one line in the cart sat out
                              // of alignment with the rest.
                              <span
                                aria-hidden="true"
                                className="flex shrink-0 items-center justify-center text-[10px]"
                                style={{ width: "76px", height: "76px", borderRadius: "var(--radius-field)", background: "var(--field-fill)", color: "var(--ink-3)" }}
                              >
                                {dict.products.noImage}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <span className="block break-words text-sm">{item.productName}</span>
                              {item.variantLabel && (
                                <span className="block break-words text-xs" style={{ color: "var(--ink-2)" }}>{item.variantLabel}</span>
                              )}
                              <span className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                                {item.originalPrice != null && (
                                  <span className="money text-[11px] line-through" style={{ color: "var(--ink-3)" }}>
                                    {formatVnd(item.originalPrice)}
                                  </span>
                                )}
                                <span className="money text-xs">{formatVnd(item.price)}</span>
                                {(item.discountPercent != null || (item.discountAmount != null && item.discountAmount > 0)) && (
                                  <span className="off-pill">
                                    {item.discountPercent != null
                                      ? `−${item.discountPercent}%`
                                      : `−${formatVnd(item.discountAmount!)}`}
                                  </span>
                                )}
                              </span>
                              {typeof available === "number" && available <= 5 && (
                                <span className="chip mt-1" style={{ minHeight: 0, padding: "2px 8px", fontSize: "11px" }}>
                                  {available <= 0 ? dict.products.outOfStock : dict.products.onlyNLeft.replace("{count}", String(available))}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={handleCartAction(() => updateQuantity(item.productVariantId, item.quantity - 1))}
                                className="btn-ghost"
                                style={{ width: "28px", height: "28px", padding: 0, minHeight: "28px" }}
                                aria-label={dict.cart.decreaseQuantity.replace("{name}", item.productName)}
                              >
                                −
                              </button>
                              <span className="w-6 text-center text-sm">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={handleCartAction(() => updateQuantity(item.productVariantId, item.quantity + 1))}
                                disabled={atAvailableLimit}
                                className="btn-ghost disabled:opacity-40"
                                style={{ width: "28px", height: "28px", padding: 0, minHeight: "28px" }}
                                aria-label={dict.cart.increaseQuantity.replace("{name}", item.productName)}
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={handleCartAction(() => removeItem(item.productVariantId))}
                              className="text-xs hover:underline"
                              style={{ color: "var(--danger)" }}
                            >
                              {dict.cart.remove}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  </>
                  )}

                  {step === "shipping" && !privacyNoticeVersionId && (
                    <p role="alert" className="p-3 text-sm" style={{ borderRadius: "var(--radius-field)", background: "var(--warn-bg, #f59e0b26)", color: "var(--ink)" }}>
                      {dict.checkout.privacyNoticeUnavailable}{' '}
                      <a href="/privacy" target="_blank" rel="noreferrer" className="underline">
                        {dict.privacy.title}
                      </a>
                    </p>
                  )}
                  {step === "shipping" && privacyNoticeVersionId && (
                  <>
                  <label className="consent-box text-sm">
                    <input
                      type="checkbox"
                      checked={privacyConsentAccepted}
                      required
                      onChange={(event) =>
                        setConsentedPrivacyNoticeVersionId(
                          event.target.checked ? privacyNoticeVersionId : null,
                        )
                      }
                      className="ctrl mt-0.5"
                    />
                    <span>
                      {dict.checkout.privacyConsentBeforeLink}
                      <a
                        href="/privacy"
                        target="_blank"
                        rel="noreferrer"
                        aria-label={dict.checkout.privacyNoticeLink}
                        className="underline"
                      >
                        {dict.checkout.privacyConsentLink}
                      </a>
                      {dict.checkout.privacyConsentAfterLink}
                    </span>
                  </label>
                  <fieldset className="form-fields-gap">
                    <legend className="section-heading mb-1">
                      <Icon name="person" size={16} />
                      {dict.checkout.contactInfo}
                    </legend>
                    <label className="form-field">
                      <span className="field-label">{dict.checkout.fullName}</span>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={dict.checkout.namePlaceholder}
                        className={`field-glass-lg ${fieldErrors.name ? errorInputClassName : inputClassName}`}
                      />
                      {fieldErrors.name && (
                        <span className="field-error-text mt-1.5">
                          <Icon name="alert" size={13} />
                          {fieldErrors.name}
                        </span>
                      )}
                    </label>
                    <label className="form-field">
                      <span className="field-label">{dict.checkout.email}</span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={dict.checkout.emailPlaceholder}
                        aria-describedby="checkout-email-confirmation-note"
                        className={`field-glass-lg ${fieldErrors.email ? errorInputClassName : inputClassName}`}
                      />
                      <p
                        id="checkout-email-confirmation-note"
                        className="mt-1 text-xs leading-relaxed"
                        style={{ color: "var(--ink-2)" }}
                      >
                        {dict.checkout.emailConfirmationNote}
                      </p>
                      {fieldErrors.email && (
                        <span className="field-error-text mt-1.5">
                          <Icon name="alert" size={13} />
                          {fieldErrors.email}
                        </span>
                      )}
                    </label>
                    <label className="form-field">
                      <span className="field-label">{dict.checkout.phone}</span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={dict.checkout.phonePlaceholder}
                        className={`field-glass-lg ${fieldErrors.phone ? errorInputClassName : inputClassName}`}
                      />
                      {fieldErrors.phone && (
                        <span className="field-error-text mt-1.5">
                          <Icon name="alert" size={13} />
                          {fieldErrors.phone}
                        </span>
                      )}
                    </label>
                  </fieldset>

                  <fieldset className="form-fields-gap">
                    <legend className="section-heading mb-1">
                      <Icon name="pin" size={16} />
                      {dict.checkout.shippingAddress}
                    </legend>
                    {/* Province -> ward follows Vietnam's current 2-tier
                        administrative structure. Search suggestions are
                        accent-insensitive; checkout accepts exact options only. */}
                    {addressListLoadFailed && (
                      <p role="alert" className="field-error-text">
                        <Icon name="alert" size={13} />
                        {dict.checkout.addressListLoadError}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="form-field">
                        <label htmlFor="checkout-province" className="field-label">
                          {dict.checkout.provinceCity}
                        </label>
                        <SearchableAddressInput
                          id="checkout-province"
                          value={city}
                          options={provinces.map((province) => province.province)}
                          placeholder={dict.checkout.searchProvince}
                          noResultsText={dict.checkout.addressNoResults}
                          error={Boolean(fieldErrors.city)}
                          onChange={(value) => {
                            setCity(value);
                            setWard("");
                          }}
                        />
                        {fieldErrors.city && (
                          <span className="field-error-text mt-1.5">
                            <Icon name="alert" size={13} />
                            {fieldErrors.city}
                          </span>
                        )}
                      </div>
                      <div className="form-field">
                        <label htmlFor="checkout-ward" className="field-label">
                          {dict.checkout.ward}
                        </label>
                        <SearchableAddressInput
                          id="checkout-ward"
                          value={ward}
                          options={selectedProvince?.wards ?? []}
                          placeholder={selectedProvince ? dict.checkout.searchWard : dict.checkout.selectProvinceFirst}
                          noResultsText={dict.checkout.addressNoResults}
                          error={Boolean(fieldErrors.ward)}
                          disabled={!selectedProvince}
                          onChange={setWard}
                        />
                        {fieldErrors.ward && (
                          <span className="field-error-text mt-1.5">
                            <Icon name="alert" size={13} />
                            {fieldErrors.ward}
                          </span>
                        )}
                      </div>
                    </div>
                    <label className="form-field">
                      <span className="field-label">{dict.checkout.streetAddress}</span>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder={dict.checkout.addressPlaceholder}
                        className={`field-glass-lg ${fieldErrors.address ? errorInputClassName : inputClassName}`}
                      />
                      {fieldErrors.address && (
                        <span className="field-error-text mt-1.5">
                          <Icon name="alert" size={13} />
                          {fieldErrors.address}
                        </span>
                      )}
                    </label>
                    <label className="form-field">
                      <span className="field-label">{dict.checkout.deliveryNote}</span>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={dict.checkout.deliveryNotePlaceholder}
                        className={`field-glass-lg ${inputClassName}`}
                      />
                    </label>
                  </fieldset>

                  <fieldset className="flex flex-col gap-2">
                    <legend className="section-heading mb-1">
                      <Icon name="truck" size={16} />
                      {dict.checkout.shippingMethod}
                    </legend>
                    {enabledShippingMethods.length === 0 ? (
                      <p className="text-xs" style={{ color: "var(--danger)" }}>{dict.checkout.noShippingMethod}</p>
                    ) : (
                      enabledShippingMethods.map((method) => (
                        <label
                          key={method.id}
                          className={`option-row${shippingMethodId === method.id ? " selected" : ""}`}
                        >
                          <span className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="shippingMethod"
                              value={method.id}
                              checked={shippingMethodId === method.id}
                              onChange={() => setShippingMethodId(method.id)}
                              className="ctrl flex-shrink-0"
                            />
                            <span className="font-medium">{method.name}</span>
                          </span>
                          <span className="money text-xs">
                            {shippingAmountFor(method) === 0
                              ? dict.common.free
                              : formatVnd(shippingAmountFor(method))}
                          </span>
                        </label>
                      ))
                    )}
                    {fieldErrors.shippingMethod && (
                      <span className="field-error-text">
                        <Icon name="alert" size={13} />
                        {fieldErrors.shippingMethod}
                      </span>
                    )}
                  </fieldset>
                  </>
                  )}

                  {step === "payment" && (
                  <>
                  <fieldset className="flex flex-col gap-2">
                    <legend className="section-heading mb-1">
                      <Icon name="wallet" size={16} />
                      {dict.checkout.paymentMethod}
                    </legend>
                    {enabledPaymentMethods.length === 0 ? (
                      <p className="text-xs" style={{ color: "var(--danger)" }}>{dict.checkout.noPaymentMethod}</p>
                    ) : (
                      enabledPaymentMethods.map((method) => (
                        <label
                          key={method}
                          className={`pay-card${paymentMethod === method ? " selected" : ""}`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={method}
                            checked={paymentMethod === method}
                            onChange={() => setPaymentMethod(method)}
                            className="ctrl"
                          />
                          <span className="pay-icon">
                            <Icon name={method === "bank_transfer" ? "qrcode" : "wallet"} size={18} />
                          </span>
                          <div className="flex flex-1 flex-col">
                            <span className="font-medium">{PAYMENT_LABEL_KEYS[method] ? paymentDict[PAYMENT_LABEL_KEYS[method][0]] : method}</span>
                            {PAYMENT_LABEL_KEYS[method] && (
                              <span className="text-xs" style={{ color: "var(--ink-2)" }}>{paymentDict[PAYMENT_LABEL_KEYS[method][1]]}</span>
                            )}
                          </div>
                          <span className="money text-xs" style={{ color: "var(--ink-2)" }}>{dict.common.free}</span>
                        </label>
                      ))
                    )}
                  </fieldset>

                  <div className="policy-note">
                    <Icon name="info" size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
                    <span>{dict.checkout.noReturnPolicy}</span>
                  </div>

                  {checkout.status === "error" && (
                    <p className="text-xs p-3" style={{ borderRadius: "var(--radius-field)", background: "var(--danger-bg)", color: "var(--danger)" }}>
                      {checkout.message}
                    </p>
                  )}
                  </>
                  )}
                </div>
              )}
            </div>

            {checkout.status !== "success" && items.length > 0 && (
              <div className="px-5 py-4" style={{ borderTop: "1px solid var(--divider)" }}>
                {/* "Đơn của bạn" (Board Buyer-Checkout): line-item recap
                    for steps 2–3 only — step "cart" already shows every
                    item directly in the main column above, so repeating
                    it here would be redundant there. */}
                {step !== "cart" && (
                  <div
                    className="mb-3 flex flex-col gap-2.5"
                    style={{ borderBottom: "1px solid var(--divider)", paddingBottom: "14px" }}
                  >
                    <span className="section-heading">{dict.checkout.yourOrder}</span>
                    {items.map((item) => (
                      <div key={item.productVariantId} className="flex items-center gap-2.5 text-xs">
                        <div
                          style={{
                            width: "44px",
                            height: "44px",
                            borderRadius: "10px",
                            overflow: "hidden",
                            flexShrink: 0,
                            background: "var(--field-fill)",
                          }}
                        >
                          {item.imageUrl && (
                            // eslint-disable-next-line @next/next/no-img-element -- deliberate: no image-optimization infra, see ProductList.tsx
                            <img
                              src={item.imageUrl}
                              alt={item.productName}
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium">
                            {item.productName}
                            {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                          </span>
                          <span style={{ color: "var(--ink-2)" }}>× {item.quantity}</span>
                        </div>
                        <div className="flex flex-shrink-0 flex-col items-end">
                          {item.originalPrice != null && item.originalPrice > item.price && (
                            <span
                              className="money"
                              style={{
                                color: "var(--ink-2)",
                                textDecoration: "line-through",
                                fontSize: "11px",
                              }}
                            >
                              {formatVnd(item.originalPrice * item.quantity)}
                            </span>
                          )}
                          <span className="money font-medium">
                            {formatVnd(item.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <FreeShippingBar subtotal={subtotal} />
                <div className="mb-1 flex items-center justify-between text-xs" style={{ color: "var(--ink-2)" }}>
                  <span>{dict.cart.subtotal}</span>
                  <span className="money">{formatVnd(subtotal)}</span>
                </div>
                <div className="mb-3 flex items-center justify-between text-xs" style={{ color: "var(--ink-2)" }}>
                  <span>{dict.checkout.shippingEstimateLabel}</span>
                  {/* Only a chosen method can be "Free". With none chosen
                      — including a store that has enabled none at all,
                      where checkout is blocked entirely — this used to
                      read "Free", promising free delivery the shop had
                      not actually offered. */}
                  <span className="money">
                    {selectedShippingMethod ? (
                      selectedShippingAmount === 0 ? (
                        dict.common.free
                      ) : (
                        formatVnd(selectedShippingAmount)
                      )
                    ) : (
                      <>
                        <span aria-hidden="true">—</span>
                        <span className="sr-only">{dict.common.notSelectedYet}</span>
                      </>
                    )}
                  </span>
                </div>
                {selectedShippingMethod && (
                  <p className="mb-3 text-xs" style={{ color: "var(--ink-2)" }}>
                    {!city
                      ? dict.checkout.shippingEstimateSelectProvince
                      : canEstimateCartWeight
                        ? dict.checkout.shippingEstimateNote
                        : dict.checkout.shippingEstimateUnavailable}
                  </p>
                )}
                {/* Auto-promotion banner */}
                {autoPromo && !voucherApplied && (
                  <div
                    className="mb-2 flex items-center justify-between px-2.5 py-1.5 text-xs"
                    style={{ borderRadius: "var(--radius-field)", background: "var(--ok-bg, #14803c1c)" }}
                  >
                    <span className="font-medium" style={{ color: "var(--ok, #14803c)" }}>
                      {autoPromo.label}
                    </span>
                    <span className="money font-medium" style={{ color: "var(--ok, #14803c)" }}>
                      −{formatVnd(autoPromo.discountAmount)}
                    </span>
                  </div>
                )}
                {/* Voucher code input */}
                {!voucherApplied ? (
                  <div className="mb-2">
                    <div className="flex gap-1.5">
                      <div className="relative min-w-0 flex-1">
                        <span
                          className="pointer-events-none absolute"
                          style={{ left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--ink-3)" }}
                        >
                          <Icon name="ticket" size={14} />
                        </span>
                        <input
                          type="text"
                          value={voucherInput}
                          onChange={(e) => { setVoucherInput(e.target.value); setVoucherError(null); }}
                          placeholder={(dict.voucher as Record<string, string>).enterCode}
                          className="field-glass w-full text-xs uppercase placeholder:normal-case"
                          style={{ padding: "8px 12px 8px 30px", minHeight: "36px" }}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleApplyVoucher(); } }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleApplyVoucher}
                        disabled={voucherLoading || !voucherInput.trim()}
                        className="btn-ghost disabled:opacity-40"
                        style={{ minHeight: "36px", padding: "8px 14px" }}
                      >
                        {voucherLoading ? (dict.voucher as Record<string, string>).applying : (dict.voucher as Record<string, string>).apply}
                      </button>
                    </div>
                    {voucherError && <p className="field-error-text mt-1">{voucherError}</p>}
                  </div>
                ) : (
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium" style={{ color: "var(--ok, #14803c)" }}>
                      {(dict.voucher as Record<string, string>).applied.replace("{code}", voucherApplied.code)}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="money" style={{ color: "var(--ok, #14803c)" }}>−{formatVnd(voucherApplied.discountAmount)}</span>
                      <button
                        type="button"
                        onClick={handleRemoveVoucher}
                        className="underline"
                        style={{ color: "var(--ink-2)" }}
                      >
                        {(dict.voucher as Record<string, string>).remove}
                      </button>
                    </div>
                  </div>
                )}
                {activeDiscount && (
                  <div className="mb-2 flex justify-end">
                    <span className="savings-pill">{dict.checkout.savings.replace("{amount}", formatVnd(activeDiscount.amount))}</span>
                  </div>
                )}
                <div className="mb-3 flex items-center justify-between pt-2" style={{ borderTop: "1px solid var(--divider)" }}>
                  <span className="text-sm" style={{ color: "var(--ink-2)" }}>{dict.cart.total}</span>
                  <span className="money font-semibold" style={{ fontSize: "28px" }}>{formatVnd(total)}</span>
                </div>
                {step === "shipping" && enabledPaymentMethods.length === 0 && (
                  <p className="mb-3 text-xs" role="status" style={{ color: "var(--danger)" }}>
                    {dict.checkout.noPaymentMethod}
                  </p>
                )}
                <div className="flex gap-2">
                  {step === "cart" && (
                    <button
                      type="button"
                      onClick={() => { setStep("shipping"); if (consent === 'granted' && !checkoutTracked.current) { checkoutTracked.current = true; trackCheckoutStarted(); } }}
                      className="btn-primary cta flex-1"
                    >
                      {dict.cart.continueToShipping}
                    </button>
                  )}
                  {step === "shipping" && (
                    <button
                      type="button"
                      onClick={handleContinueToPayment}
                      disabled={
                        !privacyNoticeVersionId ||
                        !privacyConsentAccepted ||
                        enabledPaymentMethods.length === 0 ||
                        enabledShippingMethods.length === 0
                      }
                      className="btn-primary cta flex-1"
                    >
                      {dict.cart.continueToPayment}
                    </button>
                  )}
                  {step === "payment" && (
                    <button
                      type="button"
                      onClick={handleCheckout}
                      disabled={
                        checkout.status === "submitting" ||
                        checkout.status === "validating" ||
                        !privacyNoticeVersionId ||
                        !privacyConsentAccepted ||
                        enabledPaymentMethods.length === 0 ||
                        enabledShippingMethods.length === 0
                      }
                      className="btn-primary cta flex-1"
                    >
                      {checkout.status === "submitting" ? dict.cart.placingOrder : dict.checkout.placeOrderWithAmount.replace("{amount}", formatVnd(total))}
                    </button>
                  )}
                </div>
                {step === "shipping" && (
                  <p className="mt-2 text-center text-xs" style={{ color: "var(--ink-2)" }}>
                    {dict.checkout.continueToPaymentWithHelper}
                  </p>
                )}
                {step === "payment" && (
                  <p className="mt-2 text-center text-xs" style={{ color: "var(--ink-2)" }}>
                    {dict.checkout.placeOrderHelper}
                  </p>
                )}
                {step === "cart" && (
                  <button
                    type="button"
                    onClick={handleCartAction(clearCart)}
                    className="mt-2 w-full text-center text-xs underline"
                    style={{ color: "var(--ink-2)" }}
                  >
                    {dict.cart.clearCart}
                  </button>
                )}
              </div>
            )}
            </div>

            {checkout.status === "success" && (
              <div className="px-5 py-4" style={{ borderTop: "1px solid var(--divider)" }}>
                <div className="flex gap-2">
                  <a
                    // Phase 5 (post-purchase friction): the email is only
                    // ever used to PREFILL the lookup form's input below —
                    // the customer still has to submit it themselves
                    // (order-queries.ts's getOrderForCustomer() remains the
                    // sole authority). This just saves retyping an email
                    // they entered seconds ago, in their own browser tab,
                    // right after submitting it themselves.
                    href={`/orders/${checkout.orderId}?email=${encodeURIComponent(email)}`}
                    className="btn-ghost flex-1 text-center"
                  >
                    {dict.cart.viewYourOrder}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckout({ status: "idle" });
                      setStep("cart");
                      setOpen(false);
                    }}
                    className="btn-primary cta flex-1"
                  >
                    {dict.common.continueShopping}
                  </button>
                </div>
              </div>
            )}
          </div>
          </div>,
          document.body,
        )}
    </>
  );
}
