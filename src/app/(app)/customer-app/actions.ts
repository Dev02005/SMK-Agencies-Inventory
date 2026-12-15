"use server";

import { revalidatePath } from "next/cache";
import {
  addProduct,
  addProductCategory,
  deleteProduct,
  deleteProductCategory,
  getCurrentUser,
  getProducts,
  moveProductCategory,
  renameProductCategory,
  setProductCategoryShown,
  setProductHidden,
  setProductPrice,
  setProductStock,
  updateProduct,
} from "@/lib/data";
import type { Product, ProductStock } from "@/lib/data/types";

export type ProductResult = { ok: true } | { ok: false; problem: string };
export type SaveProductResult = { ok: true; product: Product } | { ok: false; problem: string };

/** The owner and the office run the Customer app (banners are the owner's alone, in banners/actions.ts). */
const canEdit = async () => {
  const user = await getCurrentUser();
  return user.role === "owner" || user.role === "office";
};
const NOT_ALLOWED = { ok: false as const, problem: "Only the owner and the office can change what customers see." };

/** Every page that shows products or the customer's catalogue. */
const refresh = () => {
  revalidatePath("/customer-app", "layout");
  revalidatePath("/portal");
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const stocks: ProductStock[] = ["in", "out", "auto"];
const MAX_PRICE = 10_000_000;

/** A price the owner typed: a positive number, rounded to paise; empty means no price ("Ask for price"). */
function readPrice(v: unknown): number | undefined | null {
  if (v === undefined || v === null || v === "") return undefined;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[,₹\s]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > MAX_PRICE) return null;
  return n === 0 ? undefined : Math.round(n * 100) / 100;
}

/** Cement and steel keep their small-letter names (the screens check them by that name); any other as typed. */
const readCategory = (v: unknown) => {
  const c = text(v, 40);
  return c.toLowerCase() === "cement" ? "cement" : c.toLowerCase() === "steel" ? "steel" : c || "General";
};

const readImage = (v: unknown) => (typeof v === "string" && v.startsWith("data:image/") && v.length < 1_500_000 ? v : undefined);

export type ProductInput = {
  brand: string;
  variant: string;
  category: string;
  unit: string;
  /** A new picture (data URL), null to take it off, undefined to keep it. */
  image?: string | null;
  price?: string | number;
  stock?: ProductStock;
  note?: string;
  active?: boolean;
  hidden?: boolean;
};

function readProduct(input: ProductInput) {
  const brand = text(input?.brand, 50);
  const variant = text(input?.variant, 50);
  const category = readCategory(input?.category);
  const unit = text(input?.unit, 20).toLowerCase() || (category === "cement" ? "bag" : category === "steel" ? "kg" : "piece");
  const price = readPrice(input?.price);
  if (!brand) return { problem: "Enter the brand or company." };
  if (!variant) return { problem: "Enter the item name." };
  if (price === null) return { problem: "Enter the price as a number, like 380 or 380.50." };
  return {
    value: {
      brand,
      variant,
      category,
      unit,
      image: input?.image === null ? null : readImage(input?.image),
      price,
      stock: stocks.find((s) => s === input?.stock) ?? "in",
      note: text(input?.note, 80) || undefined,
      active: input?.active !== false,
      hidden: input?.hidden === true,
    },
  };
}

/** A new product, with what customers see about it. */
export async function createProductAction(input: ProductInput): Promise<SaveProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  const read = readProduct(input);
  if (!read.value) return { ok: false, problem: read.problem };
  const v = read.value;
  const name = `${v.brand} ${v.variant}`.toLowerCase();
  if ((await getProducts()).some((p) => p.name.toLowerCase() === name)) return { ok: false, problem: "That product is already in the list." };
  const added = await addProduct({ brand: v.brand, variant: v.variant, category: v.category, unit: v.unit, image: v.image ?? undefined });
  // The customer fields go on with an edit, so the add stays the same everywhere else it is used.
  const saved = await updateProduct(added.id, { ...v, image: undefined });
  if (typeof saved === "string") return { ok: false, problem: saved };
  refresh();
  return { ok: true, product: saved };
}

/** Changes every field of a product. */
export async function updateProductAction(id: string, input: ProductInput): Promise<SaveProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  const read = readProduct(input);
  if (!read.value) return { ok: false, problem: read.problem };
  const saved = await updateProduct(String(id), read.value);
  if (typeof saved === "string") return { ok: false, problem: saved };
  refresh();
  return { ok: true, product: saved };
}

/** Deletes a product (refused while a saved lorry has it). */
export async function deleteProductAction(id: string): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  const problem = await deleteProduct(String(id));
  if (problem) return { ok: false, problem };
  refresh();
  return { ok: true };
}

/** Shows a product on the customer's page or keeps it off; staff screens are unaffected. */
export async function setProductShownAction(id: string, shown: boolean): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  if (!(await setProductHidden(String(id), !shown))) return { ok: false, problem: "This product is no longer there. Reload the page." };
  refresh();
  return { ok: true };
}

/** Sets only the price customers see. */
export async function setProductPriceAction(id: string, price: string): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  const value = readPrice(price);
  if (value === null) return { ok: false, problem: "Enter the price as a number, like 380 or 380.50." };
  if (!(await setProductPrice(String(id), value))) return { ok: false, problem: "This product is no longer there. Reload the page." };
  refresh();
  return { ok: true };
}

/** In stock, out of stock, or follow the godown stock. */
export async function setProductStockAction(id: string, stock: ProductStock): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  if (!stocks.includes(stock)) return { ok: false, problem: "Pick in stock, out of stock or follow the godown stock." };
  if (!(await setProductStock(String(id), stock))) return { ok: false, problem: "This product is no longer there. Reload the page." };
  refresh();
  return { ok: true };
}

// ── Categories ────────────────────────────────────────────────────────────────

const categoryDone = (problem: string | null): ProductResult => {
  if (problem) return { ok: false, problem };
  refresh();
  return { ok: true };
};

export async function addCategoryAction(name: string): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  const clean = text(name, 40);
  if (!clean) return { ok: false, problem: "Enter the category's name." };
  return categoryDone(await addProductCategory(clean));
}

export async function renameCategoryAction(from: string, to: string): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  const clean = text(to, 40);
  if (!clean) return { ok: false, problem: "Enter the category's new name." };
  return categoryDone(await renameProductCategory(String(from), clean));
}

export async function setCategoryShownAction(name: string, shown: boolean): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  return categoryDone(await setProductCategoryShown(String(name), Boolean(shown)));
}

export async function moveCategoryAction(name: string, by: -1 | 1): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  return categoryDone(await moveProductCategory(String(name), by === -1 ? -1 : 1));
}

export async function deleteCategoryAction(name: string): Promise<ProductResult> {
  if (!(await canEdit())) return NOT_ALLOWED;
  return categoryDone(await deleteProductCategory(String(name)));
}
