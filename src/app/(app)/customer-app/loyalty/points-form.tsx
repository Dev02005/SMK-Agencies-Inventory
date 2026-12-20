"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { formatNumber } from "@/lib/format";
import { addLoyaltyPointsAction } from "./actions";

export type PointsCustomer = { id: string; name: string; place?: string; points: number };

/** Give a customer points (a gift, a scheme) or take them away when they use them, with the reason. */
export function PointsForm({ customers, pointValue }: { customers: PointsCustomer[]; pointValue?: number }) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [partyId, setPartyId] = useState("");
  const [mode, setMode] = useState<"give" | "take">("give");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const chosen = customers.find((c) => c.id === partyId);
  const n = Math.round(parseFloat(points));
  const valid = Number.isFinite(n) && n > 0;
  const after = chosen && valid ? chosen.points + (mode === "give" ? n : -n) : undefined;
  const missing = !chosen ? "Choose the customer." : !valid ? "Enter the points." : !reason.trim() ? "Say why." : after !== undefined && after < 0 ? `${chosen.name} has only ${chosen.points} points.` : null;
  const suggestions = mode === "give" ? ["Festival gift", "Scheme bonus", "Order placed by phone", "Correction"] : [pointValue ? "Used on bill" : "Used points", "Gift given", "Correction"];

  async function save() {
    if (missing || saving || !chosen) return;
    setSaving(true);
    const result = await addLoyaltyPointsAction(chosen.id, mode === "give" ? n : -n, reason);
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast(`${chosen.name}: ${mode === "give" ? "+" : "−"}${formatNumber(n)} points`);
    setPoints("");
    setReason("");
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
      <Segmented
        label="Give or take away"
        className="w-full max-w-[360px]"
        value={mode}
        onChange={setMode}
        options={[
          { value: "give", label: "Give points" },
          { value: "take", label: "Take away / used" },
        ]}
      />
      <Field label="Customer" htmlFor={`${id}-party`} hint={chosen ? `Has ${formatNumber(chosen.points)} points now` : undefined}>
        <Select
          id={`${id}-party`}
          label="Customer"
          placeholder="Choose the customer"
          value={partyId}
          onChange={setPartyId}
          options={customers.map((c) => ({ value: c.id, label: c.name, hint: [c.place, c.points ? `${formatNumber(c.points)} pts` : ""].filter(Boolean).join(" · ") }))}
          searchable
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Points" htmlFor={`${id}-points`} hint={valid && pointValue ? `Worth ₹${formatNumber(n * pointValue)}` : undefined}>
          <AffixInput id={`${id}-points`} suffix="pts" inputMode="numeric" placeholder="0" value={points} onChange={(e) => setPoints(e.target.value)} />
        </Field>
        <Field label="Why" htmlFor={`${id}-reason`}>
          <input id={`${id}-reason`} list={`${id}-reasons`} className={inputClass} maxLength={120} placeholder={`e.g. ${suggestions[0]}`} value={reason} onChange={(e) => setReason(e.target.value)} />
          <datalist id={`${id}-reasons`}>
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-secondary">{missing ?? (after !== undefined ? `Points after: ${formatNumber(after)}` : "")}</p>
        <Button type="submit" loading={saving} disabled={Boolean(missing) || saving}>
          {mode === "give" ? "Give points" : "Take away points"}
        </Button>
      </div>
    </form>
  );
}
