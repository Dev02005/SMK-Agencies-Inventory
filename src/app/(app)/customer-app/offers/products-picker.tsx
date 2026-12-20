"use client";

import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/cn";
import { productType, type OfferCatalogueItem } from "@/lib/offers";

const uniq = <T,>(xs: T[]) => [...new Set(xs)];

/**
 * Picks the offer's products the way the shop thinks of them: a category first (Cement, Steel…), then the brands in
 * it, then the types of each brand. Ticking a brand takes all its types; a type can be tapped on or off by itself.
 */
export function ProductsPicker({ products, value, onChange }: { products: OfferCatalogueItem[]; value: string[]; onChange: (ids: string[]) => void }) {
  const categories = useMemo(() => uniq(products.map((p) => p.category)), [products]);
  const picked = new Set(value);
  // Open on the first category that has something ticked, else the first one.
  const [category, setCategory] = useState(() => products.find((p) => picked.has(p.id))?.category ?? categories[0] ?? "");
  const inCategory = products.filter((p) => p.category === category);
  const brands = uniq(inCategory.map((p) => p.brand));

  const set = (ids: string[], on: boolean) => {
    const next = new Set(value);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChange([...next]);
  };
  const allIn = (ids: string[]) => ids.length > 0 && ids.every((id) => picked.has(id));
  const categoryIds = inCategory.map((p) => p.id);

  if (products.length === 0) return <p className="text-[14px] text-ink-secondary">No products yet. Add them under Products &amp; prices.</p>;

  return (
    <div className="space-y-3">
      {/* 1. The category */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Category">
        {categories.map((c) => {
          const ids = products.filter((p) => p.category === c).map((p) => p.id);
          const n = ids.filter((id) => picked.has(id)).length;
          const label = products.find((p) => p.category === c)?.categoryLabel ?? c;
          return (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={c === category}
              onClick={() => setCategory(c)}
              className={cn(
                "flex h-10 items-center gap-2 rounded-full border px-4 text-[14px] transition-colors",
                c === category ? "border-accent bg-accent text-white" : "border-hairline bg-card text-ink hover:border-accent/50",
              )}
            >
              {label}
              {n > 0 && (
                <span className={cn("rounded-full px-1.5 text-[12px] font-semibold tabular-nums", c === category ? "bg-white/25 text-white" : "bg-accent-soft text-accent")}>{n}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card-subtle px-3 py-2">
        <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[14px] font-medium text-ink">
          <Checkbox checked={allIn(categoryIds)} onChange={(e) => set(categoryIds, e.target.checked)} />
          Every {inCategory[0]?.categoryLabel ?? "product"} brand and type
        </label>
        <span className="text-[13px] text-ink-secondary">
          {brands.length} {brands.length === 1 ? "brand" : "brands"} · {inCategory.length} {inCategory.length === 1 ? "type" : "types"}
        </span>
      </div>

      {/* 2. The brands, each with 3. its types */}
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {brands.map((brand) => {
          const types = inCategory.filter((p) => p.brand === brand);
          const ids = types.map((p) => p.id);
          const n = ids.filter((id) => picked.has(id)).length;
          return (
            <li key={brand} className={cn("rounded-xl border p-3 transition-colors", n > 0 ? "border-accent/60 bg-accent-soft/40" : "border-hairline bg-card")}>
              <label className="flex cursor-pointer items-center gap-2.5">
                <Checkbox checked={allIn(ids)} onChange={(e) => set(ids, e.target.checked)} />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{brand}</span>
                <span className="shrink-0 text-[12.5px] text-ink-secondary">{n === 0 ? `${types.length} ${types.length === 1 ? "type" : "types"}` : n === types.length ? "All types" : `${n} of ${types.length}`}</span>
              </label>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {types.map((p) => {
                  const on = picked.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set([p.id], !on)}
                      className={cn(
                        "flex h-8 items-center gap-1 rounded-full border px-3 text-[13px] transition-colors",
                        on ? "border-accent bg-accent text-white" : "border-hairline bg-card text-ink-secondary hover:border-accent/50 hover:text-ink",
                      )}
                    >
                      {on && <Check size={13} strokeWidth={2.6} aria-hidden />}
                      {productType(p)}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
