import { BadgePercent, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { RowActions } from "@/components/ui/row-actions";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getOffers, getParties, type OfferRow } from "@/lib/data";
import { formatDate, formatNumber } from "@/lib/format";
import { offerStatusLabel, type OfferStatus } from "@/lib/offers";
import { partyKindPlural } from "@/lib/party-kinds";
import { CustomerAppHeader } from "../customer-app-header";
import { deleteOfferAction } from "./actions";
import { OfferShownSwitch } from "./offer-shown-switch";

export const metadata: Metadata = { title: "Offers · Customer app" };

const statusTone: Record<OfferStatus, ChipTone> = { running: "good", upcoming: "accent", ended: "neutral", hidden: "neutral", used_up: "warning" };

/** Customer app › Offers (owner): every offer, what it gives, for whom, from when to when, and how often it was used. */
export default function OffersPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px] space-y-4">
      <CustomerAppHeader
        actions={
          <ButtonLink href="/customer-app/offers/new" icon={Plus}>
            Add offer
          </ButtonLink>
        }
      />
      <RoleGuard roles={["owner"]}>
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
  const count = (s: OfferStatus) => offers.filter((o) => o.status === s).length;
  const order: OfferStatus[] = ["running", "upcoming", "used_up", "hidden", "ended"];
  const sorted = [...offers].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.from.localeCompare(a.from));

  return (
    <>
      <StatRow label="Offers">
        <StatCard label="Running now" value={String(count("running"))} hint="customers see these" tone="good" />
        <StatCard label="Starting later" value={String(count("upcoming"))} hint="shown from their first day" />
        <StatCard label="Used on orders" value={formatNumber(offers.reduce((s, o) => s + o.used, 0))} hint="orders not cancelled" />
        <StatCard label="Ended or hidden" value={String(count("ended") + count("hidden") + count("used_up"))} hint="not shown to customers" />
      </StatRow>
      <section className="surface overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Offers on the customer app</h2>
            <p className="text-[13px] text-ink-secondary">A discount, an item free, extra points or anything else, for the days you choose, for everyone or only some customers.</p>
          </div>
        </header>
        {sorted.length === 0 ? (
          <p className="px-5 py-10 text-center text-[14px] text-ink-secondary">No offers yet. Add one and customers see it on their app from its first day.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {sorted.map((o) => (
              <OfferItem key={o.id} o={o} whoFor={whoFor(o, nameOf)} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function whoFor(o: OfferRow, nameOf: (id: string) => string) {
  if (o.partyIds?.length) return o.partyIds.length <= 2 ? `Only ${o.partyIds.map(nameOf).join(", ")}` : `Only ${o.partyIds.length} chosen customers`;
  if (o.kinds?.length) return `Only ${o.kinds.map(partyKindPlural).join(", ")}`;
  return "Every customer";
}

/** One offer: name over its dates, what it gives, its conditions and limits, then show/hide, edit and delete. */
function OfferItem({ o, whoFor }: { o: OfferRow; whoFor: string }) {
  const limits = [
    o.maxUses ? `${formatNumber(o.used)} of ${formatNumber(o.maxUses)} used` : `Used ${formatNumber(o.used)} ${o.used === 1 ? "time" : "times"}`,
    o.perCustomer ? `${o.perCustomer} per customer` : "",
  ].filter(Boolean);
  return (
    <li className="flex flex-wrap items-start gap-3 px-5 py-3.5 sm:flex-nowrap">
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
        <BadgePercent size={17} strokeWidth={1.9} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-ink">{o.title}</p>
          <Chip tone={statusTone[o.status]}>{offerStatusLabel[o.status]}</Chip>
        </div>
        <p className="text-[13px] text-ink-secondary">
          {formatDate(o.from)} to {formatDate(o.to)} · {whoFor}
        </p>
        <p className="mt-1 text-[14px] font-medium text-ink">{o.text}</p>
        <p className="text-[13px] text-ink-secondary">{[...o.conditions.slice(0, -1), ...limits].join(" · ")}</p>
        {o.details && o.kind !== "custom" && <p className="mt-0.5 text-[13px] text-ink-secondary">{o.details}</p>}
        {o.kind === "custom" && o.details && <p className="mt-0.5 text-[13px] text-ink">{o.details}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <OfferShownSwitch id={o.id} shown={o.shown} title={o.title} />
        <RowActions what={`Offer “${o.title}”`} editHref={`/customer-app/offers/${o.id}/edit`} onDelete={deleteOfferAction.bind(null, o.id)} />
      </div>
    </li>
  );
}
