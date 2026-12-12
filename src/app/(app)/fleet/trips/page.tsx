import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTools } from "@/components/ui/data-tools";
import { ExportTable } from "@/components/ui/export-table";
import { PageHeader } from "@/components/ui/page-header";
import { getProducts, getTrips } from "@/lib/data";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { pageDateFilter } from "@/lib/page-dates";
import { describeQuantities } from "@/lib/quantities";
import { OwnerPage } from "@/components/auth/owner-only";

export const metadata: Metadata = { title: "Trips" };

function TripsPageContent({ searchParams }: PageProps<"/fleet/trips">) {
  return (
    <>
      <PageHeader title="Trips" subtitle="Our lorry's delivery runs: stops, km and freight charged" />
      <Suspense fallback={<ListSkeleton />}>
        <TripList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TripList({ searchParams }: { searchParams: PageProps<"/fleet/trips">["searchParams"] }) {
  const [all, products, dates, params] = await Promise.all([getTrips(), getProducts(), pageDateFilter(searchParams), searchParams]);
  const driverId = typeof params.driver === "string" ? params.driver : undefined;
  const byDate = all.filter((t) => inDateFilter(t.date, dates));
  // Tapping a driver shows only their own trips here, never every driver's combined.
  const trips = driverId ? byDate.filter((t) => t.driverId === driverId) : byDate;
  const driverName = driverId ? trips[0]?.driverName ?? byDate.find((t) => t.driverId === driverId)?.driverName : undefined;
  const done = trips.filter((t) => t.status === "completed");
  const km = done.reduce((s, t) => s + (t.km ?? 0), 0);
  const freight = trips.reduce((s, t) => s + t.freightCharged, 0);

  return (
    <div className="space-y-4">
      {driverId && (
        <p className="flex flex-wrap items-center gap-2 text-[14px] text-ink-secondary">
          Showing only <span className="font-medium text-ink">{driverName ?? "this driver"}</span>&rsquo;s trips
          <Link href="/fleet/trips" className="text-link hover:underline">
            Clear
          </Link>
        </p>
      )}
      <StatRow>
        <StatCard label="Trips" value={trips.length} hint={`${formatNumber(km)} km`} />
        <StatCard label="Freight charged" value={formatINR(freight)} tone="good" />
      </StatRow>
      <DataTools title="Trips" />
      {trips.length === 0 && <p className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No trips for these dates.</p>}
      <ExportTable
        columns={["Date", "Bill No", "Vehicle No", "Driver", "Party name", "Unload destination", "Freight", "Status"]}
        rows={trips.flatMap((t) =>
          t.stops.map((s) => [
            formatDate(t.date),
            s.billNo ? `#${s.billNo}` : "Request",
            t.vehicleLabel,
            t.driverName,
            s.partyName,
            s.destination,
            formatINR(s.freight),
            t.status === "on_the_way" ? "On the way" : "Completed",
          ]),
        )}
      />
      {trips.map((t) => (
        <section key={t.id} className="surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{formatDate(t.date)}</p>
              <p className="text-[13px] text-ink-secondary">
                {t.vehicleLabel} ·{" "}
                {t.driverId ? (
                  <Link href={`/fleet/trips?driver=${t.driverId}`} className="text-link hover:underline">
                    {t.driverName}
                  </Link>
                ) : (
                  t.driverName
                )}{" "}
                · {t.stops.length} stop{t.stops.length === 1 ? "" : "s"}
                {t.km !== undefined && ` · ${formatNumber(t.km)} km (${formatNumber(t.startKm)} → ${formatNumber(t.endKm ?? 0)})`}
              </p>
            </div>
            {t.status === "on_the_way" ? <Chip tone="accent">On the way</Chip> : <Chip tone="good">Completed</Chip>}
          </div>
          {/* Ledger: every stop's bill no, vehicle no, party name and unload destination, each its own column. */}
          <ol className="mt-3 divide-y divide-hairline">
            {t.stops.map((s, i) => (
              <li key={s.saleId} className="flex items-center gap-3 py-2 text-[15px]">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-teal/10 text-[12px] font-semibold text-teal">{i + 1}</span>
                <span className="w-16 shrink-0 text-[13px] text-ink-secondary">{s.billNo ? `#${s.billNo}` : "Request"}</span>
                <span className="hidden w-28 shrink-0 text-[13px] text-ink-secondary sm:inline">{t.vehicleLabel}</span>
                <Link href={`/sales/${s.saleId}`} className="min-w-0 flex-1 truncate text-ink hover:text-link">
                  {s.partyName} · {s.destination}
                </Link>
                <span className="hidden text-[13px] text-ink-secondary md:inline">{describeQuantities(s.lines, products)}</span>
                <span className="w-20 text-right tabular-nums text-ink">{formatINR(s.freight)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 border-t border-hairline pt-3 text-[13px] text-ink-secondary">
            Freight {formatINR(t.freightCharged)}
          </p>
        </section>
      ))}
    </div>
  );
}

export default function TripsPage(props: PageProps<"/fleet/trips">) {
  return (
    <OwnerPage what="vehicles">
      <TripsPageContent {...props} />
    </OwnerPage>
  );
}
