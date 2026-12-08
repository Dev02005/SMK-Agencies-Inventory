"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/filters";
import { Segmented } from "@/components/ui/segmented";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { isBuyer, type BuyerKind } from "@/lib/party-kinds";
import type { Party } from "@/lib/data/types";
import { createParty, editParty } from "../actions";

type Kind = BuyerKind | "company" | "lorry_owner";

/** New party, or (with `initial`) a party's details changed; a supplier keeps its kind. */
export function PartyForm({ staff, initial }: { staff: { id: string; name: string }[]; initial?: Party }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<Kind>((initial?.kind as Kind | undefined) ?? "customer");
  const [name, setName] = useState(initial?.name ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [mobile, setMobile] = useState(initial?.mobile ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [gstin, setGstin] = useState(initial?.gstin ?? "");
  const [creditLimit, setCreditLimit] = useState(initial?.creditLimit != null ? String(initial.creditLimit) : "");
  const [opening, setOpening] = useState(initial?.openingBalance ? String(Math.abs(initial.openingBalance)) : "");
  const [openingSide, setOpeningSide] = useState<"dr" | "cr">((initial?.openingBalance ?? 0) < 0 ? "cr" : "dr");
  const [assignedTo, setAssignedTo] = useState(initial?.assignedTo ?? "");
  // A supplier stays a supplier.
  const kindFixed = initial?.kind === "company" || initial?.kind === "lorry_owner";
  const [remarks, setRemarks] = useState("");

  const sellsToThem = isBuyer(kind);
  const mobileError = mobile && !/^\d{10}$/.test(mobile) ? "Enter a 10-digit mobile number." : null;
  const gstinError = gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin) ? "This doesn't look like a GSTIN." : null;
  const missing = !name.trim()
    ? "Enter the party name."
    : sellsToThem && !creditLimit
      ? "Set a credit limit (0 for cash only)."
      : mobileError || gstinError;

  function save() {
    if (missing || pending) return;
    const amount = parseFloat(opening) || 0;
    startTransition(async () => {
      const input = {
        kind,
        name,
        place,
        mobile,
        email,
        gstin,
        creditLimit: sellsToThem ? parseFloat(creditLimit) || 0 : null,
        openingBalance: openingSide === "dr" ? amount : -amount,
        assignedTo,
      };
      const result = initial ? await editParty(initial.id, input) : await createParty(input);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast(initial ? `${name.trim()} updated` : `${name.trim()} added`);
      router.refresh();
      router.push(`/parties/${result.id}`);
    });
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
        {!kindFixed && <FilterChips
          label="Party type"
          value={kind}
          onChange={setKind}
          options={[
            { value: "customer", label: "Customer" },
            { value: "sub_dealer", label: "Sub-dealer" },
            { value: "contractor", label: "Contractor" },
            { value: "builder", label: "Builder" },
            { value: "company", label: "Supplier" },
          ]}
        />}
        <Field label="Party name" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Village / town" htmlFor={`${id}-place`}>
          <input id={`${id}-place`} className={inputClass} value={place} onChange={(e) => setPlace(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile number" htmlFor={`${id}-mobile`} error={mobileError} hint="Used for calls and WhatsApp reminders">
            <AffixInput
              id={`${id}-mobile`}
              prefix="+91"
              inputMode="numeric"
              maxLength={10}
              className="pl-14"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <Field label="Email" htmlFor={`${id}-email`}>
            <input id={`${id}-email`} type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
        <Field label="GSTIN" htmlFor={`${id}-gstin`} error={gstinError}>
          <input
            id={`${id}-gstin`}
            className={cn(inputClass, "uppercase")}
            maxLength={15}
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase().trim())}
          />
        </Field>
      </section>

      <section className="surface space-y-4 p-5">
        {sellsToThem && (
          <Field label="Credit limit" htmlFor={`${id}-limit`} hint="Sales above this need the owner's approval">
            <AffixInput id={`${id}-limit`} prefix="₹" inputMode="decimal" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_140px] items-end gap-3">
          <Field label="Opening balance" htmlFor={`${id}-opening`}>
            <AffixInput id={`${id}-opening`} prefix="₹" inputMode="decimal" placeholder="0" value={opening} onChange={(e) => setOpening(e.target.value)} />
          </Field>
          <Segmented
            label="Opening balance side"
            value={openingSide}
            onChange={setOpeningSide}
            className="mb-1"
            options={[
              { value: "dr", label: "Dr" },
              { value: "cr", label: "Cr" },
            ]}
          />
        </div>
        <p className="-mt-2 text-[13px] text-ink-secondary">Dr = they owe us. Cr = we owe them.</p>
        {sellsToThem && (
          <Field label="Staff in charge" htmlFor={`${id}-staff`}>
            <Select
              id={`${id}-staff`}
              label="Staff in charge"
              value={assignedTo}
              onChange={setAssignedTo}
              options={[{ value: "", label: "Office (no staff member)" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]}
            />
          </Field>
        )}
        <Field label="Remarks" htmlFor={`${id}-remarks`}>
          <textarea id={`${id}-remarks`} rows={3} className={cn(inputClass, "h-auto py-3")} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </Field>
      </section>

      <SubmitBar label={pending ? "Saving…" : initial ? "Save changes" : "Save party"} disabled={Boolean(missing) || pending} hint={missing} onSubmit={save} />
    </form>
  );
}
