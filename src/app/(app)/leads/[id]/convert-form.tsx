"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { typedMobile } from "@/lib/mobile";
import { isBuyer } from "@/lib/party-kinds";
import type { PartyType } from "@/lib/party-kinds";
import { convertLeadAction } from "../actions";

export function ConvertLeadForm({
  leadId,
  name: initialName,
  place: initialPlace,
  mobile: initialMobile,
  kind: initialKind,
  kinds,
  staff,
}: {
  leadId: string;
  name: string;
  place?: string;
  mobile?: string;
  kind?: string;
  kinds: PartyType[];
  staff: { id: string; name: string }[];
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(initialName);
  const [place, setPlace] = useState(initialPlace ?? "");
  const [mobile, setMobile] = useState(initialMobile ?? "");
  const [kind, setKind] = useState(initialKind && kinds.some((k) => k.value === initialKind) ? initialKind : (kinds[0]?.value ?? "customer"));
  const [creditLimit, setCreditLimit] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [saving, setSaving] = useState(false);

  const sellsToThem = isBuyer(kind);
  const mobileError = mobile && !/^\d{10}$/.test(mobile) ? "Enter a 10-digit mobile number." : null;
  const missing = !name.trim() ? "Enter the party name." : sellsToThem && !creditLimit ? "Set a credit limit (0 for cash only)." : mobileError;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const result = await convertLeadAction(leadId, {
      kind,
      name,
      place,
      mobile,
      creditLimit: sellsToThem ? parseFloat(creditLimit) || 0 : null,
      assignedTo,
    });
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast(`${name.trim()} added as a party`);
    router.push(`/parties/${result.partyId}`);
    router.refresh();
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Field label="Party type" htmlFor={`${id}-kind`}>
        <Select id={`${id}-kind`} label="Party type" value={kind} onChange={setKind} options={kinds} />
      </Field>
      <Field label="Party name" htmlFor={`${id}-name`}>
        <input id={`${id}-name`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Place" htmlFor={`${id}-place`}>
          <input id={`${id}-place`} className={inputClass} value={place} onChange={(e) => setPlace(e.target.value)} />
        </Field>
        <Field label="Mobile number" htmlFor={`${id}-mobile`} error={mobileError}>
          <AffixInput id={`${id}-mobile`} prefix="+91" inputMode="numeric" maxLength={12} className="pl-14" value={mobile} onChange={(e) => setMobile(typedMobile(e.target.value))} />
        </Field>
      </div>
      {sellsToThem && (
        <Field label="Credit limit" htmlFor={`${id}-limit`} hint="Sales above this need the owner's approval">
          <AffixInput id={`${id}-limit`} prefix="₹" inputMode="decimal" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
        </Field>
      )}
      {sellsToThem && staff.length > 0 && (
        <Field label="Staff in charge" htmlFor={`${id}-staff`}>
          <Select id={`${id}-staff`} label="Staff in charge" value={assignedTo} onChange={setAssignedTo} options={[{ value: "", label: "Office (no staff member)" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
        </Field>
      )}
      <SubmitBar label={saving ? "Converting…" : "Convert to party"} disabled={Boolean(missing) || saving} hint={missing} onSubmit={save} />
    </form>
  );
}
