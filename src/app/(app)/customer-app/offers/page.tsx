import { BadgePercent, Gift, IndianRupee, PenLine, Percent, Plus, Star, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { RowActions } from "@/components/ui/row-actions";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getOffers, getParties, type OfferRow } from "@/lib/data";
import type { OfferKind } from "@/lib/data/types";
import { formatDate, formatNumber } from "@/lib/format";
import { offerStatusLabel, type OfferStatus } from "@/lib/offers";
import { partyKindPlural } from "@/lib/party-kinds";
import { CustomerAppHeader } from "../customer-app-header";
import { deleteOfferAction } from "./actions";
import { OfferShownSwitch } from "./offer-shown-switch";
import { OffersPointsSwitch } from "./offers-points-switch";

export const metadata: Metadata = { title: "Offers & points · Customer app" };

const statusTone: Record<OfferStatus, ChipTone> = { running: "good", upcoming: "accent", ended: "neutral", hidden: "neutral", used_up: "warning" };
const kindIcon: Record<OfferKind, LucideIcon> = { percent: Percent, amount: IndianRupee, free_item: Gift, points: Star, custom: PenLine };

/** One tap to start an offer of each kind. */
const starters: { kind: OfferKind; label: string; example: string }[] = [
  { kind: "percent", label: "% off", example: "5% off on Ramco cement" },
  { kind: "amount", label: "₹ off", example: "₹500 off orders of 100 bags" },
  { kind: "free_item", label: "Item free", example: "1 bag free on 50 bags" },
  { kind: "points", label: "Extra points", example: "50 extra loyalty points" },
  { kind: "custom", label: "Something else", example: "Free unloading this week" },
];

/** Customer app › Offers & points › Offers (owner): start an offer in one tap, and every offer by whether it is running. */
export default function OffersPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader
        actions={
          <ButtonLink href="/customer-app/offers/new" icon={Plus}>
            New offer
          </ButtonLink>
        }
      />
      <RoleGuard roles={["owner"]}>
        <OffersPointsSwitch value="offers" />
        <section className="surface p-5">
          <h2 className="text-[16px] font-semibold text-ink">Start a new offer</h2>
          <p className="text-[13px] text-ink-secondary">Pick what customers get. Then choose the products, the days and who it is for.</p>
          <ul className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {starters.map((s) => {
              const Icon = kindIcon[s.kind];
              return (
                <li key={s.kind}>
                  <Link
                    href={`/customer-app/offers/new?kind=${s.kind}`}
                    className="flex h-full flex-col gap-1.5 rounded-xl border border-hairline bg-card p-3.5 transition-colors hover:border-accent hover:bg-accent-soft/40"
                  >
                    <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
                      <Icon size={17} strokeWidth={2} aria-hidden />
                    </span>
                    <span className="text-[15px] font-semibold text-ink">{s.label}</span>
                    <span className="text-[12.5px] leading-snug text-ink-secondary">{s.example}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <Suspense fallback={<ListSkeleton rows={5} />}>
          <Offers />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

async function Offers() {
  const [offers, parties] = await Promise.all([getOffers(), getParties()]);
  const nameOf = (id: string) => parties.find((p) => p.id === id)?.name ?? "a customer";
  const byNewest = (a: OfferRow, b: OfferRow) => b.from.localeCompare(a.from);
  const groups: { title: string; hint: string; list: OfferRow[] }[] = [
    { title: "Running now", hint: "Customers see these today", list: offers.filter((o) => o.status === "running").sort(byNewest) },
    { title: "Starting later", hint: "Shown from their first day", list: offers.filter((o) => o.status === "upcoming").sort((a, b) => a.from.localeCompare(b.from)) },
    { title: "Ended, hidden or all used", hint: "Not shown to customers; edit one to run it again", list: offers.filter((o) => ["ended", "hidden", "used_up"].includes(o.status)).sort(byNewest) },
  ];

  if (offers.length === 0)
    return (
      <section className="surface px-5 py-10 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
          <BadgePercent size={22} aria-hidden />
        </span>
        <p className="mt-3 font-semibold text-ink">No offers yet</p>
        <p className="text-[14px] text-ink-secondary">Pick one above. Customers see it on their app from its first day.</p>
      </section>
    );

  return (
    <>
      {groups
        .filter((g) => g.list.length > 0)
        .map((g) => (
          <section key={g.title} className="surface overflow-hidden">
            <header className="flex items-baseline justify-between gap-2 border-b border-hairline px-5 py-3">
              <h2 className="text-[15px] font-semibold text-ink">
                {g.title} <span className="font-normal text-ink-secondary">({g.list.length})</span>
              </h2>
              <p className="text-[12.5px] text-ink-secondary">{g.hint}</p>
            </header>
            <ul className="divide-y divide-hairline">
              {g.list.map((o) => (
                <OfferItem key={o.id} o={o} whoFor={whoFor(o, nameOf)} />
              ))}
            </ul>
          </section>
        ))}
    </>
  );
}

function whoFor(o: OfferRow, nameOf: (id: string) => string) {
  if (o.partyIds?.length) return o.partyIds.length <= 2 ? `Only ${o.partyIds.map(nameOf).join(", ")}` : `Only ${o.partyIds.length} chosen customers`;
  if (o.kinds?.length) return `Only ${o.kinds.map(partyKindPlural).join(", ")}`;
  return "Every customer";
}

/** One offer: what it gives in big type, its name, days and who for, its conditions and use, then show/hide, edit and delete. */
function OfferItem({ o, whoFor }: { o: OfferRow; whoFor: string }) {
  const Icon = kindIcon[o.kind];
  const used = o.maxUses ? `${formatNumber(o.used)} of ${formatNumber(o.maxUses)} used` : `Used ${formatNumber(o.used)} ${o.used === 1 ? "time" : "times"}`;
  const rules = [...o.conditions.slice(0, -1), o.perCustomer ? `${o.perCustomer} per customer` : "", used].filter(Boolean);
  return (
    <li className="flex flex-wrap items-start gap-3 px-5 py-3.5 sm:flex-nowrap">
      <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
        <Icon size={18} strokeWidth={2} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-ink">{o.title}</p>
          <Chip tone={statusTone[o.status]}>{offerStatusLabel[o.status]}</Chip>
        </div>
        {o.kind !== "custom" && <p className="text-[15px] font-bold text-accent">{o.text}</p>}
        {o.details && <p className={o.kind === "custom" ? "text-[14px] text-ink" : "text-[13px] text-ink-secondary"}>{o.details}</p>}
        <p className="mt-0.5 text-[13px] text-ink-secondary">
          {formatDate(o.from)}
          {o.to !== o.from && ` to ${formatDate(o.to)}`} · {whoFor}
        </p>
        <p className="text-[13px] text-ink-secondary">{rules.join(" · ")}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <OfferShownSwitch id={o.id} shown={o.shown} title={o.title} />
        <RowActions what={`Offer “${o.title}”`} editHref={`/customer-app/offers/${o.id}/edit`} onDelete={deleteOfferAction.bind(null, o.id)} />
      </div>
    </li>
  );
}
