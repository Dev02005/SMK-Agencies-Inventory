"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import type { LoyaltySettings } from "@/lib/data/types";
import { saveLoyaltySettingsAction } from "./actions";

const text = (n?: number) => (n === undefined ? "" : String(n));
const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
};

/** How customers earn points on the customer app, what a point is worth, and the line shown beside their points. */
export function LoyaltySettingsForm({ settings }: { settings: LoyaltySettings }) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [perOrder, setPerOrder] = useState(text(settings.pointsPerOrder));
  const [byValue, setByValue] = useState(Boolean(settings.perAmount));
  const [perPoints, setPerPoints] = useState(text(settings.perAmount?.points ?? 1));
  const [every, setEvery] = useState(text(settings.perAmount?.every ?? 1000));
  const [pointValue, setPointValue] = useState(text(settings.pointValue));
  const [minRedeem, setMinRedeem] = useState(text(settings.minRedeem));
  const [note, setNote] = useState(settings.note ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const result = await saveLoyaltySettingsAction({
      enabled,
      pointsPerOrder: num(perOrder) ?? 0,
      perAmount: byValue ? { points: num(perPoints), every: num(every) } : null,
      pointValue: num(pointValue),
      minRedeem: num(minRedeem),
      note,
    });
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Loyalty points settings saved");
    router.refresh();
  }

  const example = (() => {
    const order = 50000;
    const pts = (num(perOrder) ?? 0) + (byValue && num(every) ? Math.floor(order / (num(every) ?? 1)) * (num(perPoints) ?? 0) : 0);
    return `An order of ₹50,000 earns ${Math.max(0, Math.round(pts))} points${num(pointValue) ? `, worth ₹${Math.round(Math.max(0, pts) * (num(pointValue) ?? 0))}` : ""}.`;
  })();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Switch label="Customers earn points" hint={enabled ? "Orders on the customer app earn points" : "Off: no new points (points already earned stay)"} checked={enabled} onChange={setEnabled} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Points for every order" htmlFor={`${id}-order`}>
          <AffixInput id={`${id}-order`} suffix="pts" inputMode="numeric" value={perOrder} onChange={(e) => setPerOrder(e.target.value)} />
        </Field>
        <Field label="One point is worth" htmlFor={`${id}-value`} hint="When a customer uses points">
          <AffixInput id={`${id}-value`} prefix="₹" inputMode="decimal" placeholder="Not set" value={pointValue} onChange={(e) => setPointValue(e.target.value)} />
        </Field>
      </div>
      <Switch label="Also earn by order value" hint={byValue ? "More points for bigger orders" : "Same points for every order"} checked={byValue} onChange={setByValue} />
      {byValue && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Points" htmlFor={`${id}-pp`}>
            <AffixInput id={`${id}-pp`} suffix="pts" inputMode="numeric" value={perPoints} onChange={(e) => setPerPoints(e.target.value)} />
          </Field>
          <Field label="For every" htmlFor={`${id}-every`}>
            <AffixInput id={`${id}-every`} prefix="₹" inputMode="decimal" value={every} onChange={(e) => setEvery(e.target.value)} />
          </Field>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fewest points to use at once" htmlFor={`${id}-min`}>
          <AffixInput id={`${id}-min`} suffix="pts" inputMode="numeric" placeholder="Any" value={minRedeem} onChange={(e) => setMinRedeem(e.target.value)} />
        </Field>
        <Field label="Line shown to customers" htmlFor={`${id}-note`}>
          <input id={`${id}-note`} className={inputClass} maxLength={200} placeholder="e.g. Call us to use your points on your next bill" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-secondary">{enabled ? example : "Points are off."}</p>
        <Button type="submit" loading={saving} disabled={saving}>
          Save settings
        </Button>
      </div>
    </form>
  );
}
