"use client";

import { ChevronDown, Warehouse } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useToast } from "@/components/ui/toast";
import { useViewAs } from "@/lib/roles";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { Choices, DatesSection, FilterSection, FilterSortButton } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import { EmergencyButton } from "@/components/ui/emergency-button";
import { JumpToRecentButton } from "@/components/ui/jump-to-recent";
import { RowActions } from "@/components/ui/row-actions";
import { RECENT_COUNT, RecentList } from "@/components/ui/recent-list";
import type { PurchaseWithCompany } from "@/lib/data";
import type { Product } from "@/lib/data/types";
import { cn } from "@/lib/cn";
import { defaultPresets, inDateFilter, salesPresets } from "@/lib/date-filter";
import { describeDamaged } from "@/lib/damaged-bags";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { describeQuantities, lineQty, sumQuantities } from "@/lib/quantities";
import { approvePurchaseAction, deletePurchaseAction } from "./actions";

type GodownSort = "none" | "asc" | "desc";
type SortChoice = "newest" | "oldest" | "amount" | "godown-asc" | "godown-desc";
const sortLabels: Record<SortChoice, string> = {
  newest: "Newest first",
  oldest: "Oldest first",
  amount: "Biggest amount",
  "godown-asc": "Godown A to Z",
  "godown-desc": "Godown Z to A",
};

