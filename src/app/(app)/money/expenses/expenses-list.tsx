"use client";

import { Camera } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilter } from "@/components/ui/date-filter";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { RowActions } from "@/components/ui/row-actions";
import { deleteMoneyRecordAction } from "../actions";
import { SearchInput } from "@/components/ui/filters";
import { defaultPresets } from "@/lib/date-filter";
import type { Expense, ExpenseHead } from "@/lib/data/types";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { expenseHeadLabel, expenseHeadLabels } from "@/lib/labels";

type Order = "newest" | "oldest" | "amount";
const orderLabels: Record<Order, string> = { newest: "Newest first", oldest: "Oldest first", amount: "Biggest amount" };
const byOrder = (order: Order) => (a: { date: string; amount: number }, b: { date: string; amount: number }) =>
  order === "amount" ? b.amount - a.amount : (order === "oldest" ? 1 : -1) * a.date.localeCompare(b.date);

type Row = Expense & { paidFromLabel: string; headLabel?: string };
const defaultHeads = Object.entries(expenseHeadLabels).map(([value, label]) => ({ value, label }));

export function ExpensesList({
  expenses,
  heads = defaultHeads,
  month,
  canEdit = false,
  canDelete = false,
}: {
  expenses: Row[];
  heads?: { value: string; label: string }[];
  month: string;
  /** The owner and the office change an expense; only the owner deletes one. */
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  const actions = (e: Row) =>
    canEdit || canDelete ? (
      <RowActions
        what={`Expense: ${e.description}`}
        editHref={canEdit ? `/money/expenses/${e.id}/edit` : undefined}
        onDelete={canDelete ? () => deleteMoneyRecordAction("expense", e.id) : undefined}
      />
    ) : null;
  // Cash expenses open the cash book of the person who paid (Staff cash tab); bank ones just name the bank.
  const paidFrom = (e: Row) =>
    e.paidFrom === "cash" && e.paidBy && e.paidBy !== "office" ? (
      <Link href={`/money/cash/${e.paidBy}`} className="hover:text-link hover:underline">
        {e.paidFromLabel}
      </Link>
    ) : (
      e.paidFromLabel
    );
  const [head, setHead] = useState<ExpenseHead | "all">("all");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<Order>("oldest");
  const dates = useDateFilter();

  const labelMap = Object.fromEntries(heads.map((h) => [h.value, h.label]));
  const labelOf = (e: { head: string; headLabel?: string }) => e.headLabel ?? expenseHeadLabel(e.head, labelMap);

  const q = query.trim().toLowerCase();
  const rows = expenses.filter(
    (e) =>
      inDateFilter(e.date, dates) &&
      (head === "all" || e.head === head) &&
      (!q || `${e.description} ${labelOf(e)} ${e.tag?.label ?? ""} ${e.paidFromLabel}`.toLowerCase().includes(q)),
  ).sort(byOrder(order));
  const thisMonth = expenses.filter((e) => e.date.startsWith(month));
  const headKeys = [...new Set([...heads.map((h) => h.value), ...thisMonth.map((e) => e.head)])];
  const byHead = headKeys
    .map((h) => ({ head: h, label: expenseHeadLabel(h, labelMap), total: thisMonth.filter((e) => e.head === h).reduce((s, e) => s + e.amount, 0) }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);
  const cash = thisMonth.filter((e) => e.paidFrom === "cash").reduce((s, e) => s + e.amount, 0);
  const total = thisMonth.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="This month" value={formatINR(total)} hint={`${thisMonth.length} entries`} />
        <StatCard label="Biggest head" value={byHead[0] ? byHead[0].label : "–"} hint={byHead[0] && formatINR(byHead[0].total)} />
        <StatCard label="Paid in cash" value={formatINR(cash)} hint={`${formatINR(total - cash)} from bank`} />
      </StatRow>

      <div className="surface p-5 md:p-6">
        <h2 className="mb-3 text-[17px] font-semibold tracking-[-0.3px] text-ink">This month by head</h2>
        <ul className="space-y-2.5">
          {byHead.map((x) => (
            <li key={x.head} className="grid grid-cols-[130px_1fr_auto] items-center gap-3 text-[13px] md:grid-cols-[160px_1fr_auto]">
              <span className="truncate text-ink-secondary">{x.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-hairline">
                <span className="block h-full bg-good" style={{ width: `${(x.total / byHead[0].total) * 100}%` }} />
              </span>
              <span className="text-right tabular-nums text-ink">{formatINR(x.total)}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* One Filter & sort button: dates, order and expense head; then search and Download. */}
      <DataTools
        title="Expenses"
        filters={
          <ListFilterSort
            presets={defaultPresets}
            active={(head !== "all" ? 1 : 0) + (order !== "oldest" ? 1 : 0)}
            onClear={() => {
              setHead("all");
              setOrder("oldest");
            }}
            result={`Show ${rows.length} ${rows.length === 1 ? "entry" : "entries"}`}
          >
            <FilterSection title="Sort by" summary={orderLabels[order]} changed={order !== "oldest"}>
              <Choices<Order> label="Sort by" value={order} onChange={setOrder} options={(Object.keys(orderLabels) as Order[]).map((o) => ({ value: o, label: orderLabels[o] }))} />
            </FilterSection>
            <FilterSection title="Expense head" summary={head === "all" ? "All heads" : expenseHeadLabel(head, labelMap)} changed={head !== "all"}>
              <Choices<ExpenseHead | "all">
                label="Expense head"
                value={head}
                onChange={setHead}
                options={[{ value: "all", label: "All heads" }, ...heads]}
              />
            </FilterSection>
          </ListFilterSort>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search description, vehicle or person" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>

      <DataTable
        rows={rows}
        rowKey={(e) => e.id}
        empty="No expenses match."
        mobile={(e) => ({
          title: e.description,
          subtitle: `${formatShortDate(e.date)} · ${labelOf(e)}${e.tag ? ` · ${e.tag.label}` : ""}`,
          value: formatINR(e.amount),
          meta: (
            <span className="flex items-center gap-1">
              <span className="text-[12px] text-ink-secondary">{paidFrom(e)}</span>
              {actions(e)}
            </span>
          ),
        })}
        columns={[
          { key: "date", header: "Date", cell: (e) => formatDate(e.date), className: "whitespace-nowrap text-ink-secondary" },
          { key: "head", header: "Head", cell: (e) => <Chip>{labelOf(e)}</Chip> },
          { key: "what", header: "Description", cell: (e) => e.description },
          { key: "tag", header: "For", cell: (e) => e.tag?.label ?? "–", className: "hidden text-ink-secondary lg:table-cell" },
          { key: "from", header: "Paid from", cell: paidFrom, className: "hidden whitespace-nowrap text-ink-secondary md:table-cell" },
          {
            key: "photo",
            header: "",
            srHeader: "Bill photo",
            cell: (e) => e.hasPhoto && <Camera size={16} strokeWidth={1.75} className="text-ink-tertiary" aria-label="Bill photo attached" />,
          },
          { key: "amount", header: "Amount", align: "right", cell: (e) => formatINR(e.amount) },
          { key: "actions", header: "", srHeader: "Edit or delete", align: "right", cell: actions, className: "w-[88px] whitespace-nowrap" },
        ]}
      />
    </div>
  );
}
