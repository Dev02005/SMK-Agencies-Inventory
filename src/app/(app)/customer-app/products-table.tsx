"use client";

import { Package, Search } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { inputClass } from "@/components/ui/field";
import { RowActions } from "@/components/ui/row-actions";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { CatalogueProduct, ProductCategory } from "@/lib/data";
import type { ProductStock } from "@/lib/data/types";
import { formatINR, formatNumber } from "@/lib/format";
import { perUnitLabel } from "@/lib/product-options";
import { unitLabel } from "@/lib/sales";
import { deleteProductAction, setProductPriceAction, setProductShownAction, setProductStockAction } from "./actions";

const stockOptions: { value: ProductStock; label: string }[] = [
  { value: "in", label: "In stock" },
  { value: "out", label: "Out of stock" },
  { value: "auto", label: "Follow godown stock" },
];

/**
 * Every product as customers see it, one table per category in the owner's order: picture and name, the customer
 * price (typed right in the row), in or out of stock, shown or hidden, then Edit and Delete.
 */
export function ProductsTable({ products, categories }: { products: CatalogueProduct[]; categories: ProductCategory[] }) {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = (p: CatalogueProduct) => !q || `${p.name} ${p.brand} ${p.categoryLabel} ${p.note ?? ""}`.toLowerCase().includes(q);
  const groups = categories
    .filter((c) => category === "all" || c.name === category)
    .map((c) => ({ ...c, products: products.filter((p) => p.category.toLowerCase() === c.name.toLowerCase() && matches(p)) }))
    .filter((c) => c.products.length > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          <CategoryChip active={category === "all"} onClick={() => setCategory("all")}>
            All ({products.length})
          </CategoryChip>
          {categories
            .filter((c) => c.count > 0)
            .map((c) => (
              <CategoryChip key={c.name} active={category === c.name} onClick={() => setCategory(c.name)}>
                {c.label} ({c.count})
              </CategoryChip>
            ))}
        </div>
        <label className="relative block md:w-64">
          <span className="sr-only">Search products</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-tertiary" aria-hidden />
          <input className={cn(inputClass, "h-10 pl-9 text-[15px]")} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products" />
        </label>
      </div>

      {groups.length === 0 ? (
        <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">{products.length === 0 ? "No products yet. Add the first one." : "No products match."}</div>
      ) : (
        groups.map((g) => (
          <section key={g.name} className="surface overflow-hidden" aria-labelledby={`cat-${g.name}`}>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3 md:px-5">
              <h2 id={`cat-${g.name}`} className="flex items-center gap-2 text-[16px] font-semibold text-ink">
                {g.label}
                <span className="text-[13px] font-normal text-ink-secondary">
                  {g.products.length} {g.products.length === 1 ? "product" : "products"}
                </span>
              </h2>
              {!g.shown && <span className="rounded-full bg-hairline px-2.5 py-0.5 text-[12px] font-medium text-ink-secondary">Category hidden from customers</span>}
            </header>
            <ul className="divide-y divide-hairline">
              {g.products.map((p) => (
                <ProductRow key={p.id} product={p} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function CategoryChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-8 shrink-0 rounded-full px-3 text-[13px] font-medium transition-colors",
        active ? "bg-accent text-white" : "border border-hairline bg-card text-ink-secondary hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/** One product: on a phone the price, stock and switch wrap under the name; from tablet width up they sit in columns. */
function ProductRow({ product: p }: { product: CatalogueProduct }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [price, setPrice] = useState(p.price ? String(p.price) : "");
  const shown = !p.hidden && p.active;

  const save = (work: () => Promise<{ ok: boolean; problem?: string }>, message: string) =>
    start(async () => {
      const result = await work();
      if (!result.ok) {
        toast(result.problem ?? "Couldn't save the change", "error");
        return;
      }
      toast(message);
      router.refresh();
    });

  function savePrice() {
    const now = price.trim();
    if (now === (p.price ? String(p.price) : "")) return;
    save(() => setProductPriceAction(p.id, now), now ? `${p.name}: customers see ${formatINR(Number(now.replace(/[,₹\s]/g, "")) || 0)} per ${perUnitLabel(p.unit)}` : `${p.name}: price taken off ("Ask for price")`);
  }

  const stockHint =
    p.stock === "auto"
      ? p.stockQty === null
        ? "No godown stock recorded, shown in stock"
        : `${formatNumber(p.stockQty)} ${unitLabel[p.unit] ?? p.unit} in godowns`
      : p.stockQty !== null
        ? `${formatNumber(p.stockQty)} ${unitLabel[p.unit] ?? p.unit} in godowns`
        : null;

  return (
    <li className={cn("grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_150px_190px_120px_76px] md:items-center md:px-5", pending && "opacity-60")}>
      <div className="flex min-w-0 items-center gap-3">
        {p.image ? (
          <span className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-hairline bg-card">
            <Image src={p.image} alt="" fill unoptimized className="object-cover" />
          </span>
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-hairline bg-card-subtle text-ink-tertiary">
            <Package size={20} strokeWidth={1.8} aria-hidden />
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold text-ink">{p.name}</span>
          <span className="block truncate text-[13px] text-ink-secondary">
            {p.note ? `${p.note} · ` : ""}Sold by the {perUnitLabel(p.unit)}
            {!p.active && " · Not in use"}
          </span>
        </span>
      </div>

      <label className="flex items-center gap-2 md:block">
        <span className="w-24 shrink-0 text-[13px] text-ink-secondary md:sr-only">Price</span>
        <span className="relative block flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-ink-tertiary" aria-hidden>
            ₹
          </span>
          <input
            className={cn(inputClass, "h-10 pl-7 pr-14 text-right text-[15px] tabular-nums")}
            inputMode="decimal"
            value={price}
            placeholder="Ask"
            aria-label={`Customer price of ${p.name}, per ${perUnitLabel(p.unit)}`}
            onChange={(e) => setPrice(e.target.value)}
            onBlur={savePrice}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setPrice(p.price ? String(p.price) : "");
            }}
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-ink-tertiary" aria-hidden>
            /{perUnitLabel(p.unit)}
          </span>
        </span>
      </label>

      <div className="flex items-center gap-2 md:block">
        <span className="w-24 shrink-0 text-[13px] text-ink-secondary md:sr-only">Stock</span>
        <div className="min-w-0 flex-1">
          <Select
            label={`Stock of ${p.name}`}
            aria-label={`Stock of ${p.name}`}
            size="sm"
            value={p.stock ?? "in"}
            options={stockOptions}
            disabled={pending}
            onChange={(v) => save(() => setProductStockAction(p.id, v as ProductStock), `${p.name}: ${stockOptions.find((o) => o.value === v)?.label.toLowerCase()}`)}
          />
          <span className={cn("mt-0.5 block truncate text-[12px]", p.inStock ? "text-good" : "text-danger")}>
            {p.inStock ? "Customers see: in stock" : "Customers see: out of stock"}
            {stockHint && <span className="text-ink-tertiary"> · {stockHint}</span>}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 md:block">
        <span className="w-24 shrink-0 text-[13px] text-ink-secondary md:sr-only">Customers</span>
        <button
          type="button"
          role="switch"
          aria-checked={shown}
          aria-label={`Show ${p.name} to customers`}
          disabled={pending || !p.active}
          title={p.active ? undefined : "Not in use: turn it on from Edit first"}
          onClick={() => save(() => setProductShownAction(p.id, !shown), shown ? `${p.name} hidden from customers` : `${p.name} shown to customers`)}
          className="flex items-center gap-2 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", shown ? "bg-good" : "bg-divider")} aria-hidden>
            <span className={cn("absolute left-0 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform", shown ? "translate-x-[18px]" : "translate-x-0.5")} />
          </span>
          <span className={shown ? "text-good" : "text-ink-secondary"}>{shown ? "Shown" : "Hidden"}</span>
        </button>
      </div>

      <div className="flex justify-end md:block md:text-right">
        <RowActions what={p.name} editHref={`/customer-app/products/${p.id}/edit`} onDelete={() => deleteProductAction(p.id)} />
      </div>
    </li>
  );
}
