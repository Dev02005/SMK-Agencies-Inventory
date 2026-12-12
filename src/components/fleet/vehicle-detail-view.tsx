import { Phone, User } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VehicleEditor } from "@/app/(app)/fleet/[id]/vehicle-editor";
import { FleetMap } from "@/app/(app)/fleet/map/fleet-map";
import { categoryLabel, DueChip, GpsChip } from "@/components/fleet/fleet-bits";
import { BackLink, DetailList, SectionCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { ExportMenu } from "@/components/ui/export-menu";
import { PageHeader } from "@/components/ui/page-header";
import { getProducts, getProfiles, getRentDrivers, getTrips, getVehicle, getVehicles } from "@/lib/data";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { expenseHeadLabel } from "@/lib/labels";
import { lineQty } from "@/lib/quantities";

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
  const [profiles, vehicles, rentDrivers, products, allTrips] = await Promise.all([getProfiles(), getVehicles(), getRentDrivers(), getProducts(), getTrips()]);
  // Our drivers, each with the vehicle they drive now, for the editor's Driver list.
  const drivers = profiles
    .filter((p) => p.role === "driver" && p.active)
    .map((p) => {
      const on = vehicles.find((x) => x.driverId === p.id && x.id !== v.id);
      return { id: p.id, name: p.fullName, hint: on ? `drives ${on.number}` : undefined };
    });
  // The driver assigned to this vehicle, our own staff or a rented vehicle's own driver, if any.
  const driverMobile = v.driverId ? profiles.find((p) => p.id === v.driverId)?.mobile : v.rentDriver?.mobile;
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? "Item";
  // Our own driver's trips follow them across whatever vehicle they drove that day; a rented vehicle has no
  // driver identity of its own to follow, so it falls back to this vehicle's trips.
  const driverTrips = v.driverId ? allTrips.filter((t) => t.driverId === v.driverId) : v.trips;
  // One row per stop, newest first, so the trips read like a ledger: bill/date, party, items, freight.
  const tripRows = driverTrips
    .flatMap((t) => t.stops.map((s) => ({ ...s, date: t.date, status: t.status, vehicleLabel: t.vehicleLabel })))
    .sort((a, b) => b.date.localeCompare(a.date));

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
          </SectionCard>
          <SectionCard title="Running cost this month">
            <p className="text-[34px] font-semibold leading-[41px] tracking-[-0.4px] tabular-nums text-ink">{formatINR(v.monthCost)}</p>
            <p className="text-[13px] text-ink-secondary">Fuel, repairs and other expenses charged to this vehicle</p>
            {v.trips.length > 0 && <p className="mt-2 text-[13px] text-ink-secondary">{v.trips.length} delivery trips in the last two weeks</p>}
          </SectionCard>
        </div>
      )}

      {v.driverName && (
        <div className={v.category !== "rented" ? "mt-4" : undefined}>
          <SectionCard title="Driver">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal/10 text-teal">
                <User size={20} strokeWidth={1.75} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                {v.driverId ? (
                  <Link href={`/people/${v.driverId}`} className="block truncate text-[15px] text-ink hover:text-link">
                    {v.driverName}
                  </Link>
                ) : (
                  <span className="block truncate text-[15px] text-ink">{v.driverName}</span>
                )}
                <span className="block text-[12px] text-ink-secondary">{v.driverId ? "Our driver" : "Rented vehicle's driver"}</span>
              </span>
              {driverMobile && (
                <a href={`tel:+91${driverMobile}`} className="flex items-center gap-1.5 text-[13px] text-link hover:underline">
                  <Phone size={14} strokeWidth={1.75} aria-hidden />
                  {driverMobile}
                </a>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {v.gps && (
        <div className="mt-4">
          <h2 className="mb-3 text-[22px] font-semibold tracking-[-0.3px] text-ink">Map</h2>
          <FleetMap vehicles={[{ id: v.id, label: v.number, ...v.gps }]} route={[]} places={[]} />
        </div>
      )}

      {tripRows.length > 0 && (
        <div className="mt-4 space-y-3">
          <h2 className="text-[22px] font-semibold tracking-[-0.3px] text-ink">{v.driverId ? `${v.driverName}'s trips` : "Trips"}</h2>
          <DataTable
            rows={tripRows}
            rowKey={(r) => r.saleId}
            rowHref={(r) => `/sales/${r.saleId}`}
            empty="No trips yet."
            mobile={(r) => ({
              title: r.billNo ? `#${r.billNo}` : "Request",
              subtitle: `${formatShortDate(r.date)} · ${r.partyName} · ${r.destination}${v.driverId ? ` · ${r.vehicleLabel}` : ""}`,
              value: formatINR(r.freight),
              meta: r.status === "on_the_way" ? <Chip tone="accent">On the way</Chip> : <Chip tone="good">Completed</Chip>,
            })}
            columns={[
              {
                // Bill no. bold with its date under it, as in the godown sales table.
                key: "bill",
                header: "Bill / date",
                cell: (r) => (
                  <div className="py-0.5">
                    <span className="font-medium text-ink">{r.billNo ? `#${r.billNo}` : "Request"}</span>
                    <span className="mt-0.5 block whitespace-nowrap font-normal text-ink-secondary">{formatDate(r.date)}</span>
                  </div>
                ),
                className: "w-[120px]",
              },
              {
                key: "party",
                header: "Party",
                cell: (r) => (
                  <span className="text-ink">
                    {r.partyName}
                    <span className="block text-[13px] text-ink-secondary">{r.destination}</span>
                  </span>
                ),
              },
              {
                key: "items",
                header: "Cement / item",
                cell: (r) => (
                  <ul className="space-y-0.5">
                    {r.lines.map((l, i) => (
                      <li key={`${l.productId}-${i}`} className="flex items-baseline gap-2 whitespace-nowrap">
                        <span className="font-medium text-ink">{productName(l.productId)}</span>
                        <span className="tabular-nums text-ink-secondary">{lineQty(l.qty, products.find((p) => p.id === l.productId))}</span>
                      </li>
                    ))}
                  </ul>
                ),
              },
              ...(v.driverId
                ? [{ key: "vehicle", header: "Vehicle", cell: (r: (typeof tripRows)[number]) => <span className="whitespace-nowrap text-ink-secondary">{r.vehicleLabel}</span>, className: "hidden text-ink-secondary lg:table-cell" }]
                : []),
              {
                key: "status",
                header: "",
                srHeader: "Status",
                className: "w-[110px]",
                cell: (r) => (r.status === "on_the_way" ? <Chip tone="accent">On the way</Chip> : <Chip tone="good">Completed</Chip>),
              },
              {
                key: "freight",
                header: "Freight",
                align: "right",
                className: "w-[110px]",
                cell: (r) => <span className="font-semibold text-ink">{formatINR(r.freight)}</span>,
              },
            ]}
          />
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
