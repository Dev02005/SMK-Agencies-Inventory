"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatBalance, formatINR } from "@/lib/format";
import { createDebitNoteAction, updateDebitNoteAction } from "./actions";

export type NoteParty = { id: string; name: string; place?: string; balance: number };

/**
 * Parties › Debit note or credit note (new or edit). On a customer: an extra amount added to what they owe us, for
 * any kind of charge. On a supplier ("supplier"): a credit note they gave us, which brings down what we owe them.
 * Either way it goes on the party's ledger, and the form shows what their balance becomes. With `parties` it first
 * asks whose ledger (Parties › Credit notes › Add).
 */
export function DebitNoteForm({
  kind = "customer",
  party,
  parties,
  today,
  heads,
  initial,
  backHref,
}: {
  kind?: "customer" | "supplier";
  /** The party, when the form is opened from their page; else one is picked from `parties`. */
  party?: NoteParty;
  parties?: NoteParty[];
  today: string;
  /** What earlier notes were for, as suggestions. */
  heads: string[];
  initial?: { id: string; date: string; head: string; amount: number; note?: string };
  /** Where to go after saving; the party's page when left out. */
  backHref?: string;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const supplier = kind === "supplier";
  const [partyId, setPartyId] = useState(party?.id ?? "");
  const [date, setDate] = useState(initial?.date ?? today);
  const [head, setHead] = useState(initial?.head ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [saving, setSaving] = useState(false);
  const chosen = party ?? parties?.find((p) => p.id === partyId);
  const value = Number.isFinite(parseFloat(amount)) ? parseFloat(amount) : 0;
  // The note is a debit: a customer owes more, we owe a supplier less (their balance is below zero).
  const after = (chosen?.balance ?? 0) - (initial?.amount ?? 0) + value;
  const missing = !chosen
    ? supplier
      ? "Choose the supplier."
      : "Choose the customer."
    : !head.trim()
      ? "Say what it is for."
      : !(value > 0)
        ? "Enter the amount."
        : null;
  const examples = supplier
    ? ["Rate difference", "Damaged bags", "Short supply", "Scheme / incentive", "Cash discount"]
    : ["Bounced cheque charges", "Unloading charges", "Interest on late payment", "Freight", "Damages"];
  const suggestions = [...new Set([...heads, ...examples])];

  async function save() {
    if (missing || saving || !chosen) return;
    setSaving(true);
    const input = { date, head: head.trim(), amount: value, note: note.trim() || undefined };
    const result = initial ? await updateDebitNoteAction(initial.id, input) : await createDebitNoteAction(chosen.id, input);
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast(supplier ? `${formatINR(value)} credit from ${chosen.name} added to the ledger` : `${formatINR(value)} added to ${chosen.name}'s account`);
    router.push(backHref ?? `/parties/${chosen.id}`);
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
        {parties && !party && (
          <Field label={supplier ? "Supplier" : "Customer"} htmlFor={`${id}-party`} hint={chosen ? `Balance now: ${formatBalance(chosen.balance)}` : undefined}>
            <Select
              id={`${id}-party`}
              label={supplier ? "Supplier" : "Customer"}
              placeholder={supplier ? "Choose the supplier" : "Choose the customer"}
              value={partyId}
              onChange={setPartyId}
              options={parties.map((p) => ({ value: p.id, label: p.name, hint: p.place }))}
              searchable
            />
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Date" value={date} onChange={setDate} />
          </Field>
          <Field label="Amount" htmlFor={`${id}-amount`}>
            <AffixInput id={`${id}-amount`} prefix="₹" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
        </div>
        <Field label="What it is for" htmlFor={`${id}-head`} hint="Pick one used before or type a new one">
          <input id={`${id}-head`} list={`${id}-heads`} className={inputClass} maxLength={60} placeholder={`e.g. ${examples[0]}`} value={head} onChange={(e) => setHead(e.target.value)} />
          <datalist id={`${id}-heads`}>
            {suggestions.map((h) => (
              <option key={h} value={h} />
            ))}
          </datalist>
        </Field>
        <Field label="Note" htmlFor={`${id}-note`} hint={supplier ? "Their credit note number, and anything to remember" : "Shown on the ledger beside it"}>
          <textarea id={`${id}-note`} rows={3} className={cn(inputClass, "h-auto py-3 text-[16px]")} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </section>
      <SubmitBar
        label={initial ? "Save changes" : "Add to ledger"}
        disabled={Boolean(missing) || saving}
        hint={missing}
        summary={{ label: "Balance after", value: chosen ? formatBalance(after) : "–" }}
        onSubmit={save}
      />
    </form>
  );
}
