"use client";

import { Pencil, Plus } from "lucide-react";
import { AttachFiles } from "@/components/forms/attach-files";
import type { Attachment } from "@/lib/data/types";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/format";
import { addChit, editChit, recordInstalment, recordLifted, type ChitInput } from "../records-actions";

const num = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);

/** A chit as saved, to open it for editing (paidMonths: those paid before it was added, not the ones recorded since). */
export type ChitInitial = ChitInput & { id: string };

/** Add chit, which opens the form below it; with `chit`, the same form open for Edit. */
export function AddChit({ today, chit, onClose }: { today: string; chit?: ChitInitial; onClose?: () => void }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpenState] = useState(Boolean(chit));
  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (!next) onClose?.();
  };
  const [pending, startTransition] = useTransition();
  const [organiser, setOrganiser] = useState(chit?.organiser ?? "");
  const [chitNo, setChitNo] = useState(chit?.chitNo ?? "");
  const [scope, setScope] = useState<"personal" | "business">(chit?.scope ?? "personal");
  const [value, setValue] = useState(chit ? String(chit.totalValue) : "");
  const [months, setMonths] = useState(chit ? String(chit.months) : "");
  const [instalment, setInstalment] = useState(chit ? String(chit.instalment) : "");
  const [startDate, setStartDate] = useState(chit?.startDate ?? today);
  const [paidMonths, setPaidMonths] = useState(chit?.paidMonths ? String(chit.paidMonths) : "");
  const [paidBefore, setPaidBefore] = useState(chit?.paidBefore != null ? String(chit.paidBefore) : "");
  const [files, setFiles] = useState<Attachment[]>(chit?.files ?? []);

  const monthCount = parseInt(months, 10) || 0;
  // Until it is typed, the instalment is the chit value spread evenly over the months.
  const evenInstalment = monthCount > 0 && num(value) > 0 ? Math.round(num(value) / monthCount) : 0;
  const instalmentValue = instalment.trim() ? num(instalment) : evenInstalment;
  const alreadyPaid = parseInt(paidMonths, 10) || 0;
  const missing = !organiser.trim()
    ? "Enter the chit company."
    : !(num(value) > 0)
      ? "Enter the chit value."
      : !(monthCount > 0)
        ? "Enter the months."
        : !(instalmentValue > 0)
          ? "Enter the monthly instalment."
          : alreadyPaid > monthCount
            ? "Instalments already paid can't be more than the months."
            : null;

  function save() {
    if (missing || pending) return;
    startTransition(async () => {
      const input: ChitInput = {
        organiser,
        chitNo,
        scope,
        totalValue: num(value),
        months: monthCount,
        instalment: instalmentValue,
        startDate,
        paidMonths: alreadyPaid,
        paidBefore: paidBefore.trim() ? num(paidBefore) : null,
        files,
      };
      const result = chit ? await editChit(chit.id, input) : await addChit(input);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast(chit ? `${organiser.trim()} chit saved` : `${organiser.trim()} chit added`);
      setOpen(false);
      setFiles([]);
      setOrganiser("");
      setChitNo("");
      setValue("");
      setMonths("");
      setInstalment("");
      setPaidMonths("");
      setPaidBefore("");
      router.refresh();
    });
  }

  return (
    <div className="mb-4 space-y-4">
      <div className="flex items-center justify-end gap-3">
        {!open && (
          <Button onClick={() => setOpen(true)}>
            <Plus size={18} strokeWidth={2.25} aria-hidden /> Add chit
          </Button>
        )}
      </div>
      {open && (
        <form
          className="surface space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{chit ? `Edit ${chit.organiser} chit` : "Add chit"}</h2>
          <Segmented
            label="Chit for"
            value={scope}
            onChange={setScope}
            options={[
              { value: "personal", label: "Personal" },
              { value: "business", label: "Business" },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Chit company" htmlFor={`${id}-org`}>
              <input id={`${id}-org`} className={inputClass} value={organiser} onChange={(e) => setOrganiser(e.target.value)} maxLength={60} autoCapitalize="words" autoFocus />
            </Field>
            <Field label="Chit no." htmlFor={`${id}-no`} hint="Optional">
              <input id={`${id}-no`} className={inputClass} value={chitNo} onChange={(e) => setChitNo(e.target.value)} maxLength={30} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Chit value" htmlFor={`${id}-value`}>
              <AffixInput id={`${id}-value`} prefix="₹" inputMode="decimal" placeholder="0" value={value} onChange={(e) => setValue(e.target.value)} />
            </Field>
            <Field label="Months" htmlFor={`${id}-months`}>
              <AffixInput id={`${id}-months`} inputMode="numeric" placeholder="0" suffix="months" value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, "").slice(0, 3))} />
            </Field>
            <Field label="Monthly instalment" htmlFor={`${id}-inst`} hint={evenInstalment && !instalment.trim() ? "Value ÷ months; change it if it differs" : undefined}>
              <AffixInput
                id={`${id}-inst`}
                prefix="₹"
                inputMode="decimal"
                placeholder={evenInstalment ? String(evenInstalment) : "0"}
                value={instalment}
                onChange={(e) => setInstalment(e.target.value)}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="First instalment on" htmlFor={`${id}-start`} hint={`Due on day ${Number(startDate.slice(8, 10))} of every month`}>
              <DatePicker id={`${id}-start`} label="First instalment on" value={startDate} onChange={setStartDate} />
            </Field>
            <Field label="Instalments already paid" htmlFor={`${id}-paid`} hint="If it started before you added it">
              <AffixInput id={`${id}-paid`} inputMode="numeric" placeholder="0" value={paidMonths} onChange={(e) => setPaidMonths(e.target.value.replace(/\D/g, "").slice(0, 3))} />
            </Field>
            {alreadyPaid > 0 && (
              <Field label="Paid on those so far" htmlFor={`${id}-before`} hint={`Leave empty for ${formatINR(alreadyPaid * instalmentValue)}`}>
                <AffixInput id={`${id}-before`} prefix="₹" inputMode="decimal" placeholder={String(alreadyPaid * instalmentValue)} value={paidBefore} onChange={(e) => setPaidBefore(e.target.value)} />
              </Field>
            )}
          </div>
          <AttachFiles label="Chit papers" hint="Optional: the agreement or receipts, a PDF or photo up to 4 MB each. Change them any time with Edit." value={files} onChange={setFiles} />
          {missing && <p className="text-[13px] text-ink-secondary">{missing}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="plain" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={Boolean(missing) || pending}>
              {pending ? "Saving…" : chit ? "Save changes" : "Save chit"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/** Edit, opened by ?edit=<id> from a chit's pencil; closing goes back to the plain list. */
export function EditChit({ today, chit }: { today: string; chit: ChitInitial }) {
  const router = useRouter();
  return <AddChit key={chit.id} today={today} chit={chit} onClose={() => router.replace("/personal/chits", { scroll: false })} />;
}

/** The pencil on a chit card. */
export function EditChitLink({ id, what }: { id: string; what: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={`Edit ${what}`}
      title={`Edit ${what}`}
      onClick={() => router.push(`/personal/chits?edit=${id}`, { scroll: true })}
      className="grid size-8 cursor-pointer place-items-center rounded-lg text-stone-500 hover:text-accent"
    >
      <Pencil size={16} strokeWidth={1.9} aria-hidden />
    </button>
  );
}

/** The next instalment on a chit: the day paid and the amount (less than the full instalment once the dividend is off). */
export function RecordInstalment({ id, month, months, instalment, today }: { id: string; month: number; months: number; instalment: number; today: string }) {
  const fieldId = useId();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState(String(instalment));
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button variant="secondary" className="mt-4 w-full" onClick={() => setOpen(true)}>
        Record instalment
      </Button>
    );
  }
  return (
    <form
      className="mt-4 space-y-3 rounded-2xl bg-card-subtle p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!(num(amount) > 0) || pending) return;
        startTransition(async () => {
          const result = await recordInstalment(id, { date, amount: num(amount) });
          if (!result.ok) {
            toast(result.problem, "error");
            return;
          }
          toast(`Instalment ${month} of ${months} recorded: ${formatINR(num(amount))}`);
          setOpen(false);
          router.refresh();
        });
      }}
    >
      <p className="text-[15px] font-semibold text-ink">
        Instalment {month} of {months}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Paid on" htmlFor={`${fieldId}-date`}>
          <DatePicker id={`${fieldId}-date`} label="Paid on" value={date} onChange={setDate} />
        </Field>
        <Field label="Amount paid" htmlFor={`${fieldId}-amount`} hint="Less than the full instalment when the dividend is taken off">
          <AffixInput id={`${fieldId}-amount`} prefix="₹" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="plain" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={!(num(amount) > 0) || pending}>
          {pending ? "Saving…" : "Save instalment"}
        </Button>
      </div>
    </form>
  );
}

