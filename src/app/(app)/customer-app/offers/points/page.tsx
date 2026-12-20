import { Minus, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { RowActions } from "@/components/ui/row-actions";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getLoyaltyBalances, getLoyaltyEntries, getLoyaltySettings, getParties, type LoyaltyRow } from "@/lib/data";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { isBuyer, partyKindLabel } from "@/lib/party-kinds";
import { CustomerAppHeader } from "../../customer-app-header";
import { OffersPointsSwitch } from "../offers-points-switch";
import { deleteLoyaltyEntryAction } from "./actions";
import { LoyaltySettingsForm } from "./loyalty-settings-form";
import { PointsForm } from "./points-form";

export const metadata: Metadata = { title: "Loyalty points · Offers & points" };

/**
 * Customer app › Offers & points › Loyalty points (owner): how customers earn points and what a point is worth, giving or taking away
 * points by hand, each customer's points, and every change, newest first.
 */
export default function LoyaltyPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader />
      <RoleGuard roles={["owner"]}>
        <OffersPointsSwitch value="points" />
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Loyalty />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

async function Loyalty() {
  const [settings, balances, entries, parties] = await Promise.all([getLoyaltySettings(), getLoyaltyBalances(), getLoyaltyEntries(100), getParties()]);
  const pointsOf = new Map(balances.map((b) => [b.partyId, b.points]));
  const customers = parties
    .filter((p) => isBuyer(p.kind))
    .sort((a, b) => (pointsOf.get(b.id) ?? 0) - (pointsOf.get(a.id) ?? 0) || a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.name, place: p.place, points: pointsOf.get(p.id) ?? 0 }));
  const totalPoints = balances.reduce((s, b) => s + Math.max(0, b.points), 0);
  const worth = settings.pointValue ? totalPoints * settings.pointValue : undefined;
  const days = [...new Set(entries.map((e) => e.at.slice(0, 10)))].map((day) => ({ day, entries: entries.filter((e) => e.at.slice(0, 10) === day) }));

  return (
    <>
      <StatRow label="Loyalty points">
        <StatCard label="Points" value={settings.enabled ? "On" : "Off"} hint={settings.enabled ? `${settings.pointsPerOrder} for each order` : "orders earn none"} tone={settings.enabled ? "good" : "warning"} />
        <StatCard label="Customers with points" value={formatNumber(balances.filter((b) => b.points > 0).length)} />
        <StatCard label="Points held" value={formatNumber(totalPoints)} hint={worth !== undefined ? `worth ${formatINR(worth)}` : "set a point's worth to see ₹"} />
      </StatRow>

      <SectionCard title="Set up loyalty points">
        <LoyaltySettingsForm settings={settings} />
      </SectionCard>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <SectionCard title="Give or take away points">
          <PointsForm customers={customers} pointValue={settings.pointValue} />
        </SectionCard>
        <section className="surface overflow-hidden">
          <header className="border-b border-hairline px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-ink">Points by customer</h2>
          </header>
          {balances.length === 0 ? (
            <p className="px-5 py-8 text-center text-[14px] text-ink-secondary">No customer has points yet.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {balances.map((b) => (
                <li key={b.partyId} className="flex items-center gap-3 px-5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <Link href={`/parties/${b.partyId}`} className="font-semibold text-ink hover:underline">
                      {b.name}
                    </Link>
                    <p className="text-[13px] text-ink-secondary">{[partyKindLabel(b.kind), b.place].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-ink">{formatNumber(b.points)} pts</p>
                    {settings.pointValue ? <p className="text-[12px] text-ink-secondary">{formatINR(b.points * settings.pointValue)}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div>
        <section className="surface overflow-hidden">
          <header className="border-b border-hairline px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-ink">Every change of points</h2>
            <p className="text-[13px] text-ink-secondary">Earned on orders, offers, and what you gave or took away. The latest 100.</p>
          </header>
          {days.length === 0 ? (
            <p className="px-5 py-8 text-center text-[14px] text-ink-secondary">Nothing yet.</p>
          ) : (
            <ol>
              {days.map((d) => (
                <li key={d.day}>
                  <p className="bg-card-subtle px-5 py-1.5 text-[12.5px] font-semibold uppercase tracking-[0.4px] text-ink-secondary">{formatDate(d.day)}</p>
                  <ul className="divide-y divide-hairline">
                    {d.entries.map((e) => (
                      <Entry key={e.id} e={e} />
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}

function Entry({ e }: { e: LoyaltyRow }) {
  const up = e.points > 0;
  const Icon = up ? Plus : Minus;
  return (
    <li className="flex items-start gap-3 px-5 py-2.5">
      <span className={up ? "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-good-soft text-good" : "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-danger-soft text-danger"}>
        <Icon size={14} strokeWidth={2.2} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{e.partyName}</p>
        <p className="text-[13px] text-ink-secondary">{e.reason}</p>
      </div>
      <span className={up ? "shrink-0 font-semibold tabular-nums text-good" : "shrink-0 font-semibold tabular-nums text-danger"}>
        {up ? "+" : "−"}
        {formatNumber(Math.abs(e.points))}
      </span>
      <RowActions what={`${up ? "+" : "−"}${Math.abs(e.points)} points for ${e.partyName}`} onDelete={deleteLoyaltyEntryAction.bind(null, e.id)} />
    </li>
  );
}
