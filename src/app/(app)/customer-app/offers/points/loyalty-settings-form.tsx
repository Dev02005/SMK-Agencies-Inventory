"use client";

import { Calculator, Gift, IndianRupee, Megaphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AffixInput, inputClass } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { LoyaltySettings } from "@/lib/data/types";
import { formatINR, formatNumber } from "@/lib/format";
import { saveLoyaltySettingsAction } from "./actions";

const text = (n?: number) => (n === undefined ? "" : String(n));
const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
};

function Quick({ values, current, onPick, show }: { values: number[]; current?: number; onPick: (v: number) => void; show: (v: number) => string }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={current === v}
          onClick={() => onPick(v)}
          className={cn(
            "h-8 rounded-full border px-3 text-[13px] transition-colors",
            current === v ? "border-accent bg-accent-soft font-semibold text-accent" : "border-hairline bg-card text-ink-secondary hover:text-ink",
          )}
        >
          {show(v)}
        </button>
      ))}
    </span>
  );
}

function Block({ icon: Icon, title, children }: { icon: typeof Gift; title: string; children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border border-hairline p-4">
      <p className="flex items-center gap-2 text-[14.5px] font-semibold text-ink">
        <Icon size={16} className="text-accent" aria-hidden /> {title}
      </p>
      {children}
    </div>
  );
}

/**
 * How customers earn loyalty points and what they are worth, written as sentences with the numbers to fill in
 * (and quick choices), and a calculator that shows what an order would earn.
 */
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
  const [tryOrder, setTryOrder] = useState("50000");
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
    toast("Loyalty points saved");
    router.refresh();
  }

  const order = num(tryOrder) ?? 0;
  const earned = Math.max(0, Math.round((num(perOrder) ?? 0) + (byValue && num(every) ? Math.floor(order / (num(every) ?? 1)) * (num(perPoints) ?? 0) : 0)));
  const worth = num(pointValue) ? earned * (num(pointValue) ?? 0) : undefined;
  const small = "w-[110px] shrink-0";

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className={cn("rounded-xl border p-4", enabled ? "border-good/40 bg-good-soft/50" : "border-hairline bg-card-subtle")}>
        <Switch
          label={enabled ? "Loyalty points are ON" : "Loyalty points are OFF"}
          hint={enabled ? "Orders on the customer app earn points" : "No new points (points already earned stay)"}
          checked={enabled}
          onChange={setEnabled}
        />
      </div>

      <div className={cn("grid gap-4 lg:grid-cols-2", !enabled && "opacity-60")}>
        <Block icon={Gift} title="How customers earn">
          <div className="flex flex-wrap items-center gap-2 text-[14.5px] text-ink">
            Every order earns
            <AffixInput id={`${id}-order`} aria-label="Points for every order" className={small} suffix="pts" inputMode="numeric" value={perOrder} onChange={(e) => setPerOrder(e.target.value)} />
          </div>
          <Quick values={[0, 5, 10, 25, 50]} current={num(perOrder)} onPick={(v) => setPerOrder(String(v))} show={(v) => (v === 0 ? "None" : `${v} pts`)} />
          <div className="border-t border-hairline pt-3">
            <Switch label="Bigger orders earn more" hint={byValue ? "Points for every rupee amount ordered" : "Same points for every order"} checked={byValue} onChange={setByValue} />
          </div>
          {byValue && (
            <>
              <div className="flex flex-wrap items-center gap-2 text-[14.5px] text-ink">
                plus
                <AffixInput id={`${id}-pp`} aria-label="Points" className={small} suffix="pts" inputMode="numeric" value={perPoints} onChange={(e) => setPerPoints(e.target.value)} />
                for every
                <AffixInput id={`${id}-every`} aria-label="For every rupees" className="w-[130px] shrink-0" prefix="₹" inputMode="decimal" value={every} onChange={(e) => setEvery(e.target.value)} />
              </div>
              <Quick values={[500, 1000, 5000, 10000]} current={num(every)} onPick={(v) => setEvery(String(v))} show={(v) => `per ${formatINR(v)}`} />
            </>
          )}
        </Block>

        <Block icon={IndianRupee} title="What points are worth">
          <div className="flex flex-wrap items-center gap-2 text-[14.5px] text-ink">
            1 point =
            <AffixInput id={`${id}-value`} aria-label="One point is worth" className={small} prefix="₹" inputMode="decimal" placeholder="Not set" value={pointValue} onChange={(e) => setPointValue(e.target.value)} />
          </div>
          <Quick values={[0.25, 0.5, 1, 2]} current={num(pointValue)} onPick={(v) => setPointValue(String(v))} show={(v) => `₹${v}`} />
          <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3 text-[14.5px] text-ink">
            Customers can use points from
            <AffixInput id={`${id}-min`} aria-label="Fewest points to use at once" className={small} suffix="pts" inputMode="numeric" placeholder="Any" value={minRedeem} onChange={(e) => setMinRedeem(e.target.value)} />
          </div>
          <Quick values={[50, 100, 500, 1000]} current={num(minRedeem)} onPick={(v) => setMinRedeem(String(v))} show={(v) => `${formatNumber(v)} pts`} />
        </Block>
      </div>

      <Block icon={Megaphone} title="Message to customers (beside their points)">
        <input id={`${id}-note`} aria-label="Message to customers" className={inputClass} maxLength={200} placeholder="e.g. Call us to use your points on your next bill" value={note} onChange={(e) => setNote(e.target.value)} />
      </Block>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent-soft px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-[14.5px] text-ink">
          <Calculator size={16} className="text-accent" aria-hidden />
          {enabled ? (
            <>
              An order of
              <AffixInput id={`${id}-try`} aria-label="Try an order of" className="w-[130px] shrink-0" prefix="₹" inputMode="decimal" value={tryOrder} onChange={(e) => setTryOrder(e.target.value)} />
              {/* One piece, so the full stop sits right after the points in the wrapping row. */}
              <span>
                earns <span className="font-bold text-accent">{formatNumber(earned)} points</span>
                {worth !== undefined && <>, worth {formatINR(worth)}</>}.
              </span>
            </>
          ) : (
            "Points are off: orders earn nothing."
          )}
        </div>
        <Button type="submit" loading={saving} disabled={saving}>
          Save points settings
        </Button>
      </div>
    </form>
  );
}
