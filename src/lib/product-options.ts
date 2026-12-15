import type { Product } from "@/lib/data/types";

export const categoryLabels: Record<string, string> = { cement: "Cement", steel: "Steel" };

/** "Cement", "Steel", or any other saved category with a capital first letter. */
export const categoryLabel = (key: string) => categoryLabels[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : "Other");

/** One of the unit, for a price: "₹380 per bag", "₹62 per kg", "₹5,800 per MT". */
export const perUnitLabel = (unit: string) => ({ mt: "MT", qtl: "quintal", sqft: "sq.ft", ton: "tonne", unit: "unit" })[unit] ?? unit;

/** The product's type within its brand: "Deccan OPC" → "OPC", "MS iron Vishaka" → "MS iron". */
export function variantOf(p: Product) {
  if (p.variant) return p.variant;
  return p.name.replace(new RegExp(`\\b${p.brand}\\b`, "i"), "").replace(/\s+/g, " ").trim() || p.name;
}
