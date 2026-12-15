import { Package } from "lucide-react";
import Image from "next/image";
import type { Product } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { perUnitLabel } from "@/lib/product-options";

type Group = { name: string; label: string; products: (Product & { inStock: boolean })[] };

/**
 * What we sell, as the owner set it up in the Customer app: each category in the owner's order, each product with its
 * picture, price per unit (or "Ask for price") and whether it is in stock.
 */
export function Catalogue({ groups }: { groups: Group[] }) {
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="catalogue-title" className="surface p-5 md:p-6" data-export-skip>
      <h2 id="catalogue-title" className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
        Our products and prices
      </h2>
      <p className="mt-0.5 text-[13px] text-ink-secondary">Prices can change; we confirm the final price on your bill.</p>
      <div className="mt-4 space-y-5">
        {groups.map((g) => (
          <div key={g.name}>
            <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">{g.label}</h3>
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {g.products.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-hairline bg-card p-3">
                  {p.image ? (
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-hairline">
                      <Image src={p.image} alt="" fill unoptimized className="object-cover" />
                    </span>
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-card-subtle text-ink-tertiary">
                      <Package size={22} strokeWidth={1.8} aria-hidden />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">{p.name}</span>
                    {p.note && <span className="block truncate text-[12.5px] text-ink-secondary">{p.note}</span>}
                    <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                      {p.price ? (
                        <span className="text-[15px] font-semibold tabular-nums text-ink">
                          {formatINR(p.price)}
                          <span className="text-[12px] font-normal text-ink-secondary"> per {perUnitLabel(p.unit)}</span>
                        </span>
                      ) : (
                        <span className="text-[13px] text-ink-secondary">Ask for price</span>
                      )}
                      <span className={p.inStock ? "text-[12px] font-medium text-good" : "text-[12px] font-medium text-danger"}>{p.inStock ? "In stock" : "Out of stock"}</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
