import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { categoryLabel, DueChip, GpsChip, kindIcon } from "@/components/fleet/fleet-bits";
import { Chip } from "@/components/ui/chip";
import { isPersonalVehicle, type getVehicles } from "@/lib/data";
import { formatINR, formatNumber } from "@/lib/format";

/** A vehicle as a card (number, kind, driver, next renewal, service, this month's cost), opening its page. Fleet and Private both use it. */
export type VehicleRow = Awaited<ReturnType<typeof getVehicles>>[number];

export function VehicleGroup({ title, vehicles, empty, basePath = "/fleet" }: { title: string; vehicles: VehicleRow[]; empty: string; basePath?: string }) {
  return (
    <section className="space-y-3 pt-2">
      <h2 className="flex items-baseline gap-2 text-[20px] font-semibold tracking-[-0.3px] text-ink">
        {title}
        <span className="text-[15px] font-normal text-ink-secondary">{vehicles.length}</span>
      </h2>
      {vehicles.length === 0 ? (
        <p className="surface px-5 py-6 text-[15px] text-ink-secondary">{empty}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {vehicles.map((v) => (
            <VehicleCard key={v.id} v={v} basePath={basePath} />
          ))}
        </ul>
      )}
    </section>
  );
}

function VehicleCard({ v, basePath }: { v: VehicleRow; basePath: string }) {
  const Icon = kindIcon[v.kind];
  return (
    <li>
      <Link href={`${basePath}/${v.id}`} className="surface block p-5 transition hover:shadow-raised">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-teal/10 text-teal">
            <Icon size={22} strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{v.number}</span>
              <Chip>{isPersonalVehicle(v) ? "Personal" : v.category === "own" ? "Commercial" : categoryLabel[v.category]}</Chip>
            </p>
            <p className="text-[13px] text-ink-secondary">
              {[v.model, v.capacityMT && `${v.capacityMT} MT`, v.driverName, v.rentDriver?.mobile && `+91 ${v.rentDriver.mobile}`, v.ownerName].filter(Boolean).join(" · ") || "Details not added yet"}
            </p>
          </div>
          <ChevronRight size={18} strokeWidth={1.75} className="mt-1 text-ink-tertiary" aria-hidden />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {v.nextRenewal && <DueChip label={v.nextRenewal.label} daysLeft={v.nextRenewal.daysLeft} />}
          {v.serviceDueInKm !== undefined && v.nextServiceKm > 0 && (
            <Chip tone={v.serviceDueInKm <= 1000 ? "warning" : "neutral"}>Service in {formatNumber(v.serviceDueInKm)} km</Chip>
          )}
          {(v.kind === "lorry" || v.kind === "van") && v.category !== "rented" && <GpsChip gps={v.gps} />}
        </div>
        {v.monthCost > 0 && <p className="mt-3 text-[13px] text-ink-secondary">This month: {formatINR(v.monthCost)} on fuel and repairs</p>}
      </Link>
    </li>
  );
}
