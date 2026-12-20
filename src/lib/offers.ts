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

/** A product as the offer pages need it: its category, brand and type. */
export type OfferCatalogueItem = { id: string; name: string; brand: string; variant?: string; category: string; categoryLabel: string };

/** The type of a product within its brand ("PPC", "8 mm"), or its name when it has none. */
export const productType = (p: Pick<OfferCatalogueItem, "name" | "brand" | "variant">) =>
  p.variant?.trim() || p.name.replace(new RegExp(`^${p.brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "").trim() || p.name;

/**
 * The chosen products in a few words, by what was picked: a whole category ("all Cement"), a whole brand
 * ("Ramco, all types") or the types ("UltraTech PPC, OPC"). `all` is every product in use.
 */
export function productsSummary(ids: string[], all: OfferCatalogueItem[]): string {
  const picked = new Set(ids);
  const parts: string[] = [];
  for (const category of [...new Set(all.filter((p) => picked.has(p.id)).map((p) => p.category))]) {
    const inCategory = all.filter((p) => p.category === category);
    const chosen = inCategory.filter((p) => picked.has(p.id));
    if (chosen.length === inCategory.length && inCategory.length > 1) {
      parts.push(`all ${chosen[0].categoryLabel}`);
      continue;
    }
    for (const brand of [...new Set(chosen.map((p) => p.brand))]) {
      const ofBrand = inCategory.filter((p) => p.brand === brand);
      const types = chosen.filter((p) => p.brand === brand);
      parts.push(types.length === ofBrand.length && ofBrand.length > 1 ? `${brand}, all types` : `${brand} ${types.map(productType).join(", ")}`);
    }
  }
  return parts.length > 3 ? `${parts.slice(0, 3).join("; ")} and ${parts.length - 3} more` : parts.join("; ");
}

/** The offer's conditions as short lines for customers and the owner's list. `products` says which products, in words. */
export function offerConditions(o: Pick<Offer, "productIds" | "minQty" | "minValue" | "to">, products: (ids: string[]) => string): string[] {
  const ids = o.productIds ?? [];
  const on = ids.length > 0 ? products(ids) : "";
  return [
    on ? `On ${on}` : "",
    o.minQty ? `Order at least ${formatNumber(o.minQty)} ${ids.length === 1 ? "units" : "units in all"}` : "",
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
