"use client";

import { Landmark } from "lucide-react";
import { useState, type ReactNode } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilter } from "@/components/ui/date-filter";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { EditButton } from "@/components/ui/edit-button";
import { GodownGroup } from "@/components/ui/godown-group";
import { SearchInput } from "@/components/ui/filters";
import { useViewAs } from "@/lib/roles";
import { defaultPresets } from "@/lib/date-filter";
import { Segmented } from "@/components/ui/segmented";
import type { Payment, PaymentMode, Receipt } from "@/lib/data/types";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { paymentModeLabels } from "@/lib/labels";

type Named<T> = T & { partyName: string };

type Order = "newest" | "oldest" | "amount";
const orderLabels: Record<Order, string> = { newest: "Newest first", oldest: "Oldest first", amount: "Biggest amount" };
const byOrder = (order: Order) => (a: { date: string; amount: number }, b: { date: string; amount: number }) =>
  order === "amount" ? b.amount - a.amount : (order === "oldest" ? 1 : -1) * a.date.localeCompare(b.date);

type BankOption = { id: string; bank: string; name: string; accountNo: string; ifsc?: string; firmName?: string };

function bankCell(r: { bankName?: string; bankAccountNo?: string; bankIfsc?: string; firmName?: string }) {
  if (!r.bankName && !r.bankIfsc) return "–";
  return (
    <span className="block max-w-[260px]">
      <span className="block truncate text-[13px] font-medium text-ink">
        {[r.bankName, r.bankAccountNo].filter(Boolean).join(" · ")}
      </span>
      <span className="block truncate text-[12px] text-ink-secondary tabular-nums">
        {[r.bankIfsc && `IFSC ${r.bankIfsc}`, r.firmName].filter(Boolean).join(" · ")}
      </span>
    </span>
  );
}

const bankText = (r: { bankName?: string; bankAccountNo?: string; bankIfsc?: string; firmName?: string }) =>
  [r.bankName, r.bankAccountNo, r.bankIfsc && `IFSC ${r.bankIfsc}`, r.firmName].filter(Boolean).join(" · ");

