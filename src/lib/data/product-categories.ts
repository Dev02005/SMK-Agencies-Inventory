import "server-only";
import { readRecord, writeRecord } from "./store";

const FILE = "product-categories.json";

/**
 * A product category as the owner set it up in the Customer app: its order on the customer's page and whether
 * customers see it at all. Products name their category by text; this list only adds order and shown/hidden, and
 * keeps a new category before any product is in it.
 */
export type ProductCategoryRecord = { name: string; shown: boolean };

const clean = (raw: unknown) => (typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "");

/** The saved categories, in the owner's order. */
export function readProductCategories(): ProductCategoryRecord[] {
  const data = readRecord(FILE) as { categories?: unknown[] } | undefined;
  const seen = new Set<string>();
  const out: ProductCategoryRecord[] = [];
  for (const c of Array.isArray(data?.categories) ? data.categories : []) {
    const x = c as Partial<ProductCategoryRecord> | null;
    const name = clean(x?.name);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({ name, shown: x?.shown !== false });
  }
  return out;
}

/** Saves the whole list; call it only inside saving(). */
export function writeProductCategories(categories: ProductCategoryRecord[]) {
  writeRecord(FILE, {
    about: "Product categories in the Customer app: their order on the customer's page and whether customers see them.",
    categories: categories.map((c) => ({ name: c.name, shown: c.shown })),
  });
}
