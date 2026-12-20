"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { AttachFiles } from "@/components/forms/attach-files";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import type { Attachment, InsurancePolicy } from "@/lib/data/types";
import { addDaysISO } from "@/lib/format";
import { savePolicy, type PolicyInput } from "../records-actions";

const num = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);

export const kindOptions: { value: InsurancePolicy["kind"]; label: string }[] = [
  { value: "life", label: "Life" },
  { value: "health", label: "Health" },
  { value: "vehicle", label: "Vehicle" },
  { value: "property", label: "Property" },
  { value: "electronics", label: "Electronics & gadgets" },
  { value: "other", label: "Other" },
];

const frequencyOptions: { value: InsurancePolicy["frequency"]; label: string }[] = [
  { value: "yearly", label: "Every year" },
  { value: "half-yearly", label: "Every 6 months" },
  { value: "monthly", label: "Every month" },
  { value: "one-time", label: "Paid once" },
];

/**
 * Add insurance or Add warranty (or Edit, with a policy). `insurance`: a policy with a premium. `warranty`: something
 * bought (TV, fridge, laptop, AC) with the day its warranty ends, for the reminder (saved as kind "electronics").
 * With `policy` the form starts open and saves over it.
 */
export function PolicyForm({
  today,
  policy,
  onClose,
  mode = "insurance",
}: {
  today: string;
  policy?: InsurancePolicy;
  onClose?: () => void;
  mode?: "insurance" | "warranty";
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(Boolean(policy));
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<InsurancePolicy["kind"]>(policy?.kind ?? (mode === "warranty" ? "electronics" : "life"));
  const [scope, setScope] = useState<"personal" | "business">(policy?.scope ?? "personal");
  const [title, setTitle] = useState(policy?.title ?? "");
  const [insurer, setInsurer] = useState(policy?.insurer ?? "");
  const [policyNo, setPolicyNo] = useState(policy?.policyNo ?? "");
  const [premium, setPremium] = useState(policy?.premium ? String(policy.premium) : "");
  const [frequency, setFrequency] = useState<InsurancePolicy["frequency"]>(policy?.frequency ?? "yearly");
  const [nextDue, setNextDue] = useState(policy?.nextDue ?? addDaysISO(today, 365));
  const [cover, setCover] = useState(policy?.sumAssured ? String(policy.sumAssured) : "");
  const [boughtOn, setBoughtOn] = useState(policy?.boughtOn ?? today);
  const [endsOn, setEndsOn] = useState(policy?.endsOn ?? "");
  const [note, setNote] = useState(policy?.note ?? "");
  const [files, setFiles] = useState<Attachment[]>(policy?.files ?? []);

  const electronics = kind === "electronics";
  const once = electronics || frequency === "one-time";
  const missing = title.trim().length < 2
    ? electronics
      ? "Enter what you bought."
      : "Enter the policy name."
    : !once && !(num(premium) > 0)
      ? "Enter the premium."
      : !nextDue
        ? once
          ? "Enter when the warranty or insurance ends."
          : "Enter when the next premium is due."
        : null;

  function close() {
    setOpen(false);
    onClose?.();
  }

  function save() {
    if (missing || pending) return;
    const input: PolicyInput = {
      id: policy?.id,
      kind,
      title,
      insurer,
      policyNo,
      premium: num(premium),
      frequency: electronics ? "one-time" : frequency,
      nextDue,
      sumAssured: num(cover),
      boughtOn: electronics ? boughtOn : undefined,
      endsOn: !electronics && endsOn ? endsOn : undefined,
      scope,
      note,
      files,
    };
    startTransition(async () => {
      const result = await savePolicy(input);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast(policy ? `${title.trim()} saved` : `${title.trim()} added`);
      if (!policy) {
        setTitle("");
        setInsurer("");
        setPolicyNo("");
        setPremium("");
        setCover("");
        setNote("");
        setEndsOn("");
        setFiles([]);
      }
      close();
      router.refresh();
    });
  }

  if (!open)
    return (
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus size={18} strokeWidth={2.25} aria-hidden /> {mode === "warranty" ? "Add warranty" : "Add insurance"}
        </Button>
      </div>
    );

  return (
    <form
      className="surface mb-5 space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{policy ? `Edit ${policy.title}` : mode === "warranty" ? "Add warranty" : "Add insurance"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Warranties have their own tab, so the insurance form lists only policy types. */}
        {mode === "insurance" && (
          <Field label="Type" htmlFor={`${id}-kind`}>
            <Select id={`${id}-kind`} label="Type" value={kind} onChange={(v) => setKind(v as InsurancePolicy["kind"])} options={kindOptions.filter((k) => k.value !== "electronics")} />
          </Field>
        )}
        {/* Bottom of its row, beside the Type box; on its own row (warranties) it just sits there. */}
        <Segmented
          label="For"
          className="self-end"
          value={scope}
          onChange={setScope}
          options={[
            { value: "personal", label: "Personal" },
            { value: "business", label: "Business" },
          ]}
        />
      </div>

      {electronics ? (
        <>
          <Field label="What you bought" htmlFor={`${id}-title`}>
            <input id={`${id}-title`} className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Samsung 55-inch TV, LG fridge, Dell laptop…" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Shop or brand" htmlFor={`${id}-insurer`} hint="Optional">
              <input id={`${id}-insurer`} className={inputClass} value={insurer} onChange={(e) => setInsurer(e.target.value)} maxLength={80} />
            </Field>
            <Field label="Serial or invoice no." htmlFor={`${id}-no`} hint="Optional">
              <input id={`${id}-no`} className={inputClass} value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} maxLength={60} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Bought on" htmlFor={`${id}-bought`}>
              <DatePicker id={`${id}-bought`} label="Bought on" value={boughtOn} onChange={setBoughtOn} max={today} />
            </Field>
            <Field label="Price" htmlFor={`${id}-cover`} hint="Optional">
              <AffixInput id={`${id}-cover`} prefix="₹" inputMode="decimal" placeholder="0" value={cover} onChange={(e) => setCover(e.target.value)} />
            </Field>
            <Field label="Insurance paid" htmlFor={`${id}-premium`} hint="Optional, 0 for a warranty">
              <AffixInput id={`${id}-premium`} prefix="₹" inputMode="decimal" placeholder="0" value={premium} onChange={(e) => setPremium(e.target.value)} />
            </Field>
          </div>
          <Field label="Warranty or insurance ends on" htmlFor={`${id}-due`} hint="You get a reminder a month before">
            <DatePicker id={`${id}-due`} label="Warranty or insurance ends on" value={nextDue} onChange={setNextDue} />
          </Field>
        </>
      ) : (
        <>
          <Field label="Policy name" htmlFor={`${id}-title`}>
            <input id={`${id}-title`} className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="LIC Jeevan Anand, Star Health family…" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Insurance company" htmlFor={`${id}-insurer`} hint="Optional">
              <input id={`${id}-insurer`} className={inputClass} value={insurer} onChange={(e) => setInsurer(e.target.value)} maxLength={80} />
            </Field>
            <Field label="Policy no." htmlFor={`${id}-no`} hint="Optional">
              <input id={`${id}-no`} className={inputClass} value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} maxLength={60} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Premium" htmlFor={`${id}-premium`}>
              <AffixInput id={`${id}-premium`} prefix="₹" inputMode="decimal" placeholder="0" value={premium} onChange={(e) => setPremium(e.target.value)} />
            </Field>
            <Field label="Paid" htmlFor={`${id}-freq`}>
              <Select id={`${id}-freq`} label="Paid" value={frequency} onChange={(v) => setFrequency(v as InsurancePolicy["frequency"])} options={frequencyOptions} />
            </Field>
            <Field label="Cover" htmlFor={`${id}-cover`} hint="Optional">
              <AffixInput id={`${id}-cover`} prefix="₹" inputMode="decimal" placeholder="0" value={cover} onChange={(e) => setCover(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={once ? "Cover ends on" : "Next premium due"} htmlFor={`${id}-due`} hint={once ? "Reminder a month before" : "Reminder a week before"}>
              <DatePicker id={`${id}-due`} label={once ? "Cover ends on" : "Next premium due"} value={nextDue} onChange={setNextDue} />
            </Field>
            {!once && (
              <Field label="Policy ends on" htmlFor={`${id}-ends`} hint="Optional">
                <DatePicker id={`${id}-ends`} label="Policy ends on" value={endsOn} onChange={setEndsOn} clearable />
              </Field>
            )}
          </div>
        </>
      )}

      <Field label="Note" htmlFor={`${id}-note`} hint="Optional">
        <input id={`${id}-note`} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Agent's name, where the papers are kept…" />
      </Field>

      <AttachFiles
        label={electronics ? "Warranty card and bill" : "Policy documents"}
        hint="Optional: a PDF or photo, up to 4 MB each. Change them any time with Edit."
        value={files}
        onChange={setFiles}
      />

      {missing && <p className="text-[13px] text-ink-secondary">{missing}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="plain" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={Boolean(missing) || pending}>
          {pending ? "Saving…" : policy ? "Save changes" : "Save"}
        </Button>
      </div>
    </form>
  );
}

/** Edit, opened by ?edit=<id> from a row's pencil; closing goes back to the plain list. */
export function EditPolicy({ today, policy, mode = "insurance" }: { today: string; policy: InsurancePolicy; mode?: "insurance" | "warranty" }) {
  const router = useRouter();
  return (
    <PolicyForm
      key={policy.id}
      today={today}
      policy={policy}
      mode={mode}
      onClose={() => router.replace(mode === "warranty" ? "/personal/warranties" : "/personal/insurance", { scroll: false })}
    />
  );
}
