import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DetailList, ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getDrivers } from "@/lib/data";
import { formatBalance, formatDate, formatINR, formatNumber, formatShortDate, todayISO } from "@/lib/format";
import { OwnerPage } from "@/components/auth/owner-only";

export const metadata: Metadata = { title: "Drivers" };

function DriversPageContent() {
  return (
    <>
      <PageHeader
        title="Drivers"
        subtitle="Our drivers' cash and trips, and each rent vehicle's trips with the freight per bag"
        actions={<ExportMenu title={"Drivers"} />}
      />
      <RoleGuard roles={["owner", "office"]}>
        <Suspense fallback={<ListSkeleton />}>
          <Drivers />
        </Suspense>
      </RoleGuard>
    </>
  );
}

type TripRow = Awaited<ReturnType<typeof getDrivers>>["own"][number]["trips"][number];

/**
 * Ledger of one driver's own trips, never another driver's: bill no, vehicle no, party name and unload destination
 * each their own column, and for a rented vehicle the freight per bag and the trip's freight besides.
 */
function TripTable({ trips, rent, empty }: { trips: TripRow[]; rent?: boolean; empty: string }) {
  return (
    <DataTable
      rows={trips}
      empty={empty}
      rowKey={(t) => t.saleId}
      rowHref={(t) => `/sales/${t.saleId}`}
      mobile={(t) => ({
        title: t.partyName,
        subtitle: [formatShortDate(t.date), t.billNo ? `Bill #${t.billNo}` : "Sale request", t.vehicleNo, rent && t.freightPerBag ? `@ ${formatINR(t.freightPerBag)}/bag` : undefined].filter(Boolean).join(" · "),
        value: rent ? formatINR(t.freight) : t.destination,
      })}
      columns={[
        { key: "date", header: "Date", cell: (t) => formatDate(t.date), className: "whitespace-nowrap text-ink-secondary" },
        { key: "bill", header: "Bill No", cell: (t) => (t.billNo ? `#${t.billNo}` : "Request") },
        { key: "vehicle", header: "Vehicle No", cell: (t) => t.vehicleNo ?? "—" },
        { key: "party", header: "Party name", cell: (t) => t.partyName },
        { key: "destination", header: "Unload destination", cell: (t) => t.destination ?? "—", className: "text-ink-secondary" },
        { key: "bags", header: "Bags", align: "right" as const, cell: (t) => formatNumber(t.bags) },
        ...(rent
          ? [
              { key: "rate", header: "Freight / bag", align: "right" as const, cell: (t: TripRow) => (t.freightPerBag ? formatINR(t.freightPerBag) : "—") },
              { key: "freight", header: "Freight", align: "right" as const, cell: (t: TripRow) => formatINR(t.freight) },
            ]
          : []),
        { key: "costs", header: "Vehicle costs", align: "right" as const, cell: (t) => (t.costs ? formatINR(t.costs) : "—") },
      ]}
    />
  );
}

const signed = (n: number) => (n >= 0 ? `+ ${formatINR(n)}` : `− ${formatINR(-n)}`);

