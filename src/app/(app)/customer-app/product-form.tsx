"use client";

import { Check, Trash2, UploadCloud } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Product, ProductStock } from "@/lib/data/types";
import { categoryLabel, perUnitLabel } from "@/lib/product-options";
import { createProductAction, updateProductAction } from "./actions";

const POPULAR_CATEGORIES = ["Cement", "Steel", "Paints", "Pipes & Fittings", "Bricks & Blocks", "Hardware", "Chemicals", "Aggregates", "Electricals", "Roofing"];

const UNIT_OPTIONS = [
  { value: "kg", label: "Kilograms (kg)" },
  { value: "bar", label: "Bars / Rods (bar)" },
  { value: "bag", label: "Bags (bag)" },
  { value: "mt", label: "Metric Tonnes (MT / Ton)" },
  { value: "piece", label: "Pieces / Nos (pcs)" },
  { value: "bundle", label: "Bundles (bundle)" },
  { value: "box", label: "Boxes / Cartons (box)" },
  { value: "metre", label: "Meters (m)" },
  { value: "sqft", label: "Square feet (sq.ft)" },
  { value: "litre", label: "Litres (L)" },
  { value: "qtl", label: "Quintals (qtl)" },
  { value: "load", label: "Trips / Loads (load)" },
  { value: "custom", label: "Other / Custom unit…" },
];

const STOCK_OPTIONS: { value: ProductStock; label: string }[] = [
  { value: "in", label: "In stock" },
  { value: "out", label: "Out of stock" },
  { value: "auto", label: "Godown stock" },
];

const unitFor = (category: string) => {
  const c = category.toLowerCase();
  return c === "cement" ? "bag" : c === "steel" ? "kg" : c === "paints" ? "litre" : "piece";
};

/** Resizes and compresses an uploaded product picture to a small JPEG data URL in the browser. */
async function processProductPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

/**
 * A product, new or to edit: what it is (category, brand, item, unit, picture) and what customers see (price, a short
 * line, in or out of stock, shown or hidden). Bills are still priced by the owner on each sale.
 */
