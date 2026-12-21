"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { PendingExpense } from "@/lib/data";
import { formatINR, formatShortDate } from "@/lib/format";
import { decideExpenseAction } from "../actions";

/**
 * Expenses managers recorded from staff cash, waiting for the admin. They don't count in any total or anyone's cash
 * until approved; the admin approves or rejects each one here.
 */
export function PendingExpenses({ expenses, canDecide }: { expenses: PendingExpense[]; canDecide: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [rejecting, setRejecting] = useState<PendingExpense | null>(null);
  if (expenses.length === 0) return null;
  const total = expenses.reduce((s, e) => s + Math.round(e.amount * 100), 0) / 100;

  const decide = (e: PendingExpense, decision: "approved" | "rejected") =>
    start(async () => {
      const result = await decideExpenseAction(e.id, decision);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast(decision === "approved" ? `Approved: ${formatINR(e.amount)} · ${e.description}` : `Rejected: ${e.description}`);
      router.refresh();
    });

  return (
    <section className="surface overflow-hidden border-warning/40" aria-label="Expenses waiting for approval">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline bg-warning-soft/60 px-5 py-3.5">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Waiting for approval · {expenses.length}</h2>
          <p className="text-[13px] text-ink-secondary">
            Recorded by managers from staff cash. {canDecide ? "They count only after you approve them." : "They count once the admin approves them."}
          </p>
        </div>
        <span className="text-[17px] font-semibold tabular-nums text-ink">{formatINR(total)}</span>
      </header>
      <ul className="divide-y divide-hairline">
        {expenses.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">{e.description}</p>
              <p className="text-[13px] text-ink-secondary">
                {formatShortDate(e.date)} · {e.headLabel} · {e.paidFromLabel} · by {e.byName}
                {e.tag ? ` · ${e.tag.label}` : ""}
              </p>
            </div>
            <span className="text-[16px] font-semibold tabular-nums text-ink">{formatINR(e.amount)}</span>
            {canDecide ? (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => setRejecting(e)}>
                  <X size={15} aria-hidden /> Reject
                </Button>
                <Button size="sm" disabled={busy} onClick={() => decide(e, "approved")}>
                  <Check size={15} aria-hidden /> Approve
                </Button>
              </div>
            ) : (
              <Chip tone="warning">Waiting</Chip>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={rejecting !== null}
        title={`Reject ${rejecting ? formatINR(rejecting.amount) : ""}?`}
        text={rejecting ? `"${rejecting.description}" won't be counted, and the cash stays with ${rejecting.paidFromLabel.replace("Cash · ", "")}.` : undefined}
        keepLabel="Keep waiting"
        confirmLabel="Reject"
        onConfirm={() => rejecting && decide(rejecting, "rejected")}
        onClose={() => setRejecting(null)}
      />
    </section>
  );
}
