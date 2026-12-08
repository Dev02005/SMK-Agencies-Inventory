"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { StatCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilter } from "@/components/ui/date-filter";
import { FilterChips, SearchInput } from "@/components/ui/filters";
import { useToast } from "@/components/ui/toast";
import type { SaleWithParty } from "@/lib/data";
import type { Product, SaleStatus } from "@/lib/data/types";
import { cn } from "@/lib/cn";
import { inDateFilter, salesPresets } from "@/lib/date-filter";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { billName, saleStatus } from "@/lib/labels";
import { lineQty, sumQuantities } from "@/lib/quantities";
import { useViewAs } from "@/lib/roles";
import type { TransportMode } from "@/lib/sales";
import { DeleteSaleButton } from "./[id]/delete-sale-button";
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
  const dates = useDateFilter(salesPresets);
  // Home's "Needs your approval" opens this list with ?status=pending_approval&godown=<name>.
  const params = useSearchParams();
  const [status, setStatus] = useState<SaleStatus | "all">(() => (params.get("status") === "pending_approval" ? "pending_approval" : "all"));
  const [query, setQuery] = useState("");
  const [godown, setGodown] = useState<string>(() => params.get("godown") || "all");
  const [godownSort, setGodownSort] = useState<GodownSort>("none");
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
  // Sorting by godown keeps each godown's bills newest first, as they come.
  const rows =
    godownSort === "none" ? filtered : [...filtered].sort((a, b) => (godownSort === "asc" ? 1 : -1) * godownOf(a).localeCompare(godownOf(b)));
  // From every bill, not just the dates picked, so the chips are the same on the server and in the browser.
  const godownOptions = [...new Set(sales.map(godownOf))].sort((a, b) => a.localeCompare(b));
  const nextSort: Record<GodownSort, GodownSort> = { none: "asc", asc: "desc", desc: "none" };
  const SortIcon = godownSort === "asc" ? ArrowUp : godownSort === "desc" ? ArrowDown : ArrowUpDown;

  const saved = rows.filter((s) => s.status === "saved");
  const qty = sumQuantities(saved.flatMap((s) => s.lines), products);

  // The owner prices a waiting sale in its own row, like a spreadsheet: bill no., a rate per item, then Approve.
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
  const totalOf = (s: SaleWithParty) => (pending[s.id]?.lines ?? []).reduce((sum, l) => sum + l.qty * num(rateOf(s, l.productId)), 0);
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
      toast(result.error ?? "Couldn't approve the sale");
      return;
    }
    setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== s.id)));
    toast(`Bill #${bill} approved`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard label="Sales" value={formatINR(saved.reduce((s, x) => s + x.total, 0))} hint={`${saved.length} bills`} />
        <StatCard label="Cement" value={`${formatNumber(qty.bags)} bags`} hint={`${formatNumber(qty.cementMT)} MT`} />
        <StatCard label="Steel" value={`${formatNumber(qty.steelMT)} MT`} hint={`${formatNumber(qty.kg)} kg`} />
        <StatCard
          label="Waiting approval"
          value={inPeriod.filter((s) => s.status === "pending_approval").length}
          tone="warning"
          hint="bills"
        />
      </div>

      <DataTools title="Godown sales" presets={salesPresets} />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 md:flex-row md:gap-4">
          <FilterChips
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "Any status" },
              { value: "pending_approval", label: "Waiting" },
              { value: "cancelled", label: "Cancelled" },
            ]}
          />
          {godownOptions.length > 1 && (
            <FilterChips
              label="Godown"
              value={godown}
              onChange={setGodown}
              options={[
                { value: "all", label: "All godowns" },
                ...godownOptions.map((name) => ({ value: name, label: name })),
              ]}
            />
          )}
        </div>
        <SearchInput value={query} onChange={setQuery} placeholder="Search party, bill, cement or godown" className="lg:w-80" />
      </div>

      <DataTable
        rows={rows}
        rowKey={(s) => s.id}
        rowHref={(s) => `/sales/${s.id}`}
        // A row being priced has an input where its bill no. link would be.
        tableLink={(s) => !editable(s)}
        empty="No bills for these dates."
        mobile={(s) => ({
          title: s.partyName,
          subtitle: `${billName(s)} · ${formatShortDate(s.billDate)} · ${godownOf(s)} · ${s.lines.map((l) => `${productName(l.productId)} ${lineQty(l.qty, products.find((p) => p.id === l.productId))}`).join(", ")}`,
          value: <SaleTotal sale={s} />,
          meta: (
            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              {s.status !== "saved" && <Chip tone={saleStatus[s.status].tone}>{saleStatus[s.status].label}</Chip>}
              {share[s.id] && <ShareButton bill={share[s.id]} what={billName(s)} />}
              <DeleteSaleButton saleId={s.id} what={billName(s)} compact />
            </div>
          ),
        })}
        columns={[
          {
            key: "bill",
            header: "Bill no.",
            cell: (s) =>
              editable(s) ? (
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
              ) : s.billNo ? (
                `#${s.billNo}`
              ) : (
                "No bill no. yet"
              ),
            className: "whitespace-nowrap font-medium text-ink",
          },
          { key: "date", header: "Date", cell: (s) => formatDate(s.billDate), className: "whitespace-nowrap text-ink-secondary" },
          { key: "party", header: "Party", cell: (s) => s.partyName, className: "min-w-[160px]" },
          {
            key: "godown",
            header: (
              <button
                type="button"
                onClick={() => setGodownSort(nextSort[godownSort])}
                aria-label={`Sort by godown${godownSort === "none" ? "" : godownSort === "asc" ? ", A to Z" : ", Z to A"}`}
                className={cn("-mx-1 inline-flex cursor-pointer items-center gap-1 rounded px-1 hover:text-ink", godownSort !== "none" && "text-accent")}
              >
                Godown
                <SortIcon size={13} strokeWidth={2.2} aria-hidden />
              </button>
            ),
            cell: (s) => godownOf(s),
            className: "hidden max-w-[180px] text-ink-secondary lg:table-cell",
          },
          {
            key: "items",
            header: "Cement / item",
            cell: (s) => (
              <ul className="space-y-0.5">
                {s.lines.map((l, i) => (
                  <li key={`${l.productId}-${i}`} className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className="font-medium text-ink">{productName(l.productId)}</span>
                    <span className="text-[14px] tabular-nums text-ink-secondary">{lineQty(l.qty, products.find((p) => p.id === l.productId))}</span>
                  </li>
                ))}
              </ul>
            ),
          },
          { key: "transport", header: "Transport", cell: (s) => s.transportMode, className: "hidden whitespace-nowrap text-ink-secondary xl:table-cell" },
          {
            key: "total",
            header: "Total",
            align: "right",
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
            srHeader: "Share or delete",
            className: "w-[88px] text-right",
            cell: (s) => (
              <div onClick={(e) => e.stopPropagation()} className="inline-flex items-center justify-end gap-1">
                {share[s.id] && <ShareButton bill={share[s.id]} what={billName(s)} />}
                <DeleteSaleButton saleId={s.id} what={billName(s)} compact />
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

/** Opens WhatsApp with the approved bill's message, to the party's number when one is saved. */
function ShareButton({ bill, what }: { bill: ShareBill; what: string }) {
  return (
    // A button, not a link: on phones the whole row is already a link to the bill.
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        window.open(bill.href, "_blank", "noopener,noreferrer");
      }}
      aria-label={`Share ${what} on WhatsApp`}
      title={bill.toNumber ? "Send on WhatsApp" : "Share on WhatsApp (no mobile number saved for this party)"}
      className="grid size-8 cursor-pointer place-items-center rounded-full text-[#1e9e55] transition-colors hover:bg-[#25d366]/12"
    >
      <MessageCircle size={17} strokeWidth={2} aria-hidden />
    </button>
  );
}

/** The bill's total; a sale waiting for approval has no price until the owner adds it. */
function SaleTotal({ sale }: { sale: SaleWithParty }) {
  if (sale.status === "pending_approval") return <span className="text-[13px] text-ink-secondary">Price by owner</span>;
  return <span className={sale.status === "cancelled" ? "text-ink-tertiary line-through" : undefined}>{formatINR(sale.total)}</span>;
}
