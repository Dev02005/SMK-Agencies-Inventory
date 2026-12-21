"use client";

import { ArrowDown, ArrowUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/format";
import { addCashHandoverAction, updateCashHandoverAction } from "../actions";

type Option = { value: string; label: string; has?: number };

export type CashMoveOptions = {
  holders: Option[];
  banks: Option[];
  /** The signed-in person's own cash (the office box for the admins). */
  me: string;
  /** The admins and the office record any movement; other staff only give their own cash. */
  canRecordAny: boolean;
  /** Only the admin puts in new cash from outside the books. */
  canAddNewCash: boolean;
  today: string;
};

const OFFICE = "office";
const ADMIN_CASH = "admin";

/** Paise, so the preview adds up exactly as the books do. */
const paise = (n: number) => Math.round(n * 100);

/** One side of the move: who, and what they hold before → after (in paise). */
function Side({ label, who, now, change }: { label: string; who?: Option; now?: number; change: number }) {
  return (
    <div className="min-w-0 flex-1 rounded-2xl bg-card-subtle px-4 py-3">
      <p className="text-[12px] text-ink-secondary">{label}</p>
      <p className="truncate text-[15px] font-medium text-ink">{who?.label ?? "–"}</p>
      {now !== undefined && (
        <p className="mt-1 text-[13px] tabular-nums text-ink-secondary">
          {formatINR(now / 100)} <span aria-hidden>→</span>{" "}
          <span className={cn("font-semibold", now + change < 0 ? "text-danger" : "text-ink")}>{formatINR((now + change) / 100)}</span>
        </p>
      )}
    </div>
  );
}

/**
 * Give cash to someone, take it back, submit it to the office or deposit it in a bank. Shows what each side holds
 * before and after, so a wrong amount is seen before it is saved; the server checks it again against the dates.
 */
export function CashMoveForm({
  options,
  startFrom,
  startTo,
  initial,
  backHref,
}: {
  options: CashMoveOptions;
  startFrom?: string;
  startTo?: string;
  initial?: { id: string; date: string; from: string; to: string; amount: number; note?: string };
  backHref: string;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const { holders, banks, me, canRecordAny, canAddNewCash, today } = options;

  const fromChoices: Option[] = canRecordAny
    ? [...(canAddNewCash ? [{ value: ADMIN_CASH, label: "Admin: new cash (not from anyone's cash)" }] : []), ...holders, ...banks]
    : holders.filter((h) => h.value === me);
  const valid = (v: string | undefined, list: Option[]) => (v && list.some((o) => o.value === v) ? v : undefined);

  const [from, setFrom] = useState(() => valid(initial?.from, fromChoices) ?? valid(startFrom, fromChoices) ?? (canRecordAny ? OFFICE : me));
  const toChoices: Option[] = [...holders, ...banks].filter((o) => o.value !== from);
  const [to, setTo] = useState(() => valid(initial?.to, toChoices) ?? valid(startTo, toChoices) ?? (canRecordAny ? "" : OFFICE));
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [date, setDate] = useState(initial?.date ?? today);
  const [note, setNote] = useState(initial?.note ?? "");
  const [saving, setSaving] = useState(false);

  const all = [...fromChoices, ...toChoices];
  const find = (v: string) => all.find((o) => o.value === v);
  const value = Number.parseFloat(amount) || 0;
  const cents = paise(value);
  // Editing: the old amount is already out of the giver's hand and in the taker's, so it is put back for the preview.
  const back = (holder: string) => (initial ? (initial.from === holder ? paise(initial.amount) : 0) - (initial.to === holder ? paise(initial.amount) : 0) : 0);
  const fromHas = find(from)?.has;
  const toHas = find(to)?.has;
  const fromNow = fromHas === undefined ? undefined : paise(fromHas) + back(from);
  const toNow = toHas === undefined ? undefined : paise(toHas) + back(to);
  const short = fromNow !== undefined && cents > fromNow;

  const missing = !from
    ? "Choose who the cash is from."
    : !to || to === from
      ? "Choose who gets the cash."
      : value <= 0
        ? "Enter the amount."
        : short
          ? `${find(from)?.label} has only ${formatINR((fromNow ?? 0) / 100)}.`
          : !date
            ? "Choose the date."
            : date > today
              ? "The date can't be after today."
              : null;

  const kind = !to ? "Cash" : to === OFFICE ? "Submit to the office" : to.startsWith("bank:") ? "Deposit in the bank" : from === OFFICE || from === ADMIN_CASH ? "Give cash" : "Hand over cash";

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const input = { date, from, to, amount: value, note: note.trim() || undefined };
    const result = initial ? await updateCashHandoverAction(initial.id, input) : await addCashHandoverAction(input);
    setSaving(false);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    toast(initial ? "Saved the changes" : `Saved: ${formatINR(value)} from ${find(from)?.label} to ${find(to)?.label}`);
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
      {canRecordAny && !initial && (
        <Segmented
          label="Give or take back"
          value={from === OFFICE || from === ADMIN_CASH || from.startsWith("bank:") ? "give" : "take"}
          onChange={(v) => {
            if (v === "give") {
              const person = from !== OFFICE && from !== ADMIN_CASH ? from : to;
              setFrom(OFFICE);
              setTo(person && person !== OFFICE ? person : "");
            } else {
              const person = to && to !== OFFICE && !to.startsWith("bank:") ? to : "";
              setFrom(person || "");
              setTo(OFFICE);
            }
          }}
          options={[
            { value: "give", label: "Give cash" },
            { value: "take", label: "Take back / submit" },
          ]}
        />
      )}

      <section className="surface space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
          <Field label="From" htmlFor={`${id}-from`}>
            {fromChoices.length > 1 ? (
              <Select
                id={`${id}-from`}
                label="From"
                value={from}
                onChange={(v) => {
                  setFrom(v);
                  if (v === to) setTo("");
                }}
                options={[{ value: "", label: "Choose…" }, ...fromChoices.map((o) => ({ value: o.value, label: o.has === undefined ? o.label : `${o.label} · has ${formatINR(o.has)}` }))]}
              />
            ) : (
              <p id={`${id}-from`} className={cn(inputClass, "flex items-center")}>
                {find(from)?.label ?? "Your cash"}
              </p>
            )}
          </Field>
          {canRecordAny ? (
            <button
              type="button"
              aria-label="Swap from and to"
              onClick={() => {
                if (!to || !fromChoices.some((o) => o.value === to)) return;
                setFrom(to);
                setTo(from);
              }}
              className="mx-auto grid size-11 place-items-center rounded-full border border-hairline bg-card text-ink-secondary hover:text-ink"
            >
              <ArrowUpDown size={18} aria-hidden className="sm:rotate-90" />
            </button>
          ) : (
            <ArrowDown size={18} aria-hidden className="mx-auto text-ink-tertiary" />
          )}
          <Field label="To" htmlFor={`${id}-to`}>
            <Select
              id={`${id}-to`}
              label="To"
              value={to}
              onChange={setTo}
              options={[{ value: "", label: "Choose…" }, ...toChoices.map((o) => ({ value: o.value, label: o.has === undefined ? o.label : `${o.label} · has ${formatINR(o.has)}` }))]}
            />
          </Field>
        </div>

        <Field label="Amount" htmlFor={`${id}-amount`}>
          <AffixInput
            id={`${id}-amount`}
            prefix="₹"
            inputMode="decimal"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
            className="h-16 text-[28px] font-semibold tracking-[-0.4px]"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Date" value={date} onChange={setDate} />
          </Field>
          <Field label="Note (optional)" htmlFor={`${id}-note`}>
            <input id={`${id}-note`} className={inputClass} placeholder="e.g. Diesel and wage for the Palasa trip" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </section>

      {from && to && from !== to && (
        <section className="surface p-5" aria-live="polite">
          <p className="mb-3 text-[13px] font-medium text-ink-secondary">After this</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Side label="Gives" who={find(from)} now={fromNow} change={-cents} />
            <Side label="Gets" who={find(to)} now={toNow} change={cents} />
          </div>
        </section>
      )}

      <SubmitBar label={initial ? "Save changes" : kind} disabled={Boolean(missing) || saving} hint={missing} summary={{ label: "Amount", value: formatINR(value) }} onSubmit={save} />
    </form>
  );
}
