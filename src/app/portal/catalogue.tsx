"use client";

import { ChevronDown, Minus, Package, Plus, ShoppingCart } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { perUnitLabel } from "@/lib/product-options";

export type CatalogueProduct = Product & { inStock: boolean };
export type CatalogueGroup = { name: string; label: string; products: CatalogueProduct[] };

type BrandGroup = {
  brand: string;
  products: CatalogueProduct[];
};

const INITIAL_BRANDS = 4;

function groupByBrand(products: CatalogueProduct[]): BrandGroup[] {
  const map = new Map<string, CatalogueProduct[]>();
  for (const p of products) {
    const brand = p.brand?.trim() || "Other";
    const list = map.get(brand);
    if (list) list.push(p);
    else map.set(brand, [p]);
  }
  return [...map.entries()]
    .map(([brand, items]) => ({
      brand,
      products: items.sort((a, b) => typeLabel(a).localeCompare(typeLabel(b), undefined, { numeric: true })),
    }))
    .sort((a, b) => a.brand.localeCompare(b.brand));
}

function typeLabel(p: CatalogueProduct): string {
  if (p.variant?.trim()) return p.variant.trim();
  const brand = p.brand?.trim();
  if (brand && p.name.toLowerCase().startsWith(brand.toLowerCase())) {
    const trimmed = p.name.slice(brand.length).trim();
    if (trimmed) return trimmed;
  }
  return p.name;
}

/**
 * Products grouped by Category → Brand → Type/Variant for the Customer App home screen with direct cart actions.
 */