async function Drivers() {
  const { own, rented, unassignedRentDrivers } = await getDrivers();
  const thisMonth = todayISO().slice(0, 7);
  return (
    <div className="space-y-6">
      {own.map((d) => (
        <section key={d.id} className="space-y-3">
          <div className="grid gap-4 lg:grid-cols-3">
            <SectionCard title={d.name} className="lg:col-span-1">
              <p className="-mt-2 text-[13px] text-ink-secondary">{d.vehicle ? `Drives ${d.vehicle.number}` : "No fixed vehicle"}</p>
              <p className="mt-3 text-[13px] text-ink-secondary">Cash with the driver now</p>
              <p className="text-[34px] font-semibold leading-[41px] tracking-[-0.4px] tabular-nums text-ink">{formatINR(d.withDriver)}</p>
              <DetailList
                className="mt-3"
                items={[
                  { label: "Given this month", value: formatINR(d.advances) },
                  { label: "Spent (diesel, batta…)", value: formatINR(d.spent) },
                  { label: "Returned", value: formatINR(d.returned) },
                  { label: "Loan balance", value: d.loanBalance ? <span className="text-warning">{formatINR(d.loanBalance)}</span> : "None" },
                  { label: "Trips this month", value: d.trips.filter((t) => t.date.startsWith(thisMonth)).length },
                  { label: "Trips in all", value: d.trips.length },
                ]}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <ButtonLink href={`/money/cash/${d.id}`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
                  Cash book
                </ButtonLink>
                <ButtonLink href={`/people/${d.id}`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
                  Profile
                </ButtonLink>
              </div>
            </SectionCard>
            <div className="lg:col-span-2">
              <DataTable
                rows={[...d.entries].reverse().slice(0, 20)}
                rowKey={(e) => `${e.date}-${e.description}-${e.amount}`}
                mobile={(e) => ({ title: e.description, subtitle: formatShortDate(e.date), value: <span className={e.amount > 0 ? "text-good" : undefined}>{signed(e.amount)}</span> })}
                columns={[
                  { key: "date", header: "Date", cell: (e) => formatDate(e.date), className: "whitespace-nowrap text-ink-secondary" },
                  { key: "what", header: "Entry", cell: (e) => e.description },
                  { key: "amount", header: "Amount", align: "right", cell: (e) => <span className={e.amount > 0 ? "text-good" : undefined}>{signed(e.amount)}</span> },
                ]}
              />
            </div>
          </div>
          <SectionCard title={`${d.name}'s trips`} action={<span className="text-[13px] text-ink-secondary">{d.trips.length} in all</span>}>
            <TripTable trips={d.trips} empty="No trips yet. A FOR sale with this driver on it counts as a trip." />
          </SectionCard>
        </section>
      ))}

      <h2 className="pt-2 text-[22px] font-semibold tracking-[-0.3px] text-ink">Rent vehicles</h2>
      {rented.length === 0 && <p className="text-[15px] text-ink-secondary">No rented vehicles in Fleet yet.</p>}
      {rented.map((r) => {
        const freight = r.trips.reduce((n, t) => n + t.freight, 0);
        const bags = r.trips.reduce((n, t) => n + t.bags, 0);
        return (
          <SectionCard
            key={r.id}
            title={`${r.vehicle.number} · ${r.name}`}
            action={
              r.partyId ? (
                <div className="flex items-center gap-3 text-right">
                  <div className="text-[14px] font-medium tabular-nums text-ink">
                    {formatBalance(r.balance)}
                    <span className="block text-[11.5px] font-normal text-ink-secondary">{r.balance < 0 ? "we owe" : "settled"}</span>
                  </div>
                  <ButtonLink href={`/parties/${r.partyId}`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
                    Account
                  </ButtonLink>
                </div>
              ) : undefined
            }
          >
            <p className="-mt-2 mb-2 text-[13px] text-ink-secondary">
              {[r.vehicle.rentDriver ? `Driver ${r.vehicle.rentDriver.name}` : "No driver saved", `${r.trips.length} ${r.trips.length === 1 ? "trip" : "trips"}`, `${formatNumber(bags)} bags`, `${formatINR(freight)} freight`].join(" · ")}
              {!r.partyId && " · no owner party set, so the freight is not on an account yet (set the owner in Fleet)"}
            </p>
            <TripTable trips={r.trips} rent empty="No trips yet. A Rent sale on this vehicle counts as a trip." />
          </SectionCard>
        );
      })}
      {unassignedRentDrivers.length > 0 && (
        <SectionCard
          title={`Saved rent drivers (${unassignedRentDrivers.length})`}
          action={
            <ButtonLink href="/settings/lists" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Manage list
            </ButtonLink>
          }
        >
          <p className="mb-3 text-[13px] text-ink-secondary">
            These rent drivers are saved in Settings › Lists and available to assign to any rented vehicle in Fleet:
          </p>
          <div className="flex flex-wrap gap-2">
            {unassignedRentDrivers.map((name) => (
              <span key={name} className="rounded-full border border-hairline bg-card-subtle px-3 py-1 text-[13px] text-ink">
                {name}
              </span>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}

export default function DriversPage() {
  return (
    <OwnerPage what="vehicles">
      <DriversPageContent />
    </OwnerPage>
  );
}
