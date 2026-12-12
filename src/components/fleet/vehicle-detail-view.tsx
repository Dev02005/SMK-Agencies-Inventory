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
import { getProducts, getProfiles, getRentDrivers, getVehicle, getVehicles } from "@/lib/data";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { expenseHeadLabel } from "@/lib/labels";
import { describeQuantities } from "@/lib/quantities";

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
  const [profiles, vehicles, rentDrivers, products] = await Promise.all([getProfiles(), getVehicles(), getRentDrivers(), getProducts()]);
  // Our drivers, each with the vehicle they drive now, for the editor's Driver list.
  const drivers = profiles
    .filter((p) => p.role === "driver" && p.active)
    .map((p) => {
      const on = vehicles.find((x) => x.driverId === p.id && x.id !== v.id);
      return { id: p.id, name: p.fullName, hint: on ? `drives ${on.number}` : undefined };
    });
  // The driver assigned to this vehicle, our own staff or a rented vehicle's own driver, if any.
  const driverMobile = v.driverId ? profiles.find((p) => p.id === v.driverId)?.mobile : v.rentDriver?.mobile;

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

      {v.trips.length > 0 && (
        <div className="mt-4 space-y-3">
          <h2 className="text-[22px] font-semibold tracking-[-0.3px] text-ink">Trips</h2>
          {v.trips.map((t) => (
            <section key={t.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{formatDate(t.date)}</p>
                  <p className="text-[13px] text-ink-secondary">
                    {t.driverId ? (
                      <Link href={`/fleet/trips?driver=${t.driverId}`} className="text-link hover:underline">
                        {t.driverName}
                      </Link>
                    ) : (
                      t.driverName
                    )}{" "}
                    · {t.stops.length} stop{t.stops.length === 1 ? "" : "s"}
                    {t.km !== undefined && ` · ${formatNumber(t.km)} km`}
                  </p>
                </div>
                {t.status === "on_the_way" ? <Chip tone="accent">On the way</Chip> : <Chip tone="good">Completed</Chip>}
              </div>
              <ol className="mt-3 divide-y divide-hairline">
                {t.stops.map((s, i) => (
                  <li key={s.saleId} className="flex items-center gap-3 py-2 text-[15px]">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-teal/10 text-[12px] font-semibold text-teal">{i + 1}</span>
                    <span className="w-16 shrink-0 text-[13px] text-ink-secondary">{s.billNo ? `#${s.billNo}` : "Request"}</span>
                    <Link href={`/sales/${s.saleId}`} className="min-w-0 flex-1 truncate text-ink hover:text-link">
                      {s.partyName} · {s.destination}
                    </Link>
                    <span className="hidden text-[13px] text-ink-secondary md:inline">{describeQuantities(s.lines, products)}</span>
                    <span className="w-20 text-right tabular-nums text-ink">{formatINR(s.freight)}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 border-t border-hairline pt-3 text-[13px] text-ink-secondary">Freight {formatINR(t.freightCharged)}</p>
            </section>
          ))}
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