export function Catalogue({
  groups,
  cartQuantities = {},
  onAddToCart,
  onStepCart,
  expandAll = false,
}: {
  groups: CatalogueGroup[];
  cartQuantities?: Record<string, number>;
  onAddToCart?: (productId: string) => void;
  onStepCart?: (productId: string, delta: number) => void;
  /** True when a single category is focused or search is active, so all brands are shown immediately. */
  expandAll?: boolean;
}) {
  const [openCategories, setOpenCategories] = useState<string[]>([]);
  const [selectedBrands, setSelectedBrands] = useState<Record<string, string>>({});

  if (groups.length === 0) return null;

  return (
    <section aria-labelledby="catalogue-title" className="space-y-5" data-export-skip>
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <div>
          <h2 id="catalogue-title" className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">
            Products by Category &amp; Brand
          </h2>
          <p className="text-[12.5px] text-[#64748b]">Pick a category, choose a brand, then select the type you need.</p>
        </div>
      </div>

      <div className="space-y-6">
        {groups.map((g) => {
          const allBrands = groupByBrand(g.products);
          const pickedBrand = selectedBrands[g.name] && allBrands.some((b) => b.brand === selectedBrands[g.name])
            ? selectedBrands[g.name]
            : "all";
          const visibleBrandPool = pickedBrand === "all" ? allBrands : allBrands.filter((b) => b.brand === pickedBrand);
          const isCategoryExpanded = expandAll || pickedBrand !== "all" || openCategories.includes(g.name);
          const shownBrands = isCategoryExpanded ? visibleBrandPool : visibleBrandPool.slice(0, INITIAL_BRANDS);
          const hiddenBrandCount = visibleBrandPool.length - shownBrands.length;

          return (
            <div key={g.name} id={`cat-${g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="text-[15.5px] font-bold text-[#0f172a]">{g.label}</h3>
                <span className="text-[12px] font-medium text-[#64748b]">
                  {allBrands.length} {allBrands.length === 1 ? "brand" : "brands"} · {g.products.length} {g.products.length === 1 ? "type" : "types"}
                </span>
              </div>

              {/* Brand selector chips within this category */}
              {allBrands.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`${g.label} brands`}>
                  <button
                    type="button"
                    aria-pressed={pickedBrand === "all"}
                    onClick={() => setSelectedBrands((prev) => ({ ...prev, [g.name]: "all" }))}
                    className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
                      pickedBrand === "all"
                        ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c]"
                        : "border-[#e5e7eb] bg-white text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]"
                    }`}
                  >
                    All brands
                  </button>
                  {allBrands.map((b) => {
                    const active = pickedBrand === b.brand;
                    return (
                      <button
                        key={b.brand}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedBrands((prev) => ({ ...prev, [g.name]: active ? "all" : b.brand }))}
                        className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
                          active
                            ? "border-[#f97316] bg-[#fff7ed] text-[#ea580c]"
                            : "border-[#e5e7eb] bg-white text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]"
                        }`}
                      >
                        {b.brand}
                        <span className="ml-1 text-[11px] font-normal opacity-75">({b.products.length})</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Each Brand & its Types inside this Category */}
              <div className="space-y-3.5">
                {shownBrands.map((b) => {
                  const brandThumb = b.products.find((p) => p.image)?.image;
                  return (
                    <div
                      key={`${g.name}-${b.brand}`}
                      className="space-y-2.5 rounded-2xl border border-[#e5e7eb] bg-[#f8fafc]/70 p-3 @md:p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-lg border border-[#e5e7eb] bg-white text-[11px] font-bold text-[#ea580c]">
                            {brandThumb ? (
                              <Image src={brandThumb} alt={b.brand} fill unoptimized className="object-contain p-0.5" />
                            ) : (
                              b.brand.slice(0, 2).toUpperCase()
                            )}
                          </span>
                          <h4 className="truncate text-[14px] font-bold text-[#0f172a]">{b.brand}</h4>
                        </div>
                        <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#64748b] ring-1 ring-[#e5e7eb]">
                          {b.products.length} {b.products.length === 1 ? "type" : "types"}
                        </span>
                      </div>

                      <ul className="grid grid-cols-2 gap-2.5 @md:grid-cols-3 @md:gap-3 @2xl:grid-cols-4 @5xl:grid-cols-5">
                        {b.products.map((p) => {
                          const variantName = typeLabel(p);
                          return (
                            <li
                              key={p.id}
                              className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-[#cbd5e1]"
                            >
                              <div className="relative h-24 w-full overflow-hidden bg-[#f8fafc] @md:h-28 @2xl:h-32">
                                {p.image ? (
                                  <Image src={p.image} alt={p.name} fill unoptimized className="object-contain p-2" />
                                ) : (
                                  <div className="grid size-full place-items-center bg-gradient-to-br from-[#fff7ed] to-[#f8fafc] text-[#ea580c]">
                                    <Package size={24} strokeWidth={1.6} aria-hidden />
                                  </div>
                                )}
                                <span
                                  className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm @md:text-[10.5px] ${
                                    p.inStock ? "bg-[#ecfdf5]/95 text-[#047857]" : "bg-white/95 text-[#dc2626]"
                                  }`}
                                >
                                  {p.inStock ? "In stock" : "Out of stock"}
                                </span>
                              </div>

                              <div className="flex flex-1 flex-col p-2.5 @md:p-3">
                                <p className="text-[10.5px] font-medium uppercase tracking-wide text-[#64748b]">{b.brand}</p>
                                <p className="mt-0.5 line-clamp-2 text-[13px] font-semibold leading-snug text-[#0f172a] @md:text-[13.5px]">
                                  {variantName}
                                </p>
                                {p.note && <p className="mt-0.5 line-clamp-1 text-[11px] text-[#64748b]">{p.note}</p>}

                                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2.5">
                                  <div className="min-w-0">
                                    {p.price ? (
                                      <p className="text-[13.5px] font-bold tabular-nums text-[#0f172a] @md:text-[14px]">
                                        {formatINR(p.price)}
                                        <span className="text-[10.5px] font-normal text-[#64748b]"> / {perUnitLabel(p.unit)}</span>
                                      </p>
                                    ) : (
                                      <p className="text-[11.5px] font-medium text-[#64748b]">Ask for price</p>
                                    )}
                                  </div>

                                  {p.inStock && onAddToCart && (
                                    (cartQuantities[p.id] ?? 0) > 0 && onStepCart ? (
                                      <div className="inline-flex h-8 shrink-0 items-center overflow-hidden rounded-xl border border-[#f97316] bg-[#fff7ed] text-[#ea580c]">
                                        <button
                                          type="button"
                                          onClick={() => onStepCart(p.id, -1)}
                                          aria-label={`Decrease quantity for ${p.name}`}
                                          className="grid h-full w-7 place-items-center hover:bg-[#ffedd5]"
                                        >
                                          <Minus size={13} strokeWidth={2.5} aria-hidden />
                                        </button>
                                        <span className="min-w-[24px] px-1 text-center text-[12px] font-bold tabular-nums text-[#0f172a]">
                                          {cartQuantities[p.id]}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => onStepCart(p.id, 1)}
                                          aria-label={`Increase quantity for ${p.name}`}
                                          className="grid h-full w-7 place-items-center hover:bg-[#ffedd5]"
                                        >
                                          <Plus size={13} strokeWidth={2.5} aria-hidden />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => onAddToCart(p.id)}
                                        aria-label={`Add ${p.name} to cart`}
                                        className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-xl bg-[#fff7ed] px-2.5 text-[12px] font-semibold text-[#ea580c] transition-colors hover:bg-[#ffedd5]"
                                      >
                                        <ShoppingCart size={13} strokeWidth={2.3} aria-hidden />
                                        Add
                                      </button>
                                    )
                                  )}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>

              {(hiddenBrandCount > 0 || (openCategories.includes(g.name) && !expandAll && pickedBrand === "all" && allBrands.length > INITIAL_BRANDS)) && (
                <button
                  type="button"
                  onClick={() =>
                    setOpenCategories((prev) =>
                      prev.includes(g.name) ? prev.filter((x) => x !== g.name) : [...prev, g.name],
                    )
                  }
                  aria-expanded={isCategoryExpanded}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#e5e7eb] bg-white py-2 text-[13px] font-semibold text-[#ea580c] transition-colors hover:bg-[#fff7ed]/60"
                >
                  {hiddenBrandCount > 0
                    ? `See all ${allBrands.length} ${g.label.toLowerCase()} brands (${g.products.length} types)`
                    : `Show fewer ${g.label.toLowerCase()} brands`}
                  <ChevronDown size={15} className={hiddenBrandCount === 0 ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
