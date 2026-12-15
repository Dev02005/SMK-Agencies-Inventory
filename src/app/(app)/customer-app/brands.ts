import type { Product } from "@/lib/data/types";

/** The brands already used in each category (lower-case key), for the brand picker on the product form. */
export function brandsByCategory(products: Product[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const p of products) {
    const key = p.category.toLowerCase();
    const list = (out[key] ??= []);
    if (p.brand && !list.includes(p.brand)) list.push(p.brand);
  }
  for (const list of Object.values(out)) list.sort((a, b) => a.localeCompare(b));
  return out;
}
