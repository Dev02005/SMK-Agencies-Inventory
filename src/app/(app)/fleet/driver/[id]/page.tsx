import { Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FleetMap } from "@/app/(app)/fleet/map/fleet-map";
import { OwnerPage } from "@/components/auth/owner-only";
import { TripTable } from "@/components/fleet/drivers-panel";
import { BackLink, DetailList, ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getDrivers, getPartyLedger, getVehicle } from "@/lib/data";
import type { LedgerEntry } from "@/lib/data/types";
import { formatBalance, formatINR } from "@/lib/format";
import { LedgerView } from "@/app/(app)/parties/[id]/ledger-view";
import { DriverTabs } from "./driver-tabs";

export const metadata: Metadata = { title: "Driver" };

/** Fleet › Drivers › one driver: Profile, Trips and Map. Our driver by their id; a rented vehicle's driver by "rent-<vehicle id>". */
export default function DriverPage({ params }: PageProps<"/fleet/driver/[id]">) {
  return (
    <OwnerPage what="vehicles">
      <BackLink href="/fleet">Drivers</BackLink>
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Driver params={params} />
      </Suspense>
    </OwnerPage>
  );
}

const tel = (mobile?: string) =>
  mobile ? (
    <a href={`tel:+91${mobile}`} className="inline-flex items-center gap-1.5 text-link hover:underline">
      <Phone size={14} strokeWidth={1.75} aria-hidden />
      +91 {mobile}
    </a>
  ) : undefined;

async function Driver({ params }: { params: PageProps<"/fleet/driver/[id]">["params"] }) {
  const { id } = await params;
  const { own, rented } = await getDrivers();
  const rentId = id.startsWith("rent-") ? id.slice(5) : null;
  const ours = rentId ? undefined : own.find((d) => d.id === id);
  const rent = rentId ? rented.find((r) => r.id === rentId) : undefined;
  if (!ours && !rent) notFound();

  const vehicleId = ours?.vehicle?.id ?? rent?.vehicle.id;
  const vehicle = vehicleId ? await getVehicle(vehicleId) : undefined;
  const name = ours ? ours.name : rent!.vehicle.rentDriver?.name || rent!.name;
  const mobile = ours ? ours.mobile : rent!.vehicle.rentDriver?.mobile;
  const trips = ours ? ours.trips : rent!.trips;

  const profile = (
    <div className="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Profile">
        <DetailList
          items={[
            { label: "Name", value: name },
            { label: "Mobile", value: tel(mobile) },
            { label: "Driver of", value: ours ? "Our vehicle" : "Rented vehicle" },
            {
              label: "Vehicle",
              value: vehicle ? (
                <Link href={`/fleet/${vehicle.id}`} className="text-link hover:underline">
                  {vehicle.number}
                </Link>
              ) : (
                "No fixed vehicle"
              ),
            },
            ...(rent?.partyId
              ? [
                  {
                    label: "Vehicle owner",
                    value: (
                      <Link href={`/parties/${rent.partyId}`} className="text-link hover:underline">
                        {rent.name}
                      </Link>
                    ),
                  },
                ]
              : []),
            ...(ours ? [{ label: "In People", value: <Link href={`/people/${ours.id}`} className="text-link hover:underline">Open their profile</Link> }] : []),
          ]}
        />
      </SectionCard>
      {ours ? (
        <SectionCard title="Cash this month">
          <p className="text-[13px] text-ink-secondary">Cash with the driver now</p>
          <p className="text-[30px] font-semibold tabular-nums text-ink">{formatINR(ours.withDriver)}</p>
          <DetailList
            items={[
              { label: "Advances given", value: formatINR(ours.advances) },
              { label: "Spent", value: formatINR(ours.spent) },
              { label: "Returned", value: formatINR(ours.returned) },
              ...(ours.loanBalance > 0 ? [{ label: "Loan to repay", value: formatINR(ours.loanBalance) }] : []),
            ]}
          />
        </SectionCard>
      ) : (
        <SectionCard title="Freight account">
          <p className="text-[13px] text-ink-secondary">Balance with the vehicle owner</p>
          <p className="text-[30px] font-semibold tabular-nums text-ink">{formatBalance(rent!.balance)}</p>
          <p className="mt-1 text-[13px] text-ink-secondary">Each rented trip&apos;s freight goes on the owner&apos;s account.</p>
        </SectionCard>
      )}
    </div>
  );

  // A rented vehicle's trips as a ledger: the owner's account (each trip's freight in credit, payments in debit),
  // or, with no owner saved, the trips' freight running up.
  const ledger: LedgerEntry[] | undefined = rent ? (rent.partyId ? await getPartyLedger(rent.partyId) : freightLedger(trips)) : undefined;
  const tripsTab = ledger ? <LedgerView entries={ledger} partyName={[vehicle?.number, name].filter(Boolean).join(" ")} /> : <TripTable trips={trips} empty="No trips yet." />;

  const map = vehicle?.gps ? (
    <FleetMap vehicles={[{ id: vehicle.id, label: vehicle.number, ...vehicle.gps }]} route={[]} places={[]} />
  ) : (
    <div className="surface px-5 py-10 text-center">
      <p className="text-[15px] text-ink">No live location yet</p>
      <p className="mt-1 text-[13px] text-ink-secondary">
        {vehicle ? `Connect a GPS tracker to ${vehicle.number} to see where it is.` : "This driver has no fixed vehicle to follow."}
      </p>
    </div>
  );

  return (
    <>
      <PageHeader title={name} subtitle={[ours ? "Our driver" : "Rented vehicle's driver", vehicle?.number, mobile && `+91 ${mobile}`].filter(Boolean).join(" · ")} />
      <DriverTabs profile={profile} trips={tripsTab} map={map} tripCount={ledger ? ledger.length : trips.length} tripsLabel={ledger ? "Ledger" : "Trips"} />
    </>
  );
}

type Trip = Awaited<ReturnType<typeof getDrivers>>["rented"][number]["trips"][number];

/** A rented vehicle with no owner saved: each trip's freight owed, oldest first, the balance running in credit. */
function freightLedger(trips: Trip[]): LedgerEntry[] {
  let balance = 0;
  return [...trips]
    .filter((t) => t.freight > 0)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.billNo ?? 0) - (b.billNo ?? 0))
    .map((t) => {
      balance -= t.freight;
      return {
        date: t.date,
        kind: "freight" as const,
        ref: t.billNo ? `Freight, Bill ${t.billNo}` : "Freight, sale request",
        href: `/sales/${t.saleId}`,
        narration: [
          `${t.bags} bags × ₹${t.freightPerBag.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`,
          t.vehicleNo,
          `to ${t.partyName}${t.destination ? `, ${t.destination}` : ""}`,
          t.costs ? `vehicle costs ${formatINR(t.costs)} (ours)` : undefined,
        ]
          .filter(Boolean)
          .join(" · "),
        debit: 0,
        credit: t.freight,
        balance,
      };
    });
}
