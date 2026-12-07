"use client";

import { useState } from "react";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { FilterChips } from "@/components/ui/filters";
import type { LedgerEntry } from "@/lib/data/types";
import { formatBalance, formatDate, formatINR, formatShortDate } from "@/lib/format";

type Show = "all" | "bills" | "payments";
const shows: Record<Show, (e: LedgerEntry) => boolean> = {
  all: () => true,
  bills: (e) => e.kind === "sale",
  payments: (e) => e.kind === "receipt",
};

/** The party's statement, newest first: every bill and payment with the running balance; download as PDF or Excel. */
export function StatementView({ entries, title }: { entries: LedgerEntry[]; title: string }) {
  const [show, setShow] = useState<Show>("all");
  const rows = entries.map((e, i) => ({ ...e, key: `${i}` })).filter(shows[show]).reverse();

  return (
    <section aria-labelledby="statement-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="statement-title" className="text-[19px] font-semibold tracking-[-0.3px] text-ink">
            Your statement
          </h2>
          <p className="text-[13px] text-ink-secondary">Every bill and payment, newest first.</p>
        </div>
        <ExportMenu title={title} />
      </div>
      <FilterChips
        label="Show"
        value={show}
        onChange={setShow}
        options={[
          { value: "all", label: "Everything", count: entries.length },
          { value: "bills", label: "Bills", count: entries.filter(shows.bills).length },
          { value: "payments", label: "Payments", count: entries.filter(shows.payments).length },
        ]}
      />
      <DataTable
        rows={rows}
        rowKey={(e) => e.key}
        empty="Nothing here yet. Your bills and payments will show up here."
        mobile={(e) => ({
          title: e.ref,
          subtitle: `${formatShortDate(e.date)} · ${e.narration}`,
          value: e.debit > 0 ? formatINR(e.debit) : <span className="text-good">−{formatINR(e.credit)}</span>,
          meta: <span className="text-[12px] text-ink-tertiary">Balance {formatBalance(e.balance)}</span>,
        })}
        columns={[
          { key: "date", header: "Date", cell: (e) => formatDate(e.date), className: "whitespace-nowrap text-ink-secondary" },
          { key: "ref", header: "Entry", cell: (e) => e.ref, className: "whitespace-nowrap font-medium text-ink" },
          { key: "details", header: "Details", cell: (e) => e.narration, className: "text-ink-secondary" },
          { key: "billed", header: "Billed", align: "right", cell: (e) => (e.debit > 0 ? formatINR(e.debit) : "") },
          { key: "paid", header: "Paid", align: "right", cell: (e) => (e.credit > 0 ? formatINR(e.credit) : "") },
          { key: "balance", header: "Balance", align: "right", cell: (e) => formatBalance(e.balance), className: "whitespace-nowrap" },
        ]}
      />
    </section>
  );
}