/** Godown purchases, one card per godown (as godown sales shows them): tap to open, each showing the tonnes brought in. */
export function PurchasesList({
  purchases,
  products,
  firms,
  godownNames,
  recent = false,
}: {
  purchases: PurchaseWithCompany[];
  products: Product[];
  firms: { id: string; name: string; primary?: boolean }[];
  godownNames: Record<string, string>;
  /** The main page: only the latest purchases, with See all. Otherwise every purchase, with filters (This month first). */
  recent?: boolean;
}) {
  // The main page opens on Today; See all on This month.
  const presets = recent ? salesPresets : defaultPresets;
  const dateControl = useDateFilterControl(presets);
  const dates = dateControl.filter;
  const [query, setQuery] = useState("");
  const [godown, setGodown] = useState("all");
  const [damagedOnly, setDamagedOnly] = useState(false);
  const [dateOrder, setDateOrder] = useState<"newest" | "oldest" | "amount">("oldest");
  const [godownSort, setGodownSort] = useState<GodownSort>("none");
  const [opened, setOpened] = useState<string[]>([]);
  // Emergency: only the purchases waiting for approval, from any date.
  const [waitingOnly, setWaitingOnly] = useState(false);

  const firmName = (id?: string) => (firms.find((f) => f.id === id) ?? firms.find((f) => f.primary))?.name ?? "–";
  const godownOf = (p: PurchaseWithCompany) => (p.godownId ? (godownNames[p.godownId] ?? "Godown not set") : "Godown not set");
  const q = query.trim().toLowerCase();
  const [role] = useViewAs();
  const isPending = (p: PurchaseWithCompany) => p.status === "pending_approval";
  const inPeriod = purchases.filter((p) => inDateFilter(p.receivedDate, dates));
  // Only approved purchases count in the figures; the waiting ones are counted on their own.
  const approved = inPeriod.filter((p) => !isPending(p));
  const waiting = purchases.filter(isPending).length;
  const periodQty = sumQuantities(approved.flatMap((p) => p.lines), products);
  // Waiting: a tag, an admin's Approve, and Edit / Delete for the owner and office (as on every row).
  const rowActions = (p: PurchaseWithCompany) => (
    <span className="inline-flex items-center justify-end gap-2">
      {isPending(p) && <Chip tone="warning">Waiting approval</Chip>}
      {isPending(p) && role === "owner" && <ApprovePurchaseButton id={p.id} what={`Purchase #${p.purchaseNo}`} />}
      {(role === "owner" || role === "office") && (
        <RowActions
          what={`Purchase #${p.purchaseNo}`}
          // The office fixes a purchase only while it waits; an approved one only an admin changes.
          editHref={role === "owner" || isPending(p) ? `/purchases/${p.id}/edit` : undefined}
          onDelete={role === "owner" || isPending(p) ? deletePurchaseAction.bind(null, p.id) : undefined}
        />
      )}
    </span>
  );
  const filtered = inPeriod.filter(
    (p) =>
      (!waitingOnly || p.status === "pending_approval") &&
      (!damagedOnly || Boolean(p.damaged?.length)) &&
      (godown === "all" || godownOf(p) === godown) &&
      (!q || `${p.companyName} ${p.purchaseNo} ${p.invoiceNo ?? ""} ${p.lorryNo ?? ""} ${godownOf(p)}`.toLowerCase().includes(q)),
  );
  const byDate = (a: PurchaseWithCompany, b: PurchaseWithCompany) =>
    dateOrder === "amount" ? b.total - a.total : (dateOrder === "newest" ? -1 : 1) * (a.receivedDate.localeCompare(b.receivedDate) || a.id.localeCompare(b.id));
  const rows = [...filtered].sort((a, b) => (godownSort === "none" ? 0 : (godownSort === "asc" ? 1 : -1) * godownOf(a).localeCompare(godownOf(b))) || byDate(a, b));
  const godownOptions = [...new Set(purchases.map(godownOf))].sort((a, b) => a.localeCompare(b));
  const sortChoice: SortChoice = godownSort === "none" ? dateOrder : godownSort === "asc" ? "godown-asc" : "godown-desc";
  function setSortChoice(choice: SortChoice) {
    if (choice === "godown-asc" || choice === "godown-desc") setGodownSort(choice === "godown-asc" ? "asc" : "desc");
    else {
      setGodownSort("none");
      setDateOrder(choice);
    }
  }
  const activeFilters = [dates.kind !== presets[0], godown !== "all", damagedOnly, sortChoice !== "oldest"].filter(Boolean).length;
  const emergency = waitingOnly && dates.kind === "all";
  function toggleEmergency() {
    if (emergency) {
      setWaitingOnly(false);
      dateControl.go({ preset: presets[0] });
    } else {
      setWaitingOnly(true);
      setGodown("all");
      setQuery("");
      dateControl.go({ preset: "all" });
    }
  }
  function clearAll() {
    setWaitingOnly(false);
    setGodown("all");
    setDamagedOnly(false);
    setGodownSort("none");
    setDateOrder("oldest");
    if (dates.kind !== presets[0]) dateControl.go({ preset: presets[0] });
  }

  // One card per godown, A to Z (Z to A when sorted so), bills without a godown last; collapsed until tapped open.
  const groups = [...new Set(rows.map(godownOf))]
    .sort((a, b) => Number(a === "Godown not set") - Number(b === "Godown not set") || (godownSort === "desc" ? -1 : 1) * a.localeCompare(b))
    .map((name) => ({ name, rows: rows.filter((p) => godownOf(p) === name) }));
  // Each godown's tonnes brought in on one day: the day picked in the dates filter, or today.
  const inDay = dates.from && dates.from === dates.to ? dates.from : dateControl.today;
  const tonnesIn = (name: string) => {
    const qty = sumQuantities(purchases.filter((p) => godownOf(p) === name && p.receivedDate.slice(0, 10) === inDay).flatMap((p) => p.lines), products);
    return Math.round((qty.cementMT + qty.steelMT) * 100) / 100;
  };
  // What each godown received in the bills shown: each item once, its quantities added up, biggest first.
  const materialsIn = (list: PurchaseWithCompany[]) => {
    const totals = new Map<string, number>();
    for (const l of list.flatMap((p) => p.lines)) totals.set(l.productId, (totals.get(l.productId) ?? 0) + l.qty);
    return [...totals.entries()]
      .map(([id, qty]) => {
        const product = products.find((x) => x.id === id);
        return { id, name: product?.name ?? "Item", qty: lineQty(qty, product), tonnes: product ? sumQuantities([{ productId: id, qty }], products) : undefined };
      })
      .sort((a, b) => (b.tonnes ? b.tonnes.cementMT + b.tonnes.steelMT : 0) - (a.tonnes ? a.tonnes.cementMT + a.tonnes.steelMT : 0) || a.name.localeCompare(b.name));
  };
  // One godown open at a time: opening one closes the one that was open.
  const toggle = (name: string) => setOpened((all) => (all.includes(name) ? [] : [name]));

  // One table of purchases: each godown's when opened, and the Recent table under the list (`flat`, naming the godown).
  const table = (list: PurchaseWithCompany[], flat = false) => (
    <DataTable
      rows={list}
      rowKey={(p) => p.id}
      rowHref={(p) => `/purchases/${p.id}`}
      fixedLayout
      empty="No purchases for these dates."
      mobile={(p) => ({
        title: p.companyName,
        subtitle: `Receipt #${p.purchaseNo} · ${formatShortDate(p.invoiceDate)} · ${flat ? `${godownOf(p)} · ` : ""}${describeQuantities(p.lines, products)}`,
        value: formatINR(p.total),
        meta: rowActions(p),
      })}
      columns={[
        {
          key: "no",
          header: "Receipt / date",
          className: "w-[140px]",
          cell: (p) => (
            <div className="py-0.5">
              <span className="font-medium text-ink">#{p.purchaseNo}</span>
              <span className="mt-0.5 block whitespace-nowrap text-ink-secondary">{formatDate(p.invoiceDate)}</span>
            </div>
          ),
        },
        {
          // In a godown's card the godown is the heading, so the company stands alone; the flat list names it.
          key: "company",
          header: "Company",
          cell: (p) => (
            <div className="py-0.5">
              <span className="block text-ink">{p.companyName}</span>
              <span className="block text-[13px] text-ink-secondary">{[flat && godownOf(p), p.lorryNo, p.invoiceNo && `inv ${p.invoiceNo}`, firms.length > 1 && `for ${firmName(p.firmId)}`].filter(Boolean).join(" · ")}</span>
            </div>
          ),
        },
        {
          key: "qty",
          header: "Cement / item",
          cell: (p) => (
            <ul className="space-y-0.5">
              {p.lines.map((l, i) => (
                <li key={`${l.productId}-${i}`} className="flex items-baseline gap-2 whitespace-nowrap">
                  <span className="font-medium text-ink">{products.find((x) => x.id === l.productId)?.name ?? "Item"}</span>
                  <span className="tabular-nums text-ink-secondary">{lineQty(l.qty, products.find((x) => x.id === l.productId))}</span>
                </li>
              ))}
              {describeDamaged(p.damaged) && <li className="text-[13px] text-warning">Damaged: {describeDamaged(p.damaged)}</li>}
            </ul>
          ),
        },
        { key: "total", header: "Amount", align: "right", className: "w-[150px]", cell: (p) => formatINR(p.total) },
        {
          key: "actions",
          header: "",
          srHeader: "Approve, edit or delete",
          className: "w-[150px] whitespace-nowrap text-right",
          cell: rowActions,
        },
      ]}
    />
  );

  // Main page, under the list: the latest purchases, newest first, from any date; every purchase, with filters, is on See all.
  const latest = recent ? [...purchases].sort((a, b) => b.receivedDate.localeCompare(a.receivedDate) || b.purchaseNo - a.purchaseNo || b.id.localeCompare(a.id)).slice(0, RECENT_COUNT) : [];


  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Purchased" value={formatINR(approved.reduce((s, p) => s + p.total, 0))} hint={`${approved.length} ${approved.length === 1 ? "lorry" : "lorries"}`} />
        <StatCard label="Cement" value={`${formatNumber(periodQty.bags)} bags`} hint={`${formatNumber(periodQty.cementMT)} MT`} />
        <StatCard label="Steel" value={`${formatNumber(periodQty.steelMT)} MT`} hint={`${formatNumber(periodQty.kg)} kg`} />
        <StatCard label="Waiting approval" value={waiting} tone={waiting > 0 ? "warning" : undefined} hint={waiting === 1 ? "purchase, any date" : "purchases, any date"} />
      </StatRow>
      <DataTools
        title="Purchases"
        presets={presets}
        compact
        filters={
          <>
          <FilterSortButton active={activeFilters} onClear={clearAll} result={`Show ${rows.length} ${rows.length === 1 ? "purchase" : "purchases"}`}>
            <DatesSection presets={presets} />
            <FilterSection title="Sort by" summary={sortLabels[sortChoice]} changed={sortChoice !== "oldest"}>
              <Choices<SortChoice>
                label="Sort by"
                value={sortChoice}
                onChange={setSortChoice}
                options={[
                  { value: "oldest", label: "Oldest first" },
                  { value: "newest", label: "Newest first" },
                  { value: "amount", label: "Biggest amount" },
                  { value: "godown-asc", label: "Godown A to Z" },
                  { value: "godown-desc", label: "Godown Z to A" },
                ]}
              />
            </FilterSection>
            <FilterSection title="Damaged bags" summary={damagedOnly ? "With damaged bags" : "Any"} changed={damagedOnly}>
              <Choices<"any" | "yes">
                label="Damaged bags"
                value={damagedOnly ? "yes" : "any"}
                onChange={(v) => setDamagedOnly(v === "yes")}
                options={[{ value: "any", label: "Any" }, { value: "yes", label: "With damaged bags" }]}
              />
            </FilterSection>
            {godownOptions.length > 1 && (
              <FilterSection title="Godown" summary={godown === "all" ? "All godowns" : godown} changed={godown !== "all"}>
                <Choices label="Godown" value={godown} onChange={setGodown} options={[{ value: "all", label: "All godowns" }, ...godownOptions.map((name) => ({ value: name, label: name }))]} />
              </FilterSection>
            )}
          </FilterSortButton>
          <EmergencyButton count={waiting} active={emergency} onClick={toggleEmergency} what={waiting === 1 ? "purchase" : "purchases"} />
          {recent && <JumpToRecentButton anchor="recent-purchases" what="godown purchases" />}
          </>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search company, receipt or lorry no." className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>
      {activeFilters > 0 && (
        <p className="-mt-1 text-[13px] text-ink-secondary">
          Showing {[dates.kind !== presets[0] && dates.label, godown !== "all" && godown, damagedOnly && "With damaged bags", sortChoice !== "oldest" && sortLabels[sortChoice]].filter(Boolean).join(" · ")}
          <button type="button" onClick={clearAll} className="ml-2 cursor-pointer font-medium text-link hover:underline">
            Clear
          </button>
        </p>
      )}

      {groups.length === 0 && <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No purchases for these dates.</div>}
      {groups.map((g) => {
        const open = opened.includes(g.name);
        return (
          <section key={g.name} aria-label={g.name} className="space-y-2">
            <button
              type="button"
              onClick={() => toggle(g.name)}
              aria-expanded={open}
              className="surface flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-card-subtle md:px-6"
            >
              <ChevronDown size={18} strokeWidth={2} className={cn("shrink-0 text-ink-secondary transition-transform", !open && "-rotate-90")} aria-hidden />
              <Warehouse size={18} strokeWidth={1.9} className="shrink-0 text-accent" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold text-ink">{g.name}</span>
                <span className="block text-[13px] text-ink-secondary">
                  {g.rows.length} {g.rows.length === 1 ? "bill" : "bills"} · {formatINR(g.rows.reduce((sum, p) => sum + p.total, 0))}
                </span>
                <span className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Material purchased">
                  {materialsIn(g.rows).map((m) => (
                    <span key={m.id} className="inline-flex items-baseline gap-1.5 rounded-full border border-hairline bg-card px-2.5 py-0.5 text-[12.5px] whitespace-nowrap">
                      <span className="font-medium text-ink">{m.name}</span>
                      <span className="tabular-nums text-ink-secondary">{m.qty}</span>
                    </span>
                  ))}
                </span>
              </span>
              <span className="shrink-0 text-right text-[12px] leading-tight text-ink-secondary">
                <span className="block text-[15px] font-semibold tabular-nums text-ink">{formatNumber(tonnesIn(g.name))} MT</span>
                in {inDay === dateControl.today ? "today" : formatShortDate(inDay)}
              </span>
            </button>
            {open && table(g.rows)}
          </section>
        );
      })}
      {recent && (
        <RecentList
          id="recent-purchases"
          title="Recent godown purchases"
          shown={latest.length}
          total={purchases.length}
          seeAllHref="/purchases/all"
          seeAllLabel="See all godown purchases"
        >
          {latest.length ? table(latest, true) : <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No purchases yet.</div>}
        </RecentList>
      )}
    </div>
  );
}

/** An admin's Approve on a waiting purchase: its stock comes in and it counts in the company's account. */
function ApprovePurchaseButton({ id, what }: { id: string; what: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(async () => {
          const result = await approvePurchaseAction(id);
          if (!result.ok) {
            toast(result.error, "error");
            return;
          }
          toast(`${what} approved; its stock is in`);
          router.refresh();
        });
      }}
    >
      {pending ? "Approving…" : "Approve"}
    </Button>
  );
}
