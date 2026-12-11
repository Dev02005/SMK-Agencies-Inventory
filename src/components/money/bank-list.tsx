"use client";

import { useState } from "react";
import { maskAccountNo, useBankBook } from "@/lib/bank-book";
import type { BankAccount } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Select } from "@/components/ui/select";
import { BankCards } from "./bank-views";

/** Business banks grouped dynamically by firm, with full account number, IFSC, branch, and live balance. */
export function BankList({
  accounts,
  firms,
}: {
  accounts: (BankAccount & { balance: number })[];
  firms: { id: string; name: string }[];
}) {
  const book = useBankBook();
  const [selectedFirm, setSelectedFirm] = useState<string>("all");
  const firmNames = Object.fromEntries(firms.map((f) => [f.id, f.name]));
  const saved = (id: string) => book.entries.filter((e) => e.accountId === id).reduce((s, e) => s + e.amount, 0);
  const all: (BankAccount & { balance: number })[] = [
    ...accounts.map((a) => ({ ...a, balance: a.balance + saved(a.id) })),
    ...book.accounts.map((a) => ({
      id: a.id,
      bank: a.bank,
      name: a.name,
      accountNo: maskAccountNo(a.accountNo),
      ifsc: a.ifsc,
      branch: a.branch,
      scope: "business" as const,
      openingBalance: a.openingBalance,
      balance: a.openingBalance + saved(a.id),
      original: true,
    })),
  ];

  const firmIdsWithBanks = firms.map((f) => f.id).filter((id) => all.some((a) => a.firmId === id));
  const unassigned = all.filter((a) => !a.firmId || !firmNames[a.firmId]);
  const shown = selectedFirm === "all" ? all : all.filter((a) => a.firmId === selectedFirm);

  const groups =
    selectedFirm === "all" && firmIdsWithBanks.length > 0
      ? [
          ...firmIdsWithBanks.map((fid) => ({
            id: fid,
            title: firmNames[fid],
            items: all.filter((a) => a.firmId === fid),
          })),
          ...(unassigned.length > 0 ? [{ id: "other", title: "Other accounts", items: unassigned }] : []),
        ]
      : [
          {
            id: selectedFirm,
            title: selectedFirm === "all" ? "Business accounts" : (firmNames[selectedFirm] ?? "Accounts"),
            items: shown,
          },
        ];

  return (
    <div className="space-y-5">
      {firmIdsWithBanks.length > 1 && (
        <>
          <Select
            className="md:hidden"
            aria-label="Firm"
            value={selectedFirm}
            onChange={setSelectedFirm}
            options={[
              { value: "all", label: `All firms (${all.length})` },
              ...firmIdsWithBanks.map((fid) => ({ value: fid, label: `${firmNames[fid]} (${all.filter((a) => a.firmId === fid).length})` })),
            ]}
          />
          <div className="hidden flex-wrap gap-2 md:flex">
            <button
              type="button"
              onClick={() => setSelectedFirm("all")}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
                selectedFirm === "all" ? "border-accent bg-accent text-white" : "border-hairline bg-card text-ink-secondary hover:text-ink",
              )}
            >
              All firms ({all.length})
            </button>
            {firmIdsWithBanks.map((fid) => {
              const count = all.filter((a) => a.firmId === fid).length;
              return (
                <button
                  key={fid}
                  type="button"
                  onClick={() => setSelectedFirm(fid)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition",
                    selectedFirm === fid ? "border-accent bg-accent text-white" : "border-hairline bg-card text-ink-secondary hover:text-ink",
                  )}
                >
                  {firmNames[fid]} ({count})
                </button>
              );
            })}
          </div>
        </>
      )}

      {groups.map((g) => (
        <section key={g.id} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <h2 className="text-[17px] font-semibold tracking-[-0.2px] text-ink">
              {g.title} <span className="text-[14px] font-normal text-ink-secondary">({g.items.length})</span>
            </h2>
            <p className="text-[13px] text-ink-secondary">
              Subtotal: <span className="font-semibold tabular-nums text-ink">{formatINR(g.items.reduce((s, a) => s + a.balance, 0))}</span>
            </p>
          </div>
          <BankCards accounts={g.items} hrefBase="/money/banks" firmNames={firmNames} />
        </section>
      ))}

      <p className="px-1 text-[13px] text-ink-secondary">
        Total in business banks: <span className="font-medium text-ink">{formatINR(all.reduce((s, a) => s + a.balance, 0))}</span>. Open a bank to edit its
        details, add an entry, or import its statement PDF.
      </p>
    </div>
  );
}
