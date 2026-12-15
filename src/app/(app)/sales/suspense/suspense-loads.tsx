import { ButtonLink } from "@/components/ui/button";
import { DataTools } from "@/components/ui/data-tools";
import { UrlFilterSort } from "@/components/ui/filter-sort";
import { JumpToRecentButton } from "@/components/ui/jump-to-recent";
import { UrlSearch } from "@/components/ui/url-search";
import { ExportTable } from "@/components/ui/export-table";
import { GodownGroup } from "@/components/ui/godown-group";
import { getProducts, getVehicleLoads, type VehicleLoadView } from "@/lib/data";
import { defaultPresets, inDateFilter } from "@/lib/date-filter";
import { formatDate, formatNumber } from "@/lib/format";
import { variantOf } from "@/lib/product-options";
import { lineMT } from "@/lib/quantities";
import { toMT } from "@/lib/sales";
import { pageDateFilter } from "@/lib/page-dates";
import { itemsText, stateOf, SuspenseTable, type State } from "./suspense-table";

/**
 * The suspense loads, one table per godown: filtered by dates (this month first; no All dates, as on every list),
 * status and the search; the main page also has the See all button.
 */
export async function Loads({ searchParams, recent = false }: { searchParams: Promise<Record<string, string | string[] | undefined>>; recent?: boolean }) {
  // This month first on both, as before (no All dates, as on every list).
  const presets = defaultPresets;
  const [all, dates, params, products] = await Promise.all([getVehicleLoads({ samples: true }), pageDateFilter(searchParams, presets), searchParams, getProducts()]);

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
  // Search: load no., vehicle, driver, godown, buyer, items and note.
  const q = (typeof params.q === "string" ? params.q : "").trim().toLowerCase();
  const matches = (l: VehicleLoadView) =>
    !q || [`#${l.loadNo}`, String(l.loadNo), l.vehicleNo, l.driver?.name, l.godownName, l.partyName, itemsText(l), l.note].filter(Boolean).join(" ").toLowerCase().includes(q);
  const loads = dated
    .filter((l) => (status === "all" || stateOf(l) === status) && matches(l))
    // Loads still without a buyer first, then by date (oldest first unless "Newest first").
    .sort((a, b) => order(a) - order(b) || (params.sort === "newest" ? -1 : 1) * (a.date.localeCompare(b.date) || a.loadNo - b.loadNo));
  const waiting = count("waiting");

  return (
    <div className="space-y-4">
      {/* One Filter & sort button: dates, order and status. */}
      <DataTools
        title="Suspense loads"
        presets={presets}
        filters={
          <>
            <UrlFilterSort
              presets={presets}
              result={`Show ${loads.length} ${loads.length === 1 ? "load" : "loads"}`}
              filters={[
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
            {recent && <JumpToRecentButton href="/sales/suspense/all" what="suspense loads" />}
          </>
        }
      >
        <UrlSearch placeholder="Search load, vehicle, driver, buyer or item" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>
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
      {loads.length === 0 && <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">{q ? "No suspense loads match this search." : "No suspense loads for these filters."}</div>}
      {/* See all: one plain table, newest or oldest first, as on All godown sales. */}
      {!recent && loads.length > 0 && <SuspenseTable loads={loads} showGodown />}
      {/* Main page: one table per godown, A to Z, as on Godown sales; a godown with loads still without a buyer starts open. */}
      {recent &&
        [...new Set(loads.map((l) => l.godownName))]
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
              return { label: p ? variantOf(p) : (out.flatMap((l) => l.items).find((i) => i.productId === id)?.name ?? "Item"), qty: lineMT(n, p) };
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
