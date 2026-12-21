"use client";

import { Camera } from "lucide-react";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { cn } from "@/lib/cn";
import type { Expense, ExpenseHead } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { expenseHeadLabel, expenseHeadLabels } from "@/lib/labels";
import { createExpenseAction, updateExpenseAction } from "../../actions";

type TagKind = "none" | "vehicle" | "employee" | "godown";

const defaultHeads = Object.entries(expenseHeadLabels).map(([value, label]) => ({ value, label }));

/** Expense with a chosen head, who paid it, and what it was for. */
export function ExpenseForm({
  today,
  paidFrom,
  tags,
  heads = defaultHeads,
  initial,
  startFrom,
  backHref = "/money/expenses",
  waitsForApproval = false,
}: {
  today: string;
  /** A paid-from choice to start on ("cash:<holder>"), e.g. from a person's cash book. */
  startFrom?: string;
  /** Where to go once saved. */
  backHref?: string;
  /** A manager's: it waits for the admin's approval before it counts. */
  waitsForApproval?: boolean;
  paidFrom: { value: string; label: string }[];
  tags: Record<Exclude<TagKind, "none">, string[]>;
  heads?: { value: string; label: string }[];
  /** Editing a saved expense: the form starts with it and saves the changes (it keeps its number). */
  initial?: Expense;
}) {
  const headOptions =
    initial && !heads.some((h) => h.value === initial.head)
      ? [...heads, { value: initial.head, label: expenseHeadLabel(initial.head) }]
      : heads;
  const id = useId();
  const toast = useToast();
  const [head, setHead] = useState<ExpenseHead | null>(initial?.head ?? null);
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [date, setDate] = useState(initial?.date ?? today);
  // "cash:<holder>" for someone's cash in hand, else the bank account's id.
  const [from, setFrom] = useState(() => {
    const saved = initial ? (initial.paidFrom === "cash" ? `cash:${initial.paidBy ?? "office"}` : initial.paidFrom) : (startFrom ?? "");
    return paidFrom.some((o) => o.value === saved) ? saved : (paidFrom[0]?.value ?? "");
  });
  const [tagKind, setTagKind] = useState<TagKind>(initial?.tag?.kind ?? "none");
  const [tag, setTag] = useState(initial?.tag?.label ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [photo, setPhoto] = useState<string | null>(null);

  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const value = parseFloat(amount) || 0;
  const missing = !head ? "Choose the expense head." : value <= 0 ? "Enter the amount." : !description.trim() ? "Say what it was for." : null;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const fromCash = from.startsWith("cash:");
    const input = {
      date,
      head: head!,
      amount: value,
      paidFrom: fromCash ? "cash" : from,
      paidBy: fromCash && from.slice(5) ? (from.slice(5) as Expense["paidBy"]) : undefined,
      description: description.trim(),
      tag: tagKind !== "none" && tag ? { kind: tagKind, label: tag } : undefined,
      hasPhoto: Boolean(photo) || Boolean(initial?.hasPhoto),
    };
    const result = initial ? await updateExpenseAction(initial.id, input) : await createExpenseAction(input);
    setSaving(false);
    if (!result.ok) {
      toast(result.error ?? "Failed to save expense", "error");
      return;
    }
    toast(initial ? "Expense updated" : waitsForApproval ? "Sent to the admin for approval" : "Expense recorded successfully");
    router.push(backHref);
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
      <section className="surface p-5">
        <p className="mb-3 text-[13px] text-ink-secondary">Expense head</p>
        <div role="radiogroup" aria-label="Expense head" className="grid grid-cols-3 gap-2">
          {headOptions.map((h) => (
            <button
              key={h.value}
              type="button"
              role="radio"
              aria-checked={head === h.value}
              onClick={() => setHead(h.value)}
              className={cn(
                "min-h-11 rounded-2xl px-2 py-2 text-[14px] leading-tight transition-colors",
                head === h.value ? "bg-good-soft font-medium text-good" : "border border-hairline bg-card text-ink-secondary hover:text-ink",
              )}
            >
              {h.label}
            </button>
          ))}
        </div>
      </section>

      <section className="surface space-y-4 p-5">
        <Field label="Amount" htmlFor={`${id}-amount`}>
          <AffixInput
            id={`${id}-amount`}
            prefix="₹"
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-16 text-[28px] font-semibold tracking-[-0.4px]"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Paid from" htmlFor={`${id}-from`}>
            <Select id={`${id}-from`} label="Paid from" value={from} onChange={setFrom} options={paidFrom} />
          </Field>
          <Field label="Date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Date" value={date} onChange={setDate} />
          </Field>
        </div>
        <Field label="What was it for" htmlFor={`${id}-desc`}>
          <input id={`${id}-desc`} className={inputClass} placeholder="e.g. Diesel for the delivery lorry" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </section>

      <section className="surface space-y-4 p-5">
        <p className="text-[13px] text-ink-secondary">Charge it to (for vehicle, staff and godown cost reports)</p>
        <Segmented
          label="Charge to"
          value={tagKind}
          onChange={(k) => {
            setTagKind(k);
            setTag(k === "none" ? "" : tags[k][0] ?? "");
          }}
          options={[
            { value: "none", label: "Nothing" },
            { value: "vehicle", label: "Vehicle" },
            { value: "employee", label: "Staff" },
            { value: "godown", label: "Godown" },
          ]}
        />
        {tagKind !== "none" && (
          <Select aria-label="Which one" value={tag} onChange={setTag} options={tags[tagKind].map((t) => ({ value: t, label: t }))} />
        )}
        <label
          htmlFor={`${id}-photo`}
          className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-divider px-4 py-3 text-[15px] text-ink-secondary hover:bg-card-subtle"
        >
          <Camera size={20} strokeWidth={1.75} className="text-accent" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{photo ?? "Add a photo of the bill (optional)"}</span>
          <input id={`${id}-photo`} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0]?.name ?? null)} />
        </label>
      </section>

      {waitsForApproval && (
        <p className="rounded-2xl bg-warning-soft px-4 py-3 text-[14px] text-ink">
          The admin approves it before it counts. Until then it shows as waiting, and the cash stays with the person.
        </p>
      )}

      <SubmitBar label={initial ? "Save changes" : waitsForApproval ? "Send for approval" : "Save expense"} disabled={Boolean(missing)} hint={missing} summary={{ label: "Amount", value: formatINR(value) }} onSubmit={save} />
    </form>
  );
}