/** The month the chit was lifted (taken in the auction or draw) and what was received. */
export function RecordLifted({ id, months, paidMonths, today }: { id: string; months: number; paidMonths: number; today: string }) {
  const fieldId = useId();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(String(Math.max(1, paidMonths)));
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [pending, startTransition] = useTransition();
  const monthNo = parseInt(month, 10) || 0;
  const ready = monthNo >= 1 && monthNo <= months && num(amount) > 0;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 w-full text-center text-[14px] font-medium text-link hover:underline">
        Mark lifted
      </button>
    );
  }
  return (
    <form
      className="mt-3 space-y-3 rounded-2xl bg-card-subtle p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || pending) return;
        startTransition(async () => {
          const result = await recordLifted(id, { month: monthNo, amount: num(amount), date });
          if (!result.ok) {
            toast(result.problem, "error");
            return;
          }
          toast(`Lifted in month ${monthNo}: ${formatINR(num(amount))}`);
          setOpen(false);
          router.refresh();
        });
      }}
    >
      <p className="text-[15px] font-semibold text-ink">Chit lifted</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Month" htmlFor={`${fieldId}-month`}>
          <AffixInput id={`${fieldId}-month`} inputMode="numeric" value={month} onChange={(e) => setMonth(e.target.value.replace(/\D/g, "").slice(0, 3))} suffix={`of ${months}`} />
        </Field>
        <Field label="Amount received" htmlFor={`${fieldId}-amount`}>
          <AffixInput id={`${fieldId}-amount`} prefix="₹" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Lifted on" htmlFor={`${fieldId}-date`}>
          <DatePicker id={`${fieldId}-date`} label="Lifted on" value={date} onChange={setDate} />
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="plain" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready || pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
