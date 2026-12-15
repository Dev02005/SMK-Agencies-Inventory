"use client";

import { ChevronDown, Package } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { perUnitLabel } from "@/lib/product-options";

type Group = { name: string; label: string; products: (Product & { inStock: boolean })[] };

/** How many products a category shows before "Show all", so a long list doesn't make the page endless. */
const FIRST = 6;

/**
 * What we sell, as the owner set it up in the Customer app: each category in the owner's order, its first few
 * products (Show all opens the rest), each with its picture, price per unit (or "Ask for price") and stock.
 */
export function Catalogue({ groups }: { groups: Group[] }) {
  const [open, setOpen] = useState<string[]>([]);
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="catalogue-title" className="surface @container p-4 md:p-6" data-export-skip>
      <h2 id="catalogue-title" className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
        Our products and prices
      </h2>
      <p className="mt-0.5 text-[13px] text-ink-secondary">Prices can change; we confirm the final price on your bill.</p>
      <div className="mt-4 space-y-5">
        {groups.map((g) => {
          const all = open.includes(g.name);
          const shown = all ? g.products : g.products.slice(0, FIRST);
          const more = g.products.length - FIRST;
          return (
            <div key={g.name}>
              <h3 className="mb-2 flex items-baseline justify-between gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                {g.label}
                <span className="text-[12px] font-normal normal-case tracking-normal text-ink-tertiary">
                  {g.products.length} {g.products.length === 1 ? "product" : "products"}
                </span>
              </h3>
              <ul className="grid gap-2 @lg:grid-cols-2 @3xl:grid-cols-3">
                {shown.map((p) => (
                  <li key={p.id} className="flex items-center gap-2.5 rounded-xl border border-hairline bg-card p-2.5">
                    {p.image ? (
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-lg border border-hairline">
                        <Image src={p.image} alt="" fill unoptimized className="object-cover" />
                      </span>
                    ) : (
                      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-card-subtle text-ink-tertiary">
                        <Package size={19} strokeWidth={1.8} aria-hidden />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold text-ink">{p.name}</span>
                      {p.note && <span className="block truncate text-[12px] text-ink-secondary">{p.note}</span>}
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        {p.price ? (
                          <span className="text-[14.5px] font-semibold tabular-nums text-ink">
                            {formatINR(p.price)}
                            <span className="text-[12px] font-normal text-ink-secondary"> per {perUnitLabel(p.unit)}</span>
                          </span>
                        ) : (
                          <span className="text-[12.5px] text-ink-secondary">Ask for price</span>
                        )}
                        <span className={p.inStock ? "text-[12px] font-medium text-good" : "text-[12px] font-medium text-danger"}>{p.inStock ? "In stock" : "Out of stock"}</span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              {more > 0 && (
                <button
                  type="button"
                  onClick={() => setOpen((o) => (all ? o.filter((x) => x !== g.name) : [...o, g.name]))}
                  aria-expanded={all}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-hairline py-2 text-[13.5px] font-medium text-link transition-colors hover:bg-card-subtle"
                >
                  {all ? `Show fewer ${g.label.toLowerCase()}` : `Show all ${g.products.length} ${g.label.toLowerCase()}`}
                  <ChevronDown size={15} className={all ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
