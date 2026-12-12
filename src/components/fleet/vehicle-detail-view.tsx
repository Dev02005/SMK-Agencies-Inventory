import { ChevronRight } from "lucide-react";
import { notFound } from "next/navigation";
import { VehicleEditor } from "@/app/(app)/fleet/[id]/vehicle-editor";
import { categoryLabel, DueChip, GpsChip } from "@/components/fleet/fleet-bits";
import { BackLink, DetailList, SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { PageHeader } from "@/components/ui/page-header";
import { getProfiles, getRentDrivers, getVehicle, getVehicles } from "@/lib/data";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { expenseHeadLabel } from "@/lib/labels";

const serviceKind = { service: "Service", oil: "Engine oil", tyres: "Tyres", brakes: "Brakes", battery: "Battery", repair: "Repair" } as const;

/**
 * One vehicle's page: its number, papers, health, running cost, service log and expenses, with the owner's editor
 * above. Used by both Fleet (`only: "fleet"`, commercial and rented) and Private (`only: "personal"`, cars and
 * bikes): each refuses a vehicle from the other side, so a car never shows outside Private, or a lorry inside it.
 */
export async function VehicleDetailView({ id, backHref, backLabel, only }: { id: string; backHref: string; backLabel: string; only: "fleet" | "personal" }) {
  const v = await getVehicle(id);
  if (!v) notFound();
  const group = v.category === "rented" ? "rented" : v.kind === "car" || v.kind === "bike" ? "personal" : "commercial";
  if ((only === "personal") !== (group === "personal")) notFound();
  const [profiles, vehicles, rentDrivers] = await Promise.all([getProfiles(), getVehicles(), getRentDrivers()]);
  // Our drivers, each with the vehicle they drive now, for the editor's Driver list.
  const drivers = profiles
    .filter((p) => p.role === "driver" && p.active)
    .map((p) => {
      const on = vehicles.find((x) => x.driverId === p.id && x.id !== v.id);
      return { id: p.id, name: p.fullName, hint: on ? `drives ${on.number}` : undefined };
    });

  return (
    <>
      <BackLink href={backHref}>{backLabel}</BackLink>
      <PageHeader title={v.number} subtitle={[v.model, categoryLabel[v.category], v.driverName, v.ownerName].filter(Boolean).join(" · ")} actions={<ExportMenu title={`Vehicle ${v.number}`} />} />
      {v.original && (
        <div className="mb-4">
          <VehicleEditor
            key={`${v.id}|${v.number}|${v.model}|${v.kind}|${v.category}|${v.driverId ?? ""}|${v.rentDriver?.name ?? ""}|${v.rentDriver?.mobile ?? ""}`}
            vehicle={{
              id: v.id,
              number: v.number,
              group,
              kind: v.kind,
              model: v.model,
              driverId: v.driverId,
              driverName: v.driverName,
              driverMobile: v.rentDriver?.mobile,
            }}
            drivers={drivers}
            rentDrivers={rentDrivers}
          />
        </div>
      )}
      {v.category !== "rented" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <SectionCard title="Papers">
            {v.renewals.length === 0 ? (
              <p className="text-[15px] text-ink-secondary">Nothing due yet.</p>
            ) : (
              <ul className="divide-y divide-hairline">
                {v.renewals.map((r) => (
                  <li key={r.doc} className="flex items-center justify-between gap-3 py-2.5">
                    <span>
                      <span className="block text-[15px] text-ink">{r.label}</span>
                      <span className="block text-[12px] text-ink-secondary">Due {formatDate(r.due)}</span>
                    </span>
                    <DueChip daysLeft={r.daysLeft} />
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
          <SectionCard title="Health" action={v.kind === "lorry" || v.kind === "van" ? <GpsChip gps={v.gps} /> : undefined}>
            <DetailList
              items={[
                { label: "Odometer", value: v.odometer ? `${formatNumber(v.odometer)} km` : undefined },
                { label: "Next service", value: v.nextServiceKm ? `at ${formatNumber(v.nextServiceKm)} km (${formatNumber(v.serviceDueInKm ?? 0)} to go)` : undefined },
                { label: "Last service", value: v.lastService && `${formatDate(v.lastService.date)} · ${serviceKind[v.lastService.kind]}` },
                { label: "Tyres changed", value: v.tyresChangedOn && formatDate(v.tyresChangedOn) },
                { label: "Capacity", value: v.capacityMT && `${v.capacityMT} MT` },
                { label: "Last seen", value: v.gps && `${v.gps.place} · ${v.gps.updatedAt}` },
              ]}
            />
            {v.gps && (
              <ButtonLink href="/fleet/map" variant="secondary" size="sm" trailingIcon={ChevronRight} className="mt-3">
                Show on map
              </ButtonLink>
            )}
          </SectionCard>
          <SectionCard title="Running cost this month">
            <p className="text-[34px] font-semibold leading-[41px] tracking-[-0.4px] tabular-nums text-ink">{formatINR(v.monthCost)}</p>
            <p className="text-[13px] text-ink-secondary">Fuel, repairs and other expenses charged to this vehicle</p>
            {v.trips.length > 0 && <p className="mt-2 text-[13px] text-ink-secondary">{v.trips.length} delivery trips in the last two weeks</p>}
          </SectionCard>
        </div>
      )}

      {v.category !== "rented" && (
        <div className="mt-4">
          <div className="space-y-3">
            <h2 className="text-[22px] font-semibold tracking-[-0.3px] text-ink">Service log</h2>
            <DataTable
              rows={v.services}
              rowKey={(s) => s.id}
              empty="No service records yet."
              mobile={(s) => ({ title: `${serviceKind[s.kind]} · ${s.garage}`, subtitle: `${formatShortDate(s.date)} · ${formatNumber(s.odometer)} km${s.notes ? ` · ${s.notes}` : ""}`, value: formatINR(s.cost) })}
              columns={[
                { key: "date", header: "Date", cell: (s) => formatDate(s.date), className: "whitespace-nowrap text-ink-secondary" },
                { key: "kind", header: "Work", cell: (s) => serviceKind[s.kind] },
                { key: "km", header: "Km", align: "right", cell: (s) => formatNumber(s.odometer) },
                { key: "garage", header: "Garage", cell: (s) => s.garage, className: "hidden text-ink-secondary lg:table-cell" },
                { key: "cost", header: "Cost", align: "right", cell: (s) => formatINR(s.cost) },
              ]}
            />
            {v.expenses.length > 0 && (
              <>
                <h2 className="pt-2 text-[22px] font-semibold tracking-[-0.3px] text-ink">Expenses</h2>
                <DataTable
                  rows={v.expenses.slice(-15)}
                  rowKey={(e) => e.id}
                  mobile={(e) => ({ title: e.description, subtitle: `${formatShortDate(e.date)} · ${expenseHeadLabel(e.head)}`, value: formatINR(e.amount) })}
                  columns={[
                    { key: "date", header: "Date", cell: (e) => formatDate(e.date), className: "whitespace-nowrap text-ink-secondary" },
                    { key: "head", header: "Head", cell: (e) => expenseHeadLabel(e.head) },
                    { key: "what", header: "Description", cell: (e) => e.description, className: "text-ink-secondary" },
                    { key: "amount", header: "Amount", align: "right", cell: (e) => formatINR(e.amount) },
                  ]}
                />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
