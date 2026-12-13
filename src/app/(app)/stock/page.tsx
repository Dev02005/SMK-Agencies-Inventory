import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { ProductArt } from "@/components/stock/product-art";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { ExportTable } from "@/components/ui/export-table";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { damageLabel, damageLine, withDamage, type DamageKind, type DamageLine } from "@/lib/damaged-bags";
import { getDamagedStock, getMyGodowns, getProducts, getProfiles, getStockBalances, getStockMovements } from "@/lib/data";
import { inDateFilter, type DatePreset } from "@/lib/date-filter";
import { formatDate, formatNumber, formatShortDate } from "@/lib/format";
import { pageDateFilter } from "@/lib/page-dates";
import { lineQty } from "@/lib/quantities";
import { toMT } from "@/lib/sales";
import { isLowStock } from "@/lib/limits";

export const metadata: Metadata = { title: "Godown stock" };

/** Proposed low-stock levels until the owner sets them per product in Settings. */

// Movements start on the last 7 days; there is one for every bill, purchase and transfer.
const movementDates: DatePreset[] = ["7d", "today", "yesterday", "month"];

export default function StockPage({ searchParams }: PageProps<"/stock">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Godown stock"
        subtitle="What is in each godown right now"
        actions={
          <>
            <ButtonLink href="/purchases/new">New purchase</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <StockData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function StockData({ searchParams }: { searchParams: PageProps<"/stock">["searchParams"] }) {
  const [balances, damagedStock, godowns, products, all, dates, profiles] = await Promise.all([
    getStockBalances(),
    getDamagedStock(),
    getMyGodowns(),
    getProducts(),
    getStockMovements(),
    pageDateFilter(searchParams, movementDates),
    getProfiles(),
  ]);
  const inCharge = (ids: string[] = []) => ids.map((id) => profiles.find((p) => p.id === id)?.fullName).filter(Boolean).join(", ");
  const product = (id: string) => products.find((p) => p.id === id);
  const movements = all.filter((m) => inDateFilter(m.date, dates));
  // "Maha PPC (Torn)" and "Maha PPC (Clotted)": each kind of damaged bag kept apart from the good stock.
  const itemName = (m: { productId: string; damaged?: boolean; damage?: DamageKind; line?: DamageLine }) =>
    withDamage(product(m.productId)?.name ?? "Unknown product", m.line ?? damageLine(m));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {godowns.map((g) => {
          const rows = balances.filter((b) => b.godownId === g.id).sort((a, b) => a.productId.localeCompare(b.productId));
          const damagedRows = damagedStock.filter((b) => b.godownId === g.id).sort((a, b) => a.productId.localeCompare(b.productId) || a.line.localeCompare(b.line));
          const cementMT = rows.reduce((s, r) => s + (product(r.productId)?.unit === "bag" ? toMT(r.qty, "bag") : 0), 0);
          const steelMT = rows.reduce((s, r) => s + (product(r.productId)?.unit === "kg" ? toMT(r.qty, "kg") : 0), 0);
          return (
            <SectionCard key={g.id} title={g.name} action={<span className="text-[13px] text-ink-secondary">{formatNumber(cementMT)} MT cement · {formatNumber(steelMT)} MT steel</span>}>
              <p className="-mt-2 mb-1 text-[13px] text-ink-secondary">In-charge: {inCharge(g.inCharge) || "not assigned"}</p>
              {rows.length === 0 && damagedRows.length === 0 && <p className="py-2.5 text-[14px] text-ink-tertiary">No stock here yet.</p>}
              {/* One tile per product, each with its own turning 3D model: a bag for cement, rods for steel, a box for the rest. */}
              <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-2 xl:grid-cols-3">
                {rows.map((r) => {
                  const p = product(r.productId);
                  const low = p && isLowStock(r.qty, p.unit);
                  const mt = p ? toMT(r.qty, p.unit) : 0;
                  return (
                    <li
                      key={r.productId}
                      className={cn(
                        "group relative flex flex-col items-center rounded-2xl px-2 pb-3 pt-1 text-center",
                        low ? "bg-warning-soft/45 ring-1 ring-warning/25" : "bg-card-subtle",
                      )}
                    >
                      {low && <Chip tone="warning" className="absolute right-2 top-2 z-10">Low</Chip>}
                      {p && <ProductArt product={p} size={104} />}
                      <span className="mt-0.5 line-clamp-2 text-[14px] font-medium leading-[18px] text-ink">{p?.name ?? "Unknown product"}</span>
                      <span className={cn("mt-1 text-[17px] font-semibold tabular-nums tracking-[-0.2px]", low ? "text-warning" : "text-ink")}>{lineQty(r.qty, p)}</span>
                      {mt > 0 && <span className="text-[12px] text-ink-secondary">{formatNumber(mt, 2)} MT</span>}
                    </li>
                  );
                })}
                {/* Torn and clotted bags from purchases: a tile for each kind, not billed as good stock. */}
                {damagedRows.map((r) => {
                  const p = product(r.productId);
                  return (
                    <li key={`${r.productId}-${r.line}`} className="relative flex flex-col items-center rounded-2xl bg-danger-soft/40 px-2 pt-1 pb-3 text-center ring-1 ring-danger/20">
                      <Chip tone="danger" className="absolute top-2 right-2 z-10">{damageLabel(r.line)}</Chip>
                      {p && <ProductArt product={p} size={104} />}
                      <span className="mt-0.5 line-clamp-2 text-[14px] leading-[18px] font-medium text-ink">{itemName(r)}</span>
                      <span className="mt-1 text-[17px] font-semibold tracking-[-0.2px] text-danger tabular-nums">{lineQty(r.qty, p)}</span>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          );
        })}
      </div>

      <ExportTable
        title="Stock now"
        columns={["Godown", "Product", "Quantity", "MT"]}
        rows={godowns.flatMap((g) =>
          [...balances, ...damagedStock]
            .filter((b) => b.godownId === g.id)
            .sort((a, b) => a.productId.localeCompare(b.productId) || a.line.localeCompare(b.line))
            .map((b) => {
              const p = product(b.productId);
              return [g.name, itemName(b), lineQty(b.qty, p), p && toMT(b.qty, p.unit) > 0 ? formatNumber(toMT(b.qty, p.unit), 2) : "—"];
            }),
        )}
      />

      <h2 className="pt-2 text-[22px] font-semibold tracking-[-0.3px] text-ink">Movements</h2>
      <DataTools title="Godown stock" presets={movementDates} />
      <DataTable
        rows={movements}
        empty="No stock moved in these dates."
        rowKey={(m) => m.id}
        mobile={(m) => ({
          title: itemName(m),
          subtitle: `${formatShortDate(m.date)} · ${godowns.find((g) => g.id === m.godownId)?.name} · ${m.ref}`,
          value: <span className={m.qty > 0 ? "text-good" : undefined}>{m.qty > 0 ? "+" : "−"} {lineQty(Math.abs(m.qty), product(m.productId))}</span>,
        })}
        columns={[
          { key: "date", header: "Date", cell: (m) => formatDate(m.date), className: "whitespace-nowrap" },
          { key: "product", header: "Product", cell: (m) => itemName(m) },
          { key: "godown", header: "Godown", cell: (m) => godowns.find((g) => g.id === m.godownId)?.name, className: "text-ink-secondary" },
          { key: "ref", header: "Against", cell: (m) => m.ref, className: "text-ink-secondary" },
          {
            key: "qty",
            header: "In / out",
            align: "right",
            cell: (m) => <span className={m.qty > 0 ? "text-good" : undefined}>{m.qty > 0 ? "+" : "−"} {lineQty(Math.abs(m.qty), product(m.productId))}</span>,
          },
        ]}
      />
    </div>
  );
}