export function MoneyLists({
  receipts,
  payments,
  staff,
  fieldStaff,
  month,
  banks = [],
}: {
  receipts: Named<Receipt>[];
  payments: Named<Payment>[];
  staff: Record<string, string>;
  /** Ids of sales & collection staff, whose cash collections are tracked separately. */
  fieldStaff: string[];
  month: string;
  banks?: BankOption[];
}) {
  const [tab, setTab] = useState<"receipts" | "payments">("receipts");
  // Cash and bank are never shown merged: Cash is only the cash mode; Bank is UPI, cheque and NEFT together.
  const [kind, setKind] = useState<"cash" | "bank">("cash");
  const [mode, setMode] = useState<PaymentMode | "all">("all");
  const [bankId, setBankId] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order>("oldest");
  const dates = useDateFilter();
  // The owner and the office change receipts and payments.
  const [role] = useViewAs();
  const canEdit = role === "owner" || role === "office";

  const q = query.trim().toLowerCase();
  const filter = <
    T extends {
      date: string;
      amount: number;
      mode: PaymentMode;
      partyName: string;
      reference?: string;
      bankAccountId?: string;
      bankName?: string;
      bankAccountNo?: string;
      bankIfsc?: string;
      firmName?: string;
    },
  >(
    rows: T[],
  ) =>
    rows
      .filter(
        (r) =>
          inDateFilter(r.date, dates) &&
          (kind === "cash" ? r.mode === "cash" : r.mode !== "cash") &&
          (mode === "all" || r.mode === mode) &&
          (bankId === "all" || r.bankAccountId === bankId) &&
          (!q || `${r.partyName} ${r.reference ?? ""} ${r.bankName ?? ""} ${r.bankAccountNo ?? ""} ${r.bankIfsc ?? ""} ${r.firmName ?? ""}`.toLowerCase().includes(q)),
      )
      .sort(byOrder(order));

  const monthTotal = (rows: { date: string; amount: number }[]) => rows.filter((r) => r.date.startsWith(month)).reduce((s, r) => s + r.amount, 0);
  const cashWithStaff = receipts.filter((r) => r.mode === "cash" && r.collectedBy && fieldStaff.includes(r.collectedBy));

  const receiptsTable = (rows: typeof receipts, empty: ReactNode) => (
    <DataTable
            rows={rows}
            rowKey={(r) => r.id}
            rowHref={(r) => `/parties/${r.partyId}`}
            empty={empty}
            mobile={(r) => ({
              title: r.partyName,
              subtitle: [`Receipt ${r.receiptNo}`, formatShortDate(r.date), bankText(r), r.collectedBy ? staff[r.collectedBy] : undefined].filter(Boolean).join(" · "),
              value: formatINR(r.amount),
              meta: (
                <span className="flex items-center gap-1">
                  <Chip>{paymentModeLabels[r.mode]}</Chip>
                  {canEdit && <EditButton href={`/money/receipts/${r.id}/edit`} label={`Edit receipt ${r.receiptNo}`} />}
                </span>
              ),
            })}
            columns={[
              { key: "party", header: "Party", cell: (r) => r.partyName },
              { key: "no", header: "Receipt", cell: (r) => `#${r.receiptNo}`, className: "text-ink-secondary" },
              { key: "date", header: "Date", cell: (r) => formatDate(r.date), className: "whitespace-nowrap text-ink-secondary" },
              ...(kind === "bank" ? [{ key: "mode", header: "Mode", cell: (r: (typeof receipts)[number]) => <Chip>{paymentModeLabels[r.mode]}</Chip> }] : []),
              ...(kind === "bank" ? [{ key: "bank", header: "Bank & IFSC", cell: (r: (typeof receipts)[number]) => bankCell(r), className: "hidden lg:table-cell" }] : []),
              { key: "ref", header: "Reference", cell: (r) => r.reference ?? "–", className: "hidden text-ink-secondary lg:table-cell" },
              { key: "by", header: "Collected by", cell: (r) => (r.collectedBy ? staff[r.collectedBy] : "–"), className: "hidden text-ink-secondary lg:table-cell" },
              { key: "amount", header: "Amount", align: "right", cell: (r) => formatINR(r.amount) },
              ...(canEdit ? [{ key: "edit", header: "", cell: (r: (typeof receipts)[number]) => <EditButton href={`/money/receipts/${r.id}/edit`} label={`Edit receipt ${r.receiptNo}`} />, className: "w-10" }] : []),
            ]}
          />
  );
  const paymentsTable = (rows: typeof payments, empty: ReactNode) => (
    <DataTable
            rows={rows}
            rowKey={(p) => p.id}
            rowHref={(p) => `/parties/${p.partyId}`}
            empty={empty}
            mobile={(p) => ({
              title: p.partyName,
              subtitle: [`Payment ${p.paymentNo}`, formatShortDate(p.date), bankText(p)].filter(Boolean).join(" · "),
              value: formatINR(p.amount),
              meta: (
                <span className="flex items-center gap-1">
                  <Chip>{paymentModeLabels[p.mode]}</Chip>
                  {canEdit && <EditButton href={`/money/payments/${p.id}/edit`} label={`Edit payment ${p.paymentNo}`} />}
                </span>
              ),
            })}
            columns={[
              { key: "party", header: "Paid to", cell: (p) => p.partyName },
              { key: "no", header: "Payment", cell: (p) => `#${p.paymentNo}`, className: "text-ink-secondary" },
              { key: "date", header: "Date", cell: (p) => formatDate(p.date), className: "whitespace-nowrap text-ink-secondary" },
              ...(kind === "bank" ? [{ key: "mode", header: "Mode", cell: (p: (typeof payments)[number]) => <Chip>{paymentModeLabels[p.mode]}</Chip> }] : []),
              ...(kind === "bank" ? [{ key: "bank", header: "Bank & IFSC", cell: (p: (typeof payments)[number]) => bankCell(p), className: "hidden lg:table-cell" }] : []),
              { key: "ref", header: "Reference", cell: (p) => p.reference ?? p.remarks ?? "–", className: "hidden text-ink-secondary lg:table-cell" },
              { key: "amount", header: "Amount", align: "right", cell: (p) => formatINR(p.amount) },
              ...(canEdit ? [{ key: "edit", header: "", cell: (p: (typeof payments)[number]) => <EditButton href={`/money/payments/${p.id}/edit`} label={`Edit payment ${p.paymentNo}`} />, className: "w-10" }] : []),
            ]}
          />
  );
  // Bank view: one group per business bank account (the one picked in Filter & sort, or all), then any entries
  // whose bank wasn't chosen.
  const shownRows: { bankAccountId?: string; amount: number }[] = tab === "receipts" ? filter(receipts) : filter(payments);
  const bankGroups = [
    ...banks
      .filter((b) => bankId === "all" || b.id === bankId)
      .map((b) => ({
        key: b.id,
        name: b.name || b.bank,
        line: [b.name && b.bank !== b.name ? b.bank : undefined, b.accountNo && `A/c ${b.accountNo}`, b.ifsc && `IFSC ${b.ifsc}`, b.firmName].filter(Boolean).join(" · "),
        rows: shownRows.filter((r) => r.bankAccountId === b.id),
      })),
    ...(bankId === "all"
      ? [{ key: "none", name: "Bank not set", line: "Entries saved without choosing a bank", rows: shownRows.filter((r) => !r.bankAccountId || !banks.some((b) => b.id === r.bankAccountId)) }].filter((g) => g.rows.length > 0)
      : []),
  ];
  const firstWithRows = Math.max(0, bankGroups.findIndex((g) => g.rows.length > 0));

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Received this month" value={formatINR(monthTotal(receipts))} tone="good" />
        <StatCard label="Paid this month" value={formatINR(monthTotal(payments))} />
        <StatCard label="Collected by staff" value={formatINR(cashWithStaff.filter((r) => r.date.startsWith(month)).reduce((s, r) => s + r.amount, 0))} hint="cash, this month" />
      </StatRow>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Show"
          className="md:w-64"
          value={tab}
          onChange={setTab}
          options={[
            { value: "receipts", label: "Receipts" },
            { value: "payments", label: "Payments" },
          ]}
        />
        {/* Cash and bank never show merged: two separate lists, not one filtered by mode. */}
        <Segmented
          label="Cash or bank"
          className="md:w-56"
          value={kind}
          onChange={(next) => {
            setKind(next);
            setMode("all");
            setBankId("all");
          }}
          options={[
            { value: "cash", label: "Cash" },
            { value: "bank", label: "Bank" },
          ]}
        />
      </div>
      {/* One Filter & sort button: dates, order and (for bank) which mode; then search and Download. */}
      <DataTools
        title={`${tab === "receipts" ? "Receipts" : "Payments"} (${kind === "cash" ? "cash" : "bank"})`}
        filters={
          <ListFilterSort
            presets={defaultPresets}
            active={(mode !== "all" ? 1 : 0) + (bankId !== "all" ? 1 : 0) + (order !== "oldest" ? 1 : 0)}
            onClear={() => {
              setMode("all");
              setBankId("all");
              setOrder("oldest");
            }}
          >
            <FilterSection title="Sort by" summary={orderLabels[order]} changed={order !== "oldest"}>
              <Choices<Order> label="Sort by" value={order} onChange={setOrder} options={(Object.keys(orderLabels) as Order[]).map((o) => ({ value: o, label: orderLabels[o] }))} />
            </FilterSection>
            {kind === "bank" && (
              <FilterSection title="Bank mode" summary={mode === "all" ? "UPI, cheque or NEFT" : paymentModeLabels[mode as PaymentMode]} changed={mode !== "all"}>
                <Choices<PaymentMode | "all">
                  label="Bank mode"
                  value={mode}
                  onChange={setMode}
                  options={[{ value: "all", label: "UPI, cheque or NEFT" }, ...(["upi", "cheque", "neft"] as PaymentMode[]).map((m) => ({ value: m, label: paymentModeLabels[m] }))]}
                />
              </FilterSection>
            )}
            {kind === "bank" && banks.length > 0 && (
              <FilterSection
                title="Bank & IFSC"
                summary={bankId === "all" ? "All banks" : (banks.find((b) => b.id === bankId)?.name ?? "Selected bank")}
                changed={bankId !== "all"}
              >
                <Choices<string>
                  label="Bank & IFSC"
                  value={bankId}
                  onChange={setBankId}
                  options={[
                    { value: "all", label: "All banks" },
                    ...banks.map((b) => ({
                      value: b.id,
                      label: [b.firmName, b.name || b.bank, b.ifsc].filter(Boolean).join(" · "),
                    })),
                  ]}
                />
              </FilterSection>
            )}
          </ListFilterSort>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search party, reference, bank or IFSC" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>

      {kind === "bank" ? (
        // Bank: every bank account under its own heading (even with nothing yet), so each bank's statement shows apart.
        <div className="space-y-3">
          {bankGroups.map((g, i) => (
            <GodownGroup
              key={g.key}
              name={g.name}
              icon={Landmark}
              line={g.line}
              value={formatINR(g.rows.reduce((sum, r) => sum + r.amount, 0))}
              valueLabel={`${g.rows.length} ${tab === "receipts" ? (g.rows.length === 1 ? "receipt" : "receipts") : g.rows.length === 1 ? "payment" : "payments"}`}
              defaultOpen={i === firstWithRows}
            >
              {tab === "receipts" ? receiptsTable(g.rows as typeof receipts, "Nothing received into this bank for these filters.") : paymentsTable(g.rows as typeof payments, "Nothing paid from this bank for these filters.")}
            </GodownGroup>
          ))}
        </div>
      ) : tab === "receipts" ? (
        receiptsTable(filter(receipts), "No receipts match.")
      ) : (
        paymentsTable(filter(payments), "No payments match.")
      )}
    </div>
  );
}
