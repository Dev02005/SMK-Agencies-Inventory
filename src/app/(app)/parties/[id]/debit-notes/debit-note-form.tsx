"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatBalance, formatINR } from "@/lib/format";
import { createDebitNoteAction, updateDebitNoteAction } from "./actions";

/**
 * Parties › Debit note (new or edit): an amount added to the party's account apart from any sale, for any kind of
 * charge. It shows what their balance becomes.
 */
export function DebitNoteForm({
  partyId,
  partyName,
  balance,
  today,
  heads,
  initial,
}: {
  partyId: string;
  partyName: string;
  /** The party's balance now (on an edit, this note already in it). */
  balance: number;
  today: string;
  /** What earlier debit notes were for, as suggestions. */
  heads: string[];
  initial?: { id: string; date: string; head: string; amount: number; note?: string };
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [date, setDate] = useState(initial?.date ?? today);
  const [head, setHead] = useState(initial?.head ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [saving, setSaving] = useState(false);
  const value = Number.isFinite(parseFloat(amount)) ? parseFloat(amount) : 0;
  const after = balance - (initial?.amount ?? 0) + value;
  const missing = !head.trim() ? "Say what it is for." : !(value > 0) ? "Enter the amount." : null;
  const suggestions = [...new Set([...heads, "Bounced cheque charges", "Unloading charges", "Interest on late payment", "Freight", "Damages"])];

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const input = { date, head: head.trim(), amount: value, note: note.trim() || undefined };
    const result = initial ? await updateDebitNoteAction(initial.id, input) : await createDebitNoteAction(partyId, input);
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast(`${formatINR(value)} added to ${partyName}'s account`);
    router.push(`/parties/${partyId}`);
    router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <section className="surface space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Date" value={date} onChange={setDate} />
          </Field>
          <Field label="Amount" htmlFor={`${id}-amount`}>
            <AffixInput id={`${id}-amount`} prefix="₹" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
        </div>
        <Field label="What it is for" htmlFor={`${id}-head`} hint="Any charge: pick one used before or type a new one">
          <input id={`${id}-head`} list={`${id}-heads`} className={inputClass} maxLength={60} placeholder="e.g. Bounced cheque charges" value={head} onChange={(e) => setHead(e.target.value)} />
          <datalist id={`${id}-heads`}>
            {suggestions.map((h) => (
              <option key={h} value={h} />
            ))}
          </datalist>
        </Field>
        <Field label="Note" htmlFor={`${id}-note`} hint="Shown on the ledger beside it">
          <textarea id={`${id}-note`} rows={3} className={cn(inputClass, "h-auto py-3 text-[16px]")} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </section>
      <SubmitBar
        label={initial ? "Save changes" : "Add to ledger"}
        disabled={Boolean(missing) || saving}
        hint={missing}
        summary={{ label: "Balance after", value: formatBalance(after) }}
        onSubmit={save}
      />
    </form>
  );
}
