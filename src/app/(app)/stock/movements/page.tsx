import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { DataTools } from "@/components/ui/data-tools";
import { PageHeader } from "@/components/ui/page-header";
import { getMyGodowns, getProducts, getStockMovements } from "@/lib/data";
import { defaultPresets, inDateFilter } from "@/lib/date-filter";
import { pageDateFilter } from "@/lib/page-dates";
import { MovementsTable, newestFirst } from "../movements-table";

export const metadata: Metadata = { title: "Stock movements" };

/** Stock › Movements: every stock movement (bills, purchases, transfers, loads), with dates, godown, item, way and order. */
export default function StockMovementsPage({ searchParams }: PageProps<"/stock/movements">) {
  return (
    <div className="animate-fade-up">
      <PageHeader back={<BackLink href="/stock">Godown stock</BackLink>} title="Stock movements" subtitle="Every bag and kilo in and out of the godowns, and what it was against" />
      <Suspense fallback={<ListSkeleton rows={10} />}>
        <Movements searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Movements({ searchParams }: { searchParams: PageProps<"/stock/movements">["searchParams"] }) {
  const [all, godowns, products, dates, params] = await Promise.all([getStockMovements(), getMyGodowns(), getProducts(), pageDateFilter(searchParams), searchParams]);
  const pick = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "all");
  const godown = pick("godown");
  const item = pick("item");
  const way = pick("way");
  const order = pick("sort") === "oldest" ? "oldest" : "newest";
  const movements = all
    .filter((m) => inDateFilter(m.date, dates))
    .filter((m) => (godown === "all" || m.godownId === godown) && (item === "all" || m.productId === item) && (way === "all" || (way === "in" ? m.qty > 0 : m.qty < 0)))
    .sort((a, b) => (order === "newest" ? 1 : -1) * newestFirst(a, b));
  // Only items that have moved, so the item choices stay short.
  const moved = new Set(all.map((m) => m.productId));

  return (
    <div className="space-y-4">
      <DataTools
        title="Stock movements"
        presets={defaultPresets}
        result={`Show ${movements.length} ${movements.length === 1 ? "movement" : "movements"}`}
        urlFilters={[
          { param: "sort", title: "Sort by", options: [{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }] },
          { param: "way", title: "In or out", options: [{ value: "all", label: "In and out" }, { value: "in", label: "Only in" }, { value: "out", label: "Only out" }] },
          { param: "godown", title: "Godown", options: [{ value: "all", label: "All godowns" }, ...godowns.map((g) => ({ value: g.id, label: g.name }))] },
          {
            param: "item",
            title: "Item",
            options: [{ value: "all", label: "All items" }, ...products.filter((p) => moved.has(p.id)).map((p) => ({ value: p.id, label: p.name }))],
          },
        ]}
      />
      <MovementsTable movements={movements} products={products} godowns={godowns} empty="No stock moved for these filters." />
    </div>
  );
}
