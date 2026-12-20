"use client";

import {
  ArrowLeft,
  BadgePercent,
  CheckCircle2,
  LoaderCircle,
  LogIn,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { PortalOffer } from "@/lib/data";
import type { Product } from "@/lib/data/types";
import { formatINR, todayISO } from "@/lib/format";
import { offerShortBy } from "@/lib/offers";
import { perUnitLabel } from "@/lib/product-options";
import { unitLabel } from "@/lib/sales";
import { placeOrder } from "./actions";

export type CartItem = { product: Product & { inStock: boolean }; qty: number };

type Step = "cart" | "checkout" | "success";

/**
 * Dedicated full-page Shopping Cart -> Checkout -> Order Placed view for registered customers (and preview).
 * Supports modifying quantities, removing items, verifying contact & delivery/collection details,
 * generating a unique Order ID, and tracking payment separately offline (zero popup overlay).
 */
export function CartCheckoutView({
  items,
  signedIn,
  preview = false,
  customerDefaults,
  onSetQty,
  onRemoveItem,
  onClearCart,
  onBackToShop,
  onViewMyOrders,
  offers = [],
}: {
  items: CartItem[];
  /** Offers this customer can use; one can be chosen at checkout when the cart fits it. */
  offers?: PortalOffer[];
  signedIn: boolean;
  preview?: boolean;
  customerDefaults?: { name: string; mobile?: string; place?: string };
  onSetQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onBackToShop: () => void;
  onViewMyOrders: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();

  const [step, setStep] = useState<Step>("cart");
  const [contactName, setContactName] = useState(customerDefaults?.name ?? "");
  const [contactMobile, setContactMobile] = useState(customerDefaults?.mobile ?? "");
  const [fulfilment, setFulfilment] = useState<"delivery" | "collection">("delivery");
  const [destination, setDestination] = useState(customerDefaults?.place ?? "");
  const [deliverBy, setDeliverBy] = useState("");
  const [remarks, setRemarks] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<{ orderNo: number; orderId: string; totalAmount?: number; offer?: string } | null>(null);
  const [offerId, setOfferId] = useState("");
  const [pending, startTransition] = useTransition();

  const subtotal = items.reduce((sum, item) => sum + (item.product.price ? item.product.price * item.qty : 0), 0);
  const hasUnpriced = items.some((item) => !item.product.price);
  const totalQtyCount = items.reduce((sum, item) => sum + item.qty, 0);
  const offerLines = items.map((i) => ({ productId: i.product.id, qty: i.qty, amount: i.product.price ? i.product.price * i.qty : undefined }));
  const offerChoices = offers.map((o) => ({ offer: o, shortBy: offerShortBy(o, offerLines) }));
  const chosenOffer = offerChoices.find((c) => c.offer.id === offerId && !c.shortBy)?.offer;

  function goToCheckout() {
    if (items.length === 0) return;
    setProblem(null);
    setStep("checkout");
  }

  function submitOrder() {
    if (preview) {
      setProblem("Preview mode — live customers submit orders directly into Admin › Customer orders.");
      return;
    }
    if (!signedIn) {
      setProblem("Please sign in to place your order.");
      return;
    }
    const validLines = items
      .filter((i) => Number.isFinite(i.qty) && i.qty > 0)
      .map((i) => ({ productId: i.product.id, qty: i.qty }));
    if (validLines.length === 0) {
      setProblem("Your cart has no valid items.");
      return;
    }
    if (!contactName.trim()) {
      setProblem("Verify your contact name before placing the order.");
      return;
    }
    if (fulfilment === "delivery" && !destination.trim()) {
      setProblem("Enter your delivery village or site address.");
      return;
    }

    setProblem(null);
    startTransition(async () => {
      const res = await placeOrder({
        lines: validLines,
        fulfilment,
        contactName: contactName.trim(),
        contactMobile: contactMobile.trim(),
        deliverBy: deliverBy || undefined,
        destination: fulfilment === "collection" ? "Self collection at godown" : destination.trim(),
        remarks: remarks.trim() || undefined,
        offerId: chosenOffer?.id,
      });
      if (!res.ok) {
        setProblem(res.problem);
        return;
      }
      setPlacedOrder({ orderNo: res.orderNo, orderId: res.orderId, totalAmount: res.totalAmount, offer: res.offer });
      setStep("success");
      onClearCart();
      toast(`Order #${res.orderNo} placed successfully.`);
      router.refresh();
    });
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4">
      {/* Page Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label={step === "checkout" ? "Back to cart" : "Back to shop"}
            onClick={() => (step === "checkout" ? setStep("cart") : onBackToShop())}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
          >
            <ArrowLeft size={15} aria-hidden />
            <span>{step === "checkout" ? "Cart" : "Back"}</span>
          </button>
          <div className="min-w-0">
            <h1 id={`${id}-title`} className="truncate text-[18px] font-bold tracking-[-0.2px] text-[#0f172a] @md:text-[20px]">
              {step === "cart"
                ? `Shopping Cart (${items.length} ${items.length === 1 ? "item" : "items"})`
                : step === "checkout"
                  ? "Checkout & Confirm Details"
                  : "Order Submitted"}
            </h1>
            <p className="truncate text-[12.5px] text-[#64748b]">
              {step === "cart"
                ? "Adjust quantities, check individual prices, and review your total."
                : step === "checkout"
                  ? "Verify your contact details and delivery or collection preference."
                  : "Your order is saved and awaiting employee confirmation."}
            </p>
          </div>
        </div>
      </div>

      {/* Main Page Card */}
      <div className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="p-4 sm:p-5">
          {step === "success" && placedOrder ? (
            <div className="space-y-4 py-4 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#ecfdf5] text-[#059669]">
                <CheckCircle2 size={30} aria-hidden />
              </span>
              <div>
                <p className="text-[18px] font-bold text-[#0f172a]">Order #{placedOrder.orderNo} Placed!</p>
                <p className="mt-1 text-[13px] text-[#64748b]">
                  Order ID: <span className="font-mono font-semibold text-[#334155]">{placedOrder.orderId}</span>
                </p>
              </div>
              <div className="mx-auto max-w-sm space-y-1.5 rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] p-4 text-left text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#64748b]">Order Status</span>
                  <span className="font-semibold text-[#a34f00]">New · Awaiting review</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748b]">Payment Status</span>
                  <span className="font-semibold text-[#a34f00]">Unpaid (Offline)</span>
                </div>
                {placedOrder.offer && (
                  <div className="flex justify-between gap-3">
                    <span className="text-[#64748b]">Offer</span>
                    <span className="text-right font-semibold text-[#15803d]">{placedOrder.offer}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#e2e8f0] pt-1.5">
                  <span className="text-[#64748b]">Total Amount</span>
                  <span className="font-bold tabular-nums text-[#0f172a]">
                    {placedOrder.totalAmount ? formatINR(placedOrder.totalAmount) : "Confirmed on review"}
                  </span>
                </div>
              </div>
              <p className="mx-auto max-w-sm text-[12.5px] text-[#64748b]">
                Our team will verify product availability and confirm your order. Offline payment updates will appear in your My Orders section.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onBackToShop}
                  className="h-10 rounded-xl border border-[#e2e8f0] bg-white px-4 text-[13.5px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
                >
                  Continue Browsing
                </button>
                <button
                  type="button"
                  onClick={onViewMyOrders}
                  className="h-10 rounded-xl bg-[#f97316] px-5 text-[13.5px] font-semibold text-white hover:bg-[#ea580c]"
                >
                  View in My Orders
                </button>
              </div>
            </div>
          ) : step === "cart" ? (
            items.length === 0 ? (
              <div className="py-10 text-center">
                <ShoppingCart size={28} className="mx-auto text-[#94a3b8]" aria-hidden />
                <p className="mt-2.5 text-[15px] font-semibold text-[#0f172a]">Your shopping cart is empty</p>
                <p className="mt-1 text-[13px] text-[#64748b]">Browse products on Home and tap + Add to add items to your cart.</p>
                <button
                  type="button"
                  onClick={onBackToShop}
                  className="mt-4 inline-flex h-10 items-center rounded-xl bg-[#f97316] px-5 text-[13.5px] font-semibold text-white hover:bg-[#ea580c]"
                >
                  Browse Products
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <ul className="divide-y divide-[#f1f5f9] rounded-2xl border border-[#e5e7eb] bg-[#f8fafc]/50">
                  {items.map(({ product: p, qty }) => {
                    const lineTotal = p.price ? p.price * qty : undefined;
                    return (
                      <li key={p.id} className="flex flex-wrap items-center gap-3 p-3">
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-[#e5e7eb] bg-white">
                          {p.image ? (
                            <Image src={p.image} alt={p.name} fill unoptimized className="object-contain p-1" />
                          ) : (
                            <div className="grid size-full place-items-center text-[#ea580c]">
                              <Package size={18} aria-hidden />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-[#0f172a]">{p.name}</p>
                          <p className="text-[12px] text-[#64748b]">
                            {p.price ? `${formatINR(p.price)} / ${perUnitLabel(p.unit)}` : "Ask for price"}
                            {lineTotal !== undefined && (
                              <span className="ml-2 font-semibold text-[#0f172a]">= {formatINR(lineTotal)}</span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <div className="flex h-9 items-center overflow-hidden rounded-xl border border-[#cbd5e1] bg-white">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${p.name}`}
                              onClick={() => onSetQty(p.id, Math.max(1, qty - 1))}
                              className="grid h-full w-8 place-items-center text-[#475569] hover:bg-[#f1f5f9]"
                            >
                              <Minus size={13} aria-hidden />
                            </button>
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Quantity for ${p.name}`}
                              value={String(qty)}
                              onChange={(e) => {
                                const v = parseFloat(e.target.value.replace(/[^0-9.]/g, ""));
                                if (Number.isFinite(v) && v > 0) onSetQty(p.id, v);
                              }}
                              className="w-12 bg-transparent text-center text-[13.5px] font-semibold tabular-nums text-[#0f172a] focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${p.name}`}
                              onClick={() => onSetQty(p.id, qty + 1)}
                              className="grid h-full w-8 place-items-center text-[#475569] hover:bg-[#f1f5f9]"
                            >
                              <Plus size={13} aria-hidden />
                            </button>
                          </div>
                          <span className="hidden text-[11.5px] text-[#64748b] sm:inline">{unitLabel[p.unit] || p.unit}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${p.name} from cart`}
                            onClick={() => onRemoveItem(p.id)}
                            className="grid size-8 shrink-0 place-items-center rounded-xl text-[#94a3b8] hover:bg-[#fee2e2] hover:text-[#dc2626]"
                          >
                            <Trash2 size={15} aria-hidden />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] p-3.5 text-[13.5px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748b]">Items in cart</span>
                    <span className="font-semibold text-[#0f172a]">
                      {items.length} products ({totalQtyCount} total units)
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-[#e2e8f0] pt-2 text-[15px]">
                    <span className="font-bold text-[#0f172a]">Total Order Amount</span>
                    <span className="font-bold tabular-nums text-[#0f172a]">
                      {subtotal > 0 ? formatINR(subtotal) : "Price on review"}
                      {hasUnpriced && subtotal > 0 ? " + unpriced items" : ""}
                    </span>
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-4">
              {/* Contact Information */}
              <div className="space-y-2.5 rounded-2xl border border-[#e5e7eb] bg-[#f8fafc]/60 p-3.5">
                <p className="text-[13px] font-bold text-[#0f172a]">1. Verify Contact Information</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Customer name" htmlFor={`${id}-cname`}>
                    <input
                      id={`${id}-cname`}
                      className={inputClass}
                      value={contactName}
                      maxLength={80}
                      onChange={(e) => setContactName(e.target.value)}
                    />
                  </Field>
                  <Field label="Phone number" htmlFor={`${id}-cmobile`}>
                    <input
                      id={`${id}-cmobile`}
                      className={inputClass}
                      value={contactMobile}
                      maxLength={20}
                      onChange={(e) => setContactMobile(e.target.value)}
                    />
                  </Field>
                </div>
              </div>

              {/* Delivery or Collection */}
              <div className="space-y-3 rounded-2xl border border-[#e5e7eb] bg-[#f8fafc]/60 p-3.5">
                <p className="text-[13px] font-bold text-[#0f172a]">2. Delivery or Collection Details</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfilment("delivery")}
                    aria-pressed={fulfilment === "delivery"}
                    className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-[13.5px] font-semibold transition-colors ${
                      fulfilment === "delivery"
                        ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c]"
                        : "border-[#e2e8f0] bg-white text-[#475569] hover:text-[#0f172a]"
                    }`}
                  >
                    <Truck size={16} aria-hidden />
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfilment("collection")}
                    aria-pressed={fulfilment === "collection"}
                    className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-[13.5px] font-semibold transition-colors ${
                      fulfilment === "collection"
                        ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c]"
                        : "border-[#e2e8f0] bg-white text-[#475569] hover:text-[#0f172a]"
                    }`}
                  >
                    <Store size={16} aria-hidden />
                    Collection / Pickup
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {fulfilment === "delivery" ? (
                    <Field label="Delivery village / site" htmlFor={`${id}-dest`}>
                      <input
                        id={`${id}-dest`}
                        className={inputClass}
                        placeholder="Enter delivery location"
                        value={destination}
                        maxLength={120}
                        onChange={(e) => setDestination(e.target.value)}
                      />
                    </Field>
                  ) : (
                    <div className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-[12.5px] text-[#475569]">
                      <p className="font-semibold text-[#0f172a]">Godown Self-Collection</p>
                      <p className="mt-0.5">Collect with your vehicle after confirmation.</p>
                    </div>
                  )}
                  <Field label={fulfilment === "delivery" ? "Need it by" : "Collection date"} htmlFor={`${id}-by`} hint="Optional">
                    <DatePicker id={`${id}-by`} label="Preferred date" value={deliverBy} onChange={setDeliverBy} min={todayISO()} clearable />
                  </Field>
                </div>

                <Field label="Order note" htmlFor={`${id}-note`} hint="Optional">
                  <input
                    id={`${id}-note`}
                    className={inputClass}
                    placeholder="Any vehicle or unloading instructions"
                    value={remarks}
                    maxLength={300}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </Field>
              </div>

              {offerChoices.length > 0 && (
                <fieldset className="space-y-2 rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4]/70 p-3.5">
                  <legend className="sr-only">Use an offer</legend>
                  <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#0f172a]">
                    <BadgePercent size={15} className="text-[#15803d]" aria-hidden /> Use an offer
                  </p>
                  <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-[13.5px] text-[#334155]">
                    <input type="radio" name={`${id}-offer`} checked={!chosenOffer} onChange={() => setOfferId("")} className="size-4 accent-[#f97316]" />
                    No offer
                  </label>
                  {offerChoices.map(({ offer, shortBy }) => (
                    <label
                      key={offer.id}
                      className={`flex min-h-10 items-start gap-2.5 rounded-xl bg-white px-3 py-2 text-[13.5px] ${shortBy ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                    >
                      <input
                        type="radio"
                        name={`${id}-offer`}
                        disabled={Boolean(shortBy)}
                        checked={chosenOffer?.id === offer.id}
                        onChange={() => setOfferId(offer.id)}
                        className="mt-0.5 size-4 accent-[#f97316]"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold text-[#0f172a]">
                          {offer.title} <span className="font-semibold text-[#15803d]">· {offer.text}</span>
                        </span>
                        <span className="block text-[12.5px] text-[#64748b]">{shortBy ?? offer.conditions.join(" · ")}</span>
                      </span>
                    </label>
                  ))}
                  <p className="text-[12px] text-[#64748b]">The offer is applied by our team when your bill is made.</p>
                </fieldset>
              )}

              {/* Offline Payment Notice + Total */}
              <div className="rounded-2xl border border-[#fed7aa] bg-[#fff7ed]/60 p-3.5 text-[12.5px] text-[#9a3412]">
                <p className="font-semibold">Offline Payment Process</p>
                <p className="mt-0.5">
                  No online payment is taken here. Employees confirm your order first, and payments are updated offline once received.
                </p>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px]">
                <span className="font-bold text-[#0f172a]">Total Order Amount</span>
                <span className="font-bold tabular-nums text-[#0f172a]">
                  {subtotal > 0 ? formatINR(subtotal) : "Confirmed on review"}
                </span>
              </div>

              {problem && (
                <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
                  {problem}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {step !== "success" && items.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#f1f5f9] bg-[#f8fafc] px-4 py-3 sm:px-5">
            {step === "cart" ? (
              <>
                <button
                  type="button"
                  onClick={onBackToShop}
                  className="inline-flex h-10 items-center rounded-xl border border-[#e2e8f0] bg-white px-4 text-[13.5px] font-semibold text-[#334155] hover:bg-[#f1f5f9]"
                >
                  Continue Shopping
                </button>
                {signedIn || preview ? (
                  <button
                    type="button"
                    onClick={goToCheckout}
                    className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#f97316] px-5 text-[14px] font-semibold text-white hover:bg-[#ea580c] sm:flex-initial"
                  >
                    Proceed to Checkout
                  </button>
                ) : (
                  <Link
                    href="/portal/login"
                    className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#f97316] px-5 text-[14px] font-semibold text-white hover:bg-[#ea580c] sm:flex-initial"
                  >
                    <LogIn size={15} aria-hidden />
                    Login to Checkout
                  </Link>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep("cart")}
                  className="inline-flex h-10 items-center rounded-xl border border-[#e2e8f0] bg-white px-4 text-[13.5px] font-semibold text-[#334155] hover:bg-[#f1f5f9]"
                >
                  Back to Cart
                </button>
                <button
                  type="button"
                  onClick={submitOrder}
                  disabled={pending}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#f97316] px-5 text-[14px] font-semibold text-white hover:bg-[#ea580c] disabled:opacity-60 sm:flex-initial"
                >
                  {pending && <LoaderCircle size={15} className="animate-spin" aria-hidden />}
                  {pending ? "Placing Order…" : "Place Order"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