export function ProductForm({
  product,
  categories,
  brands,
  preselectedCategory,
}: {
  product?: Product;
  /** Every category in the owner's order (saved names). */
  categories: string[];
  /** Brands already used, by category (lower-case key). */
  brands: Record<string, string[]>;
  preselectedCategory?: string;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const choices = [...new Map([...categories, ...POPULAR_CATEGORIES].map((c) => [c.toLowerCase(), categoryLabel(c)])).values()];
  const startCategory = categoryLabel(product?.category ?? preselectedCategory ?? categories[0] ?? "Cement");
  const knownUnit = (u: string) => UNIT_OPTIONS.some((o) => o.value === u);

  const [category, setCategory] = useState(startCategory);
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [typingBrand, setTypingBrand] = useState(false);
  const [variant, setVariant] = useState(product?.variant ?? product?.name ?? "");
  const [unit, setUnit] = useState(product ? (knownUnit(product.unit) ? product.unit : "custom") : unitFor(startCategory));
  const [customUnit, setCustomUnit] = useState(product && !knownUnit(product.unit) ? product.unit : "");
  const [photo, setPhoto] = useState<string | null>(product?.image ?? null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [price, setPrice] = useState(product?.price ? String(product.price) : "");
  const [note, setNote] = useState(product?.note ?? "");
  const [stock, setStock] = useState<ProductStock>(product?.stock ?? "in");
  const [shown, setShown] = useState(!product?.hidden);
  const [active, setActive] = useState(product?.active ?? true);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const brandsHere = brands[category.toLowerCase()] ?? [];
  const effectiveUnit = unit === "custom" ? customUnit.trim().toLowerCase() : unit;
  const valid = category.trim() && brand.trim() && variant.trim() && effectiveUnit;

  function pickCategory(next: string) {
    setCategory(next);
    if (!product) {
      setBrand("");
      setTypingBrand(false);
      setUnit(unitFor(next));
    }
  }

  async function handleFile(file?: File) {
    if (!file) return;
    setPhotoError(null);
    if (!file.type.startsWith("image/")) return setPhotoError("Choose a picture (PNG, JPG or WEBP).");
    if (file.size > 8 * 1024 * 1024) return setPhotoError("That picture is too big. Choose one under 8 MB.");
    try {
      setPhoto(await processProductPhoto(file));
    } catch {
      setPhotoError("Couldn't read that picture. Try another.");
    }
  }

  function submit() {
    if (!valid || pending) return;
    setProblem(null);
    const input = {
      brand,
      variant,
      // A category already saved keeps its exact name (the list shows it with a capital letter).
      category: categories.find((c) => c.toLowerCase() === category.toLowerCase()) ?? category,
      unit: effectiveUnit,
      // Unchanged keeps the saved picture; removed sends null.
      image: photo === (product?.image ?? null) ? undefined : photo,
      price,
      note,
      stock,
      hidden: !shown,
      active,
    };
    startTransition(async () => {
      const result = product ? await updateProductAction(product.id, input) : await createProductAction(input);
      if (!result.ok) {
        setProblem(result.problem);
        return;
      }
      toast(product ? `${result.product.name} saved` : `${result.product.name} added`);
      router.push("/customer-app");
      router.refresh();
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <SectionCard title="The product">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor={`${id}-category`}>
            <Select
              id={`${id}-category`}
              label="Category"
              value={choices.find((c) => c.toLowerCase() === category.toLowerCase()) ?? category}
              onChange={pickCategory}
              options={[...new Set([...choices, category])].map((c) => ({ value: c, label: c }))}
              searchable
              action={{ label: "New category", onPick: (query) => query.trim() && pickCategory(query.trim()) }}
            />
          </Field>
          <Field label="Sold by" htmlFor={`${id}-unit`}>
            <Select id={`${id}-unit`} label="Sold by" value={unit} onChange={setUnit} options={UNIT_OPTIONS} searchable />
          </Field>
          {unit === "custom" && (
            <Field label="Unit name" htmlFor={`${id}-custom-unit`} className="sm:col-start-2">
              <input id={`${id}-custom-unit`} className={inputClass} value={customUnit} onChange={(e) => setCustomUnit(e.target.value)} placeholder="Like packet, roll or drum" maxLength={20} required />
            </Field>
          )}
          <Field label="Brand" htmlFor={`${id}-brand`}>
            {typingBrand || brandsHere.length === 0 || (brand && !brandsHere.includes(brand)) ? (
              <div className="flex items-center gap-2">
                <input id={`${id}-brand`} className={inputClass} value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Like UltraTech or Tata" maxLength={50} autoCapitalize="words" required />
                {brandsHere.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTypingBrand(false);
                      setBrand(product?.brand && brandsHere.includes(product.brand) ? product.brand : "");
                    }}
                    className="shrink-0 text-[13px] font-medium text-link hover:underline"
                  >
                    Pick from list
                  </button>
                )}
              </div>
            ) : (
              <Select
                id={`${id}-brand`}
                label="Brand"
                placeholder="Choose brand"
                value={brand}
                onChange={setBrand}
                options={brandsHere.map((b) => ({ value: b, label: b }))}
                searchable
                action={{
                  label: "New brand",
                  onPick: (query) => {
                    setBrand(query);
                    setTypingBrand(true);
                  },
                }}
              />
            )}
          </Field>
          <Field label="Item name" htmlFor={`${id}-variant`}>
            <input id={`${id}-variant`} className={inputClass} value={variant} onChange={(e) => setVariant(e.target.value)} placeholder="Like OPC 53 or TMT 12 mm" maxLength={50} required />
          </Field>
        </div>

        <div className="mt-4 space-y-1.5">
          <p className="text-[13px] text-ink-secondary">
            Picture <span className="text-ink-tertiary">(optional, customers see it)</span>
          </p>
          {photo ? (
            <div className="flex items-center gap-4 rounded-2xl border border-hairline bg-card p-3">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-hairline">
                <Image src={photo} alt="Product picture" fill unoptimized className="object-cover" />
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => fileInputRef.current?.click()} className="text-[13px] font-medium text-link hover:underline">
                  Change picture
                </button>
                <button type="button" onClick={() => setPhoto(null)} className="flex items-center gap-1 text-[13px] font-medium text-danger hover:underline">
                  <Trash2 size={13} aria-hidden /> Remove
                </button>
              </div>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-3 py-2.5 transition-colors",
                isDragging ? "border-accent bg-accent-soft/30" : "border-divider bg-card-subtle/50 hover:border-accent/60 hover:bg-card-subtle",
              )}
            >
              <UploadCloud size={18} className="shrink-0 text-accent" aria-hidden />
              <p className="text-[13px] text-ink">
                Add a picture <span className="text-ink-tertiary">· PNG, JPG or WEBP under 8 MB</span>
              </p>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {photoError && <p className="text-[12px] text-danger">{photoError}</p>}
        </div>
      </SectionCard>

      <SectionCard title="What customers see">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Price per ${perUnitLabel(effectiveUnit || "unit")}`} htmlFor={`${id}-price`} hint="Leave empty to show “Ask for price”. Bills are still priced on each sale.">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary" aria-hidden>
                ₹
              </span>
              <input id={`${id}-price`} className={cn(inputClass, "pl-8 tabular-nums")} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Ask for price" />
            </div>
          </Field>
          <Field label="Short line" htmlFor={`${id}-note`} hint="Optional, under the name, like “53 grade, 50 kg bag”">
            <input id={`${id}-note`} className={inputClass} value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <div className="mt-4 space-y-1.5">
          <p className="text-[13px] text-ink-secondary">Stock</p>
          <Segmented label="Stock" options={STOCK_OPTIONS} value={stock} onChange={setStock} className="max-w-md" />
          <p className="text-[12px] text-ink-tertiary">
            {stock === "auto"
              ? "Out of stock by itself when the godowns have none left (a product never stocked shows in stock)."
              : stock === "out"
                ? "Customers see it marked out of stock and can't order it."
                : "Customers see it in stock and can order it."}
          </p>
        </div>
        <div className="mt-3 divide-y divide-hairline">
          <Switch label="Show to customers" hint="Off keeps it off the customer's page only; staff still bill it" checked={shown} onChange={setShown} />
          <Switch label="In use" hint="Off takes it out of new sales, purchases, quotations and the customer's page" checked={active} onChange={setActive} />
        </div>
      </SectionCard>

      {problem && (
        <p role="alert" className="text-[14px] text-danger">
          {problem}
        </p>
      )}

      <div className="flex items-center justify-end gap-2.5">
        <Button type="button" variant="secondary" onClick={() => router.push("/customer-app")} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || !valid} className="gap-1.5">
          {pending ? (
            "Saving…"
          ) : (
            <>
              <Check size={16} strokeWidth={2.5} aria-hidden />
              {product ? "Save product" : "Add product"}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
