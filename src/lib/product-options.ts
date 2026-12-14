import type { Product } from "@/lib/data/types";

export const categoryLabels: Record<string, string> = { cement: "Cement", steel: "Steel" };

/** "Cement", "Steel", or any other saved category with a capital first letter. */
export const categoryLabel = (key: string) => categoryLabels[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : "Other");

/** The product's type within its brand: "Deccan OPC" → "OPC", "MS iron Vishaka" → "MS iron". */
export function variantOf(p: Product) {
  if (p.variant) return p.variant;
  return p.name.replace(new RegExp(`\\b${p.brand}\\b`, "i"), "").replace(/\s+/g, " ").trim() || p.name;
}
