"use client";

import { ChevronDown, Minus, Package, Plus, ShoppingCart } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { perUnitLabel } from "@/lib/product-options";

export type CatalogueGroup = { name: string; label: string; products: (Product & { inStock: boolean })[] };

const FIRST = 6;

/**
 * Products displayed cleanly by category for the Customer App home screen with direct Shopping Cart actions.
 */
export function Catalogue({
  groups,
  cartQuantities = {},
  onAddToCart,
  onStepCart,
}: {
  groups: CatalogueGroup[];
  cartQuantities?: Record<string, number>;
  onAddToCart?: (productId: string) => void;
  onStepCart?: (productId: string, delta: number) => void;
}) {
  const [open, setOpen] = useState<string[]>([]);
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="catalogue-title" className="space-y-5" data-export-skip>
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <div>
          <h2 id="catalogue-title" className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">
            Products by Category
          </h2>
          <p className="text-[12.5px] text-[#64748b]">Prices may vary; final rates are confirmed on your bill.</p>
        </div>
      </div>

      <div className="space-y-6">
        {groups.map((g) => {
          const all = open.includes(g.name);
          const shown = all ? g.products : g.products.slice(0, FIRST);
          const more = g.products.length - FIRST;
          return (
            <div key={g.name} id={`cat-${g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="text-[15px] font-bold text-[#0f172a]">{g.label}</h3>
                <span className="text-[12px] font-medium text-[#64748b]">
                  {g.products.length} {g.products.length === 1 ? "item" : "items"}
                </span>
              </div>

              <ul className="grid grid-cols-2 gap-2.5 @md:grid-cols-3 @md:gap-3.5 @2xl:grid-cols-4 @5xl:grid-cols-5">
                {shown.map((p) => (
                  <li
                    key={p.id}
                    className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-[#cbd5e1]"
                  >
                    <div className="relative h-28 w-full overflow-hidden bg-[#f8fafc] @md:h-32 @2xl:h-36">
                      {p.image ? (
                        <Image src={p.image} alt={p.name} fill unoptimized className="object-contain p-2" />
                      ) : (
                        <div className="grid size-full place-items-center bg-gradient-to-br from-[#fff7ed] to-[#f8fafc] text-[#ea580c]">
                          <Package size={26} strokeWidth={1.6} aria-hidden />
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
                      <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#0f172a] @md:text-[13.5px]">{p.name}</p>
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
                ))}
              </ul>

              {more > 0 && (
                <button
                  type="button"
                  onClick={() => setOpen((o) => (all ? o.filter((x) => x !== g.name) : [...o, g.name]))}
                  aria-expanded={all}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#e5e7eb] bg-white py-2 text-[13px] font-semibold text-[#ea580c] transition-colors hover:bg-[#fff7ed]/60"
                >
                  {all ? `Show fewer ${g.label.toLowerCase()}` : `See all ${g.products.length} ${g.label.toLowerCase()}`}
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
