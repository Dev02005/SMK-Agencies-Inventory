"use client";

import { ArrowDown, ArrowUp, ChevronDown, Pencil, Siren, Warehouse } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { StatCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { Choices, DatesSection, FilterSection, FilterSortButton } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import { useToast } from "@/components/ui/toast";
import type { SaleWithParty } from "@/lib/data";
import type { Product, SaleStatus } from "@/lib/data/types";
import { cn } from "@/lib/cn";
import { inDateFilter, salesPresets } from "@/lib/date-filter";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { billName, saleStatus, transportLabels } from "@/lib/labels";
import { variantOf } from "@/lib/product-options";
import { lineQty, sumQuantities } from "@/lib/quantities";
import { toMT } from "@/lib/sales";
import { useViewAs } from "@/lib/roles";
import type { TransportMode } from "@/lib/sales";
import { SaleRowMenu } from "./sale-row-menu";
import { editGlow } from "@/components/ui/row-actions";
import { approveSaleAction } from "./actions";

/** A waiting sale's items, prepared on the server, so the owner can price it right in its row. */
export type PendingRequest = {
  lines: { productId: string; name: string; unit: string; unitLabel: string; qty: number; mt: number; initialRate?: number }[];
  requestedBy?: string;
  godownName?: string;
  transportMode: TransportMode;
};

/** An approved bill's WhatsApp link, with the bill message; toNumber is false when the party has no mobile saved. */
export type ShareBill = { href: string; toNumber: boolean };

type GodownSort = "none" | "asc" | "desc";
type SortChoice = "newest" | "oldest" | "godown-asc" | "godown-desc";
const sortLabels: Record<SortChoice, string> = { newest: "Newest first", oldest: "Oldest first", "godown-asc": "Godown A to Z", "godown-desc": "Godown Z to A" };

/** What the owner has typed into a waiting sale's row so far. */
type Draft = { billNo?: string; rates: Record<string, string> };

const num = (v: string | undefined) => (v !== undefined && Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);
const cellInput =
  "h-9 rounded-lg border border-hairline bg-card px-2.5 text-[14px] tabular-nums text-ink outline-none transition-colors placeholder:text-ink-tertiary focus:border-accent focus:ring-2 focus:ring-accent/20";

export function SalesList({
  sales,
  products,
  pending,
  nextBillNo,
  share,
  godownNames,
}: {
  sales: SaleWithParty[];
  products: Product[];
  pending: Record<string, PendingRequest>;
  nextBillNo: number;
  share: Record<string, ShareBill>;
  godownNames: Record<string, string>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [role] = useViewAs();
  const dateControl = useDateFilterControl(salesPresets);
  const dates = dateControl.filter;
  // Home's "Needs your approval" opens this list with ?status=pending_approval&godown=<name>.
  const params = useSearchParams();
  const [status, setStatus] = useState<SaleStatus | "all">(() => (params.get("status") === "pending_approval" ? "pending_approval" : "all"));
  const [query, setQuery] = useState("");
  const [godown, setGodown] = useState<string>(() => params.get("godown") || "all");
  const [godownSort, setGodownSort] = useState<GodownSort>("none");
  const [dateOrder, setDateOrder] = useState<"newest" | "oldest">("oldest");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [approving, setApproving] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const godownOf = (s: SaleWithParty) => (s.godownId ? (godownNames[s.godownId] ?? "Godown not set") : "Godown not set");
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? "Item";
  const inPeriod = sales.filter((s) => inDateFilter(s.billDate, dates));
  const filtered = inPeriod.filter(
    (s) =>
      (status === "all" || s.status === status) &&
      (godown === "all" || godownOf(s) === godown) &&
      (!q ||
        `${s.partyName} ${s.billNo ?? ""} ${s.destination ?? ""} ${s.paperMemo ?? ""} ${godownOf(s)} ${s.lines.map((l) => productName(l.productId)).join(" ")}`
          .toLowerCase()
          .includes(q)),
  );
  // By date (newest or oldest first); when sorted by godown too, each godown's bills keep that date order.
  const byDate = (a: SaleWithParty, b: SaleWithParty) =>
    (dateOrder === "newest" ? -1 : 1) * (a.billDate.localeCompare(b.billDate) || (a.billNo ?? Infinity) - (b.billNo ?? Infinity) || a.id.localeCompare(b.id));
  const rows = [...filtered].sort(
    (a, b) => (godownSort === "none" ? 0 : (godownSort === "asc" ? 1 : -1) * godownOf(a).localeCompare(godownOf(b))) || byDate(a, b),
  );
  // From every bill, not just the dates picked, so the chips are the same on the server and in the browser.
  const godownOptions = [...new Set(sales.map(godownOf))].sort((a, b) => a.localeCompare(b));
  // The panel's single "Sort by" choice, made of the date order and the godown order (the column headers set them too).
  const sortChoice: SortChoice = godownSort === "none" ? dateOrder : godownSort === "asc" ? "godown-asc" : "godown-desc";
  function setSortChoice(choice: SortChoice) {
    if (choice === "newest" || choice === "oldest") {
      setGodownSort("none");
      setDateOrder(choice);
    } else setGodownSort(choice === "godown-asc" ? "asc" : "desc");
  }
  const activeFilters = [dates.kind !== salesPresets[0], status !== "all", godown !== "all", sortChoice !== "oldest"].filter(Boolean).length;
  // Emergency: every bill still waiting for approval, whatever its date. Tapping it again goes back to today's bills.
  const waitingAll = sales.filter((s) => s.status === "pending_approval").length;
  const emergency = status === "pending_approval" && dates.kind === "all";
  function toggleEmergency() {
    if (emergency) {
      setStatus("all");
      dateControl.go({ preset: salesPresets[0] });
    } else {
      setStatus("pending_approval");
      setGodown("all");
      setQuery("");
      dateControl.go({ preset: "all" });
    }
  }
  function clearAll() {
    setStatus("all");
    setGodown("all");
    setGodownSort("none");
    setDateOrder("oldest");
    if (dates.kind !== salesPresets[0]) dateControl.go({ preset: salesPresets[0] });
  }
  // One table per godown, A to Z (Z to A when sorted so), bills without a godown last; collapsed until tapped open.
  const groups = [...new Set(rows.map(godownOf))]
    .sort((a, b) => Number(a === "Godown not set") - Number(b === "Godown not set") || (godownSort === "desc" ? -1 : 1) * a.localeCompare(b))
    .map((name) => ({ name, rows: rows.filter((s) => godownOf(s) === name) }));
  const [opened, setOpened] = useState<string[]>([]);
  // Each godown's tonnes out and its top three items, from the bills on screen (they follow dates, status, search
  // and sort); cancelled bills never left.
  const goneOut = (rows: SaleWithParty[]) => rows.filter((s) => s.status !== "cancelled");
  const tonnesOut = (rows: SaleWithParty[]) => {
    const q = sumQuantities(goneOut(rows).flatMap((s) => s.lines), products);
    return Math.round((q.cementMT + q.steelMT) * 100) / 100;
  };
  const topItems = (rows: SaleWithParty[]) => {
    const qty = new Map<string, number>();
    for (const l of goneOut(rows).flatMap((s) => s.lines)) qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.qty);
    const top = [...qty]
      .map(([id, n]) => ({ id, n, p: products.find((x) => x.id === id) }))
      .sort((a, b) => toMT(b.n, b.p?.unit ?? "bag") - toMT(a.n, a.p?.unit ?? "bag") || b.n - a.n)
      .slice(0, 3);
    // "PPC" alone, unless two brands' PPC are both in the top three.
    const short = top.map((t) => (t.p ? variantOf(t.p) : productName(t.id)));
    return top.map((t, i) => ({ id: t.id, label: short.filter((x) => x === short[i]).length > 1 ? productName(t.id) : short[i], qty: lineQty(t.n, t.p) }));
  };
  // One godown open at a time: opening one closes the one that was open.
  const toggle = (name: string) => setOpened((all) => (all.includes(name) ? [] : [name]));

  const saved = rows.filter((s) => s.status === "saved");
  const qty = sumQuantities(saved.flatMap((s) => s.lines), products);

  // The owner prices a waiting sale in its own row, like a spreadsheet: bill no., a rate per item, then Approve.
  // Same rule as the bill's own page: the owner changes any bill; the office a sale still waiting for approval.
  const canEdit = (s: SaleWithParty) => s.status !== "cancelled" && (role === "owner" || (role === "office" && s.status === "pending_approval"));
  const editable = (s: SaleWithParty) => role === "owner" && s.status === "pending_approval" && Boolean(pending[s.id]);
  // Waiting sales, oldest first, each offered the next free bill no. in turn.
  const waiting = sales.filter((s) => s.status === "pending_approval" && !s.billNo).sort((a, b) => a.billDate.localeCompare(b.billDate) || a.id.localeCompare(b.id));
  const suggestedBillNo = (s: SaleWithParty) => s.billNo ?? nextBillNo + Math.max(0, waiting.findIndex((w) => w.id === s.id));
  const billOf = (s: SaleWithParty) => drafts[s.id]?.billNo ?? String(suggestedBillNo(s));
  const rateOf = (s: SaleWithParty, productId: string) => {
    const typed = drafts[s.id]?.rates[productId];
    if (typed !== undefined) return typed;
    const initial = pending[s.id]?.lines.find((l) => l.productId === productId)?.initialRate;
    return initial ? String(initial) : "";
  };
  const setDraft = (id: string, change: (d: Draft) => Draft) => setDrafts((all) => ({ ...all, [id]: change(all[id] ?? { rates: {} }) }));
  // Items at the typed rates, plus any charges already on the sale (approving keeps them).
  const totalOf = (s: SaleWithParty) => (pending[s.id]?.lines ?? []).reduce((sum, l) => sum + l.qty * num(rateOf(s, l.productId)), 0) + (s.otherCharge || 0);
  const problemOf = (s: SaleWithParty) => {
    const bill = Number(billOf(s));
    if (!(Number.isInteger(bill) && bill > 0)) return "Enter the bill no.";
    if ((pending[s.id]?.lines ?? []).some((l) => num(rateOf(s, l.productId)) <= 0)) return "Enter every rate";
    return null;
  };

  async function approve(s: SaleWithParty) {
    const request = pending[s.id];
    if (!request || problemOf(s) || approving) return;
    setApproving(s.id);
    const bill = Number(billOf(s));
    const result = await approveSaleAction({ saleId: s.id, billNo: bill, rates: request.lines.map((l) => ({ productId: l.productId, rate: num(rateOf(s, l.productId)) })) });
    setApproving(null);
    if (!result.ok) {
      toast(result.error ?? "Couldn't approve the sale", "error");
      return;
    }
    setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== s.id)));
    toast(`Bill #${bill} approved`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard label="Sales" value={formatINR(saved.reduce((s, x) => s + x.total, 0))} hint={`${saved.length} ${saved.length === 1 ? "bill" : "bills"}`} />
        <StatCard label="Cement" value={`${formatNumber(qty.bags)} bags`} hint={`${formatNumber(qty.cementMT)} MT`} />
        <StatCard label="Steel" value={`${formatNumber(qty.steelMT)} MT`} hint={`${formatNumber(qty.kg)} kg`} />
        <StatCard
          label="Waiting approval"
          value={inPeriod.filter((s) => s.status === "pending_approval").length}
          tone="warning"
          hint={inPeriod.filter((s) => s.status === "pending_approval").length === 1 ? "bill" : "bills"}
        />
      </div>

      {/* One Filter & sort button opens dates, sort order, status and godown together; then search and Download / Share. */}
      <DataTools
        title="Godown sales"
        presets={salesPresets}
        compact
        filters={
          <>
          <FilterSortButton active={activeFilters} onClear={clearAll} result={`Show ${rows.length} ${rows.length === 1 ? "bill" : "bills"}`}>
            <DatesSection presets={salesPresets} />
            <FilterSection title="Sort by" summary={sortLabels[sortChoice]} changed={sortChoice !== "oldest"}>
              <Choices<SortChoice>
                label="Sort by"
                value={sortChoice}
                onChange={setSortChoice}
                options={[
                  { value: "newest", label: "Newest first" },
                  { value: "oldest", label: "Oldest first" },
                  { value: "godown-asc", label: "Godown A to Z" },
                  { value: "godown-desc", label: "Godown Z to A" },
                ]}
              />
            </FilterSection>
            <FilterSection title="Status" summary={status === "all" ? "Any status" : saleStatus[status].label} changed={status !== "all"}>
              <Choices<SaleStatus | "all">
                label="Status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "all", label: "Any status" },
                  { value: "pending_approval", label: `Waiting (${inPeriod.filter((s) => s.status === "pending_approval").length})` },
                  { value: "cancelled", label: "Cancelled" },
                ]}
              />
            </FilterSection>
            {godownOptions.length > 1 && (
              <FilterSection title="Godown" summary={godown === "all" ? "All godowns" : godown} changed={godown !== "all"}>
                <Choices label="Godown" value={godown} onChange={setGodown} options={[{ value: "all", label: "All godowns" }, ...godownOptions.map((name) => ({ value: name, label: name }))]} />
              </FilterSection>
            )}
          </FilterSortButton>
          {/* Glows red while any bill, from any date, waits for approval. */}
          <button
            type="button"
            onClick={toggleEmergency}
            aria-pressed={emergency}
            title={emergency ? "Back to today's bills" : "Every bill waiting for approval, from any date"}
            className={cn(
              "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[14px] font-semibold transition-colors",
              emergency
                ? "border-danger bg-danger text-white hover:opacity-90"
                : waitingAll > 0
                  ? "emergency-glow border-danger bg-danger text-white"
                  : "border-divider bg-card text-ink-secondary hover:border-ink-tertiary",
            )}
          >
            <Siren size={16} strokeWidth={2.1} aria-hidden />
            Emergency
            {waitingAll > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[12px] font-semibold tabular-nums text-danger">{waitingAll}</span>
            )}
          </button>
          </>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search party, bill, cement or godown" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>
      {activeFilters > 0 && (
        <p className="-mt-1 text-[13px] text-ink-secondary">
          Showing {[dates.kind !== salesPresets[0] && dates.label, status !== "all" && saleStatus[status].label, godown !== "all" && godown, sortChoice !== "oldest" && sortLabels[sortChoice]].filter(Boolean).join(" · ")}
          <button type="button" onClick={clearAll} className="ml-2 cursor-pointer font-medium text-link hover:underline">
            Clear
          </button>
        </p>
      )}

      {groups.length === 0 && <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No bills for these dates.</div>}
      {groups.map((g) => {
        const open = opened.includes(g.name);
        const waitingHere = g.rows.filter((s) => s.status === "pending_approval").length;
        const billed = g.rows.filter((s) => s.status === "saved");
        const top = topItems(g.rows);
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
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <span className="min-w-0 truncate text-[16px] font-semibold text-ink">{g.name}</span>
                  {top.length > 0 && (
                    <span className="text-[13px] font-medium tabular-nums text-ink-secondary">
                      {top.map((t, i) => (
                        <span key={t.id}>
                          {i > 0 && <span className="px-1.5 text-ink-tertiary">|</span>}
                          {t.label}: <span className="text-ink">{t.qty}</span>
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                <span className="block text-[13px] text-ink-secondary">
                  {g.rows.length} {g.rows.length === 1 ? "bill" : "bills"}
                  {billed.length > 0 && ` · ${formatINR(billed.reduce((sum, x) => sum + x.total, 0))}`}
                </span>
                {/* Phones: the waiting tag sits under the name so the godown's name keeps its width. */}
                {waitingHere > 0 && (
                  <span className="mt-1.5 block md:hidden">
                    <Chip tone="warning">{waitingHere} waiting approval</Chip>
                  </span>
                )}
              </span>
              {waitingHere > 0 && (
                <span className="hidden md:block">
                  <Chip tone="warning">{waitingHere} waiting approval</Chip>
                </span>
              )}
              <span className="shrink-0 text-right text-[12px] leading-tight text-ink-secondary">
                <span className="block text-[15px] font-semibold tabular-nums text-ink">{formatNumber(tonnesOut(g.rows))} MT</span>
                out{dates.kind === "all" ? "" : dates.kind === "today" ? " today" : dates.kind === "yesterday" ? " yesterday" : `, ${dates.label}`}
              </span>
            </button>
            {open && (
              <DataTable
                rows={g.rows}
                rowKey={(s) => s.id}
                rowHref={(s) => `/sales/${s.id}`}
                // A row being priced has an input where its bill no. link would be.
                tableLink={(s) => !editable(s)}
                fixedLayout
                empty="No bills for these dates."
                mobile={(s) => ({
                  title: s.sample ? (
                    <span className="flex flex-wrap items-center gap-2">
                      {s.partyName} <Chip tone="accent">Sample</Chip>
                    </span>
                  ) : (
                    s.partyName
                  ),
                  subtitle: `${billName(s)} · ${formatShortDate(s.billDate)} · ${s.transportMode === "RENT" ? "Rent" : s.transportMode} · ${s.lines.map((l) => `${productName(l.productId)} ${lineQty(l.qty, products.find((p) => p.id === l.productId))}`).join(", ")}`,
                  value: <SaleTotal sale={s} />,
                  meta: (
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {s.status !== "saved" && <Chip tone={saleStatus[s.status].tone}>{saleStatus[s.status].label}</Chip>}
                      {canEdit(s) && <EditBillLink saleId={s.id} what={billName(s)} />}
                      <SaleRowMenu saleId={s.id} what={billName(s)} share={share[s.id]} />
                    </div>
                  ),
                })}
                columns={[
                  {
                    // Bill no. with its date under it, in the same size; the transport has its own column.
                    key: "bill",
                    header: (
                      <button
                        type="button"
                        onClick={() => setDateOrder(dateOrder === "newest" ? "oldest" : "newest")}
                        aria-label={`Bill and date, ${dateOrder} first. Tap for ${dateOrder === "newest" ? "oldest" : "newest"} first`}
                        title={dateOrder === "newest" ? "Newest first" : "Oldest first"}
                        className={cn("-mx-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 hover:text-ink", dateOrder === "oldest" && "text-accent")}
                      >
                        Bill / date
                        {dateOrder === "newest" ? <ArrowDown size={13} strokeWidth={2.2} aria-hidden /> : <ArrowUp size={13} strokeWidth={2.2} aria-hidden />}
                      </button>
                    ),
                    cell: (s) => (
                      <div className="py-0.5">
                        {editable(s) ? (
                          <label className="flex items-center gap-1">
                            <span className="text-ink-secondary">#</span>
                            <input
                              aria-label={`Bill no. for ${s.partyName}`}
                              inputMode="numeric"
                              className={`${cellInput} w-[76px]`}
                              value={billOf(s)}
                              onChange={(e) => setDraft(s.id, (d) => ({ ...d, billNo: e.target.value.replace(/\D/g, "") }))}
                            />
                          </label>
                        ) : (
                          <span className="font-medium text-ink">{s.billNo ? `#${s.billNo}` : "No bill no. yet"}</span>
                        )}
                        <span className="mt-0.5 block whitespace-nowrap font-normal text-ink-secondary">{formatDate(s.billDate)}</span>
                      </div>
                    ),
                    className: "w-[140px]",
                  },
                  {
                    // The godown is the table's own heading, so the party stands alone.
                    key: "party",
                    header: "Party",
                    cell: (s) => (
                      <span className="flex flex-wrap items-center gap-2 py-0.5 text-ink">
                        {s.partyName}
                        {s.sample && <Chip tone="accent">Sample</Chip>}
                      </span>
                    ),
                  },
                  {
                    key: "items",
                    header: "Cement / item",
                    cell: (s) => (
                      <ul className="space-y-0.5">
                        {s.lines.map((l, i) => (
                          <li key={`${l.productId}-${i}`} className="flex items-baseline gap-2 whitespace-nowrap">
                            <span className="font-medium text-ink">{productName(l.productId)}</span>
                            <span className="tabular-nums text-ink-secondary">{lineQty(l.qty, products.find((p) => p.id === l.productId))}</span>
                          </li>
                        ))}
                      </ul>
                    ),
                  },
                  {
                    // FOR (our lorry), EX (customer's vehicle) or Rent (hired vehicle); the full name shows on hover.
                    key: "transport",
                    header: "Transport",
                    cell: (s) => (
                      <span title={transportLabels[s.transportMode]} className="whitespace-nowrap text-ink">
                        {s.transportMode === "RENT" ? "Rent" : s.transportMode}
                      </span>
                    ),
                    className: "w-[96px]",
                  },
                  {
                    key: "total",
                    header: "Total",
                    align: "right",
                    className: "w-[180px]",
                    cell: (s) => {
                      if (!editable(s)) return <SaleTotal sale={s} />;
                      const lines = pending[s.id].lines;
                      return (
                        <div className="flex flex-col items-end gap-1 py-1">
                          {lines.map((l) => (
                            <label key={l.productId} className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
                              {lines.length > 1 && <span className="max-w-[120px] truncate">{l.name}</span>}
                              <span>₹</span>
                              <input
                                aria-label={`Rate per ${l.unit} for ${l.name}, ${s.partyName}`}
                                inputMode="decimal"
                                placeholder="Rate"
                                className={`${cellInput} w-[84px] text-right`}
                                value={rateOf(s, l.productId)}
                                onChange={(e) => setDraft(s.id, (d) => ({ ...d, rates: { ...d.rates, [l.productId]: e.target.value } }))}
                              />
                              <span className="whitespace-nowrap">/ {l.unit}</span>
                            </label>
                          ))}
                          <span className="text-[14px] font-semibold text-ink">{formatINR(totalOf(s))}</span>
                        </div>
                      );
                    },
                  },
                  {
                    key: "status",
                    header: "",
                    className: "w-[130px]",
                    cell: (s) => {
                      if (!editable(s)) return s.status !== "saved" && <Chip tone={saleStatus[s.status].tone}>{saleStatus[s.status].label}</Chip>;
                      const problem = problemOf(s);
                      return (
                        <div className="flex flex-col items-start gap-1">
                          <button
                            type="button"
                            onClick={() => void approve(s)}
                            disabled={Boolean(problem) || approving !== null}
                            title={problem ?? undefined}
                            className="inline-flex h-9 cursor-pointer items-center whitespace-nowrap rounded-lg bg-accent px-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {approving === s.id ? "Approving…" : "Approve"}
                          </button>
                          {/* Discount, vehicle costs and Reject are on the bill itself. */}
                          <Link href={`/sales/${s.id}`} className="text-[12px] text-link hover:underline">
                            {problem ?? "More on the bill"}
                          </Link>
                        </div>
                      );
                    },
                  },
                  {
                    key: "actions",
                    header: "",
                    srHeader: "Edit, share or delete",
                    // Room for all three buttons (edit, WhatsApp, delete) side by side.
                    className: "w-[148px] whitespace-nowrap text-right",
                    cell: (s) => (
                      <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center justify-end gap-1">
                        {canEdit(s) && <EditBillLink saleId={s.id} what={billName(s)} />}
                        <SaleRowMenu saleId={s.id} what={billName(s)} share={share[s.id]} />
                      </div>
                    ),
                  },
                ]}
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

/** Opens the bill's edit page: party, items, quantities, godown and the rest. A button, not a link: on phones the whole row is already a link. */
function EditBillLink({ saleId, what }: { saleId: string; what: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        router.push(`/sales/${saleId}/edit`);
      }}
      aria-label={`Edit ${what}`}
      title={`Edit ${what}`}
      className={cn("grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-stone-500 transition duration-150", editGlow)}
    >
      <Pencil size={16} strokeWidth={1.9} aria-hidden />
    </button>
  );
}

/** The bill's total; a sale waiting for approval has no price until the owner adds it. */
function SaleTotal({ sale }: { sale: SaleWithParty }) {
  if (sale.status === "pending_approval") return <span className="text-[13px] text-ink-secondary">Price by owner</span>;
  return <span className={sale.status === "cancelled" ? "text-ink-tertiary line-through" : undefined}>{formatINR(sale.total)}</span>;
}
