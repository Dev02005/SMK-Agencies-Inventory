import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTools } from "@/components/ui/data-tools";
import { ExportTable } from "@/components/ui/export-table";
import { PageHeader } from "@/components/ui/page-header";
import { GodownGroup } from "@/components/ui/godown-group";
import { getProducts, getVehicleLoads, type VehicleLoadView } from "@/lib/data";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatNumber } from "@/lib/format";
import { variantOf } from "@/lib/product-options";
import { lineQty } from "@/lib/quantities";
import { toMT } from "@/lib/sales";
import { pageDateFilter } from "@/lib/page-dates";
import { itemsText, stateOf, SuspenseTable, type State } from "./suspense-table";

export const metadata: Metadata = { title: "Suspense loads" };

export default function SuspenseLoadsPage({ searchParams }: PageProps<"/sales/suspense">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Suspense loads"
        subtitle="Goods put on a vehicle before the buyer is known. Bill each load to whoever takes it."
        actions={<ButtonLink href="/sales/suspense/new">New suspense load</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <Loads searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Loads({ searchParams }: { searchParams: PageProps<"/sales/suspense">["searchParams"] }) {
  const [all, dates, params, products] = await Promise.all([getVehicleLoads({ samples: true }), pageDateFilter(searchParams), searchParams, getProducts()]);

  if (all.length === 0) {
    return (
      <div className="surface px-5 py-14 text-center">
        <p className="text-[15px] text-ink-secondary">No suspense loads yet.</p>
        <p className="mt-1 text-[13px] text-ink-tertiary">Load goods on one of our vehicles or a rented one, and bill them when you know who takes them.</p>
        <ButtonLink href="/sales/suspense/new" className="mt-4">
          New suspense load
        </ButtonLink>
      </div>
    );
  }

  const dated = all.filter((l) => inDateFilter(l.date, dates));
  const count = (s: State) => dated.filter((l) => stateOf(l) === s).length;
  const status = params.status === "waiting" || params.status === "billed" || params.status === "cancelled" ? params.status : "all";
  const order = (l: VehicleLoadView) => (stateOf(l) === "waiting" ? 0 : 1);
  const loads = dated
    .filter((l) => status === "all" || stateOf(l) === status)
    // Loads still without a buyer first, then by date (oldest first unless "Newest first").
    .sort((a, b) => order(a) - order(b) || (params.sort === "newest" ? -1 : 1) * (a.date.localeCompare(b.date) || a.loadNo - b.loadNo));
  const waiting = count("waiting");

  return (
    <div className="space-y-4">
      {/* One Filter & sort button: dates, order and status. */}
      <DataTools
        title="Suspense loads"
        result={`Show ${loads.length} ${loads.length === 1 ? "load" : "loads"}`}
        urlFilters={[
          { param: "sort", title: "Sort by", options: [{ value: "oldest", label: "Oldest first" }, { value: "newest", label: "Newest first" }] },
          {
            param: "status",
            title: "Status",
            options: [
              { value: "all", label: "All loads" },
              { value: "waiting", label: `No buyer yet (${waiting})` },
              { value: "billed", label: `Billed (${count("billed")})` },
              { value: "cancelled", label: `Cancelled (${count("cancelled")})` },
            ],
          },
        ]}
      />
      {waiting > 0 && (
        <p className="text-[13px] text-warning">
          {waiting} load{waiting === 1 ? "" : "s"} still without a buyer
        </p>
      )}
      <ExportTable
        title="Suspense loads"
        columns={["Load no.", "Loaded on", "Vehicle", "Our or rented", "Driver", "From godown", "Items", "Status", "Billed to", "Note"]}
        rows={loads.map((l) => [
          `#${l.loadNo}`,
          formatDate(l.date),
          l.vehicleNo,
          l.rented ? "Rented" : "Our vehicle",
          l.driver?.name ?? "",
          l.godownName,
          itemsText(l),
          { waiting: "No buyer yet", billed: "Billed", cancelled: "Cancelled" }[stateOf(l)] + (l.sample ? " (sample)" : ""),
          l.assigned ? (l.partyName ?? "") : "",
          l.note ?? "",
        ])}
      />
      {loads.length === 0 && <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No suspense loads for these filters.</div>}
      {/* One table per godown, A to Z, as on Godown sales; a godown with loads still without a buyer starts open. */}
      {[...new Set(loads.map((l) => l.godownName))]
        .sort((a, b) => a.localeCompare(b))
        .map((name) => {
          const rows = loads.filter((l) => l.godownName === name);
          const out = rows.filter((l) => stateOf(l) !== "cancelled");
          const qty = new Map<string, number>();
          for (const i of out.flatMap((l) => l.items)) qty.set(i.productId, (qty.get(i.productId) ?? 0) + i.qty);
          const product = (id: string) => products.find((p) => p.id === id);
          const mt = [...qty].reduce((sum, [id, n]) => sum + toMT(n, product(id)?.unit ?? "bag"), 0);
          const top = [...qty]
            .sort(([a, x], [b, y]) => toMT(y, product(b)?.unit ?? "bag") - toMT(x, product(a)?.unit ?? "bag") || y - x)
            .slice(0, 3)
            .map(([id, n]) => {
              const p = product(id);
              return { label: p ? variantOf(p) : (out.flatMap((l) => l.items).find((i) => i.productId === id)?.name ?? "Item"), qty: lineQty(n, p) };
            });
          const waitingHere = rows.filter((l) => stateOf(l) === "waiting").length;
          return (
            <GodownGroup
              key={name}
              name={name}
              top={top}
              line={`${rows.length} ${rows.length === 1 ? "load" : "loads"}`}
              warning={waitingHere > 0 ? `${waitingHere} without a buyer` : undefined}
              value={`${formatNumber(Math.round(mt * 100) / 100)} MT`}
              valueLabel="loaded"
              defaultOpen={waitingHere > 0}
            >
              <SuspenseTable loads={rows} />
            </GodownGroup>
          );
        })}
    </div>
  );
}
