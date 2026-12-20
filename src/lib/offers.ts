import type { Offer, OfferKind } from "@/lib/data/types";
import { formatDate, formatINR, formatNumber } from "@/lib/format";

/** The kinds of offer the owner can make, in the order the form lists them. */
export const offerKinds: { value: OfferKind; label: string }[] = [
  { value: "percent", label: "% off" },
  { value: "amount", label: "₹ off" },
  { value: "free_item", label: "Item free" },
  { value: "points", label: "Extra loyalty points" },
  { value: "custom", label: "Anything else (in words)" },
];

/** What the offer gives, in a few words: "5% off", "₹500 off", "Free: 1 bag OPC", "50 extra points". */
export function offerText(o: Pick<Offer, "kind" | "value" | "freeItem" | "title">): string {
  switch (o.kind) {
    case "percent":
      return `${formatNumber(o.value ?? 0)}% off`;
    case "amount":
      return `${formatINR(o.value ?? 0)} off`;
    case "free_item":
      return `Free: ${o.freeItem || "a gift"}`;
    case "points":
      return `${formatNumber(o.value ?? 0)} extra points`;
    default:
      return o.title;
  }
}

/** The offer's conditions as short lines for customers and the owner's list. */
export function offerConditions(o: Pick<Offer, "productIds" | "minQty" | "minValue" | "to">, productName: (id: string) => string | undefined): string[] {
  const names = (o.productIds ?? []).map(productName).filter((n): n is string => Boolean(n));
  return [
    names.length > 0 ? `On ${names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ")}` : "",
    o.minQty ? `Order at least ${formatNumber(o.minQty)} ${names.length === 1 ? "units" : "units in all"}` : "",
    o.minValue ? `Order of ${formatINR(o.minValue)} or more` : "",
    `Till ${formatDate(o.to)}`,
  ].filter(Boolean);
}

export type OfferLine = { productId: string; qty: number; amount?: number };

/** What the cart still needs for the offer ("Add 20 more units"), or null when the order fits it. */
export function offerShortBy(o: Pick<Offer, "productIds" | "minQty" | "minValue">, lines: OfferLine[]): string | null {
  const only = o.productIds && o.productIds.length > 0 ? o.productIds : null;
  const on = only ? lines.filter((l) => only.includes(l.productId)) : lines;
  if (on.length === 0) return only ? "Add one of the offer's products" : "Add something to the cart";
  const qty = on.reduce((s, l) => s + l.qty, 0);
  const value = on.reduce((s, l) => s + (l.amount ?? 0), 0);
  if (o.minQty && qty < o.minQty) return `Add ${formatNumber(o.minQty - qty)} more units`;
  if (o.minValue && value < o.minValue) return `Add ${formatINR(o.minValue - value)} more`;
  return null;
}

export type OfferStatus = "running" | "upcoming" | "ended" | "hidden" | "used_up";

export function offerStatus(o: Pick<Offer, "shown" | "from" | "to" | "maxUses">, today: string, used: number): OfferStatus {
  if (!o.shown) return "hidden";
  if (today > o.to) return "ended";
  if (today < o.from) return "upcoming";
  if (o.maxUses && used >= o.maxUses) return "used_up";
  return "running";
}

export const offerStatusLabel: Record<OfferStatus, string> = {
  running: "Running",
  upcoming: "Starts later",
  ended: "Ended",
  hidden: "Hidden",
  used_up: "All used",
};
