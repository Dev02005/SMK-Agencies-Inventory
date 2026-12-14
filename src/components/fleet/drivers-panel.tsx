import { ChevronRight, Truck } from "lucide-react";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { ButtonLink } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { getDrivers } from "@/lib/data";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";

type TripRow = Awaited<ReturnType<typeof getDrivers>>["own"][number]["trips"][number];

/**
 * Ledger of one driver's own trips, never another driver's: bill no, vehicle no, party name and unload destination
 * each their own column, and for a rented vehicle the freight per bag and the trip's freight besides.
 */
export function TripTable({ trips, rent, empty }: { trips: TripRow[]; rent?: boolean; empty: string }) {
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

/** Fleet › Drivers: the driver cards only (our drivers, then rented vehicle drivers); each opens the driver's own page. */
export async function DriversPanel() {
  const { own, rented, unassignedRentDrivers } = await getDrivers();
  return <DriverCards own={own} rented={rented} unassigned={unassignedRentDrivers} />;
}

type Drivers = Awaited<ReturnType<typeof getDrivers>>;

const trips = (n: number) => `${n} ${n === 1 ? "trip" : "trips"}`;

/** One driver card: the name first, the vehicle number beside it, then mobile and trips; opens the driver or vehicle. */
function DriverCard({ href, name, vehicle, line, tone }: { href: string; name: string; vehicle?: string; line: string; tone: "own" | "rented" }) {
  return (
    <li>
      <Link href={href} className="surface flex items-start gap-4 p-5 transition hover:shadow-raised">
        <span className={`grid size-12 shrink-0 place-items-center rounded-full ${tone === "own" ? "bg-accent-soft text-accent" : "bg-teal/10 text-teal"}`}>
          <Truck size={20} strokeWidth={1.9} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{name}</span>
            {vehicle && <Chip tone="neutral">{vehicle}</Chip>}
          </span>
          <span className="mt-0.5 block text-[13px] text-ink-secondary">{line}</span>
        </span>
        <ChevronRight size={18} strokeWidth={1.75} className="mt-1 text-ink-tertiary" aria-hidden />
      </Link>
    </li>
  );
}

export function DriverCards({ own, rented, unassigned }: { own: Drivers["own"]; rented: Drivers["rented"]; unassigned: string[] }) {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="flex items-baseline gap-2 text-[20px] font-semibold tracking-[-0.3px] text-ink">
          Our drivers <span className="text-[15px] font-normal text-ink-secondary">{own.length}</span>
        </h2>
        {own.length === 0 ? (
          <p className="surface px-5 py-6 text-[15px] text-ink-secondary">No drivers yet. Add one in People with the Driver role.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {own.map((d) => (
              <DriverCard
                key={d.id}
                href={`/fleet/driver/${d.id}`}
                name={d.name}
                vehicle={d.vehicle?.number}
                line={[d.mobile && `+91 ${d.mobile}`, trips(d.trips.length), !d.vehicle && "No fixed vehicle"].filter(Boolean).join(" · ")}
                tone="own"
              />
            ))}
          </ul>
        )}
      </section>
      {(rented.length > 0 || unassigned.length > 0) && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-baseline gap-2 text-[20px] font-semibold tracking-[-0.3px] text-ink">
              Rented vehicle drivers <span className="text-[15px] font-normal text-ink-secondary">{rented.length + unassigned.length}</span>
            </h2>
            <ButtonLink href="/settings/lists" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Saved list
            </ButtonLink>
          </div>
          <ul className="grid gap-4 md:grid-cols-2">
            {rented.map((r) => (
              <DriverCard
                key={r.id}
                href={`/fleet/driver/rent-${r.id}`}
                name={r.vehicle.rentDriver?.name || r.name}
                vehicle={r.vehicle.number}
                line={[r.vehicle.rentDriver?.mobile && `+91 ${r.vehicle.rentDriver.mobile}`, trips(r.trips.length), r.partyId && `Owner: ${r.name}`].filter(Boolean).join(" · ")}
                tone="rented"
              />
            ))}
            {unassigned.map((name) => (
              <DriverCard key={name} href="/fleet/vehicles" name={name} line="Saved in Lists · not on a vehicle yet: tap to assign" tone="rented" />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
