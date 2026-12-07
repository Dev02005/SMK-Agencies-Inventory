import { Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { getVehicleLoads, type VehicleLoadView } from "@/lib/data";
import { formatDate, formatNumber, formatShortDate } from "@/lib/format";
import { unitLabel } from "@/lib/sales";
import { CancelLoad } from "./cancel-load";

export const metadata: Metadata = { title: "Suspense loads" };

export default function SuspenseLoadsPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Suspense loads"
        subtitle="Goods put on a vehicle before the buyer is known. Bill each load to whoever takes it."
        actions={<ButtonLink href="/sales/suspense/new">New suspense load</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <Loads />
      </Suspense>
    </div>
  );
}

const qty = (i: VehicleLoadView["items"][number]) => `${formatNumber(i.qty)} ${unitLabel[i.unit] ?? i.unit}`;
const itemsText = (l: VehicleLoadView) => l.items.map((i) => `${qty(i)} ${i.name}`).join(", ");

async function Loads() {
  const loads = await getVehicleLoads();
  const waiting = loads.filter((l) => !l.assigned && !l.cancelled);
  const done = loads.filter((l) => l.assigned || l.cancelled);

  if (loads.length === 0) {
    return (
      <div className="surface px-5 py-14 text-center">
        <p className="text-[15px] text-ink-secondary">No suspense loads yet.</p>
        <p className="mt-1 text-[13px] text-ink-tertiary">Load goods on one of our vehicles or a rented one, and bill them when you know who takes them.</p>
        <ButtonLink href="/sales/suspense/new" className="mt-4">
          New suspense load
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {waiting.length > 0 ? (
        <>
          <p className="text-[13px] text-warning">
            {waiting.length} load{waiting.length === 1 ? "" : "s"} still without a buyer
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {waiting.map((l) => (
              <SectionCard
                key={l.id}
                icon={Truck}
                iconTone={l.rented ? "amber" : "accent"}
                title={`Load #${l.loadNo} · ${l.vehicleNo}`}
                action={<Chip tone="warning">No buyer yet</Chip>}
              >
                <p className="-mt-1 text-[13px] text-ink-secondary">
                  {[l.rented ? "Rented vehicle" : "Our vehicle", l.driver?.name && `driver ${l.driver.name}`, `from ${l.godownName}`, formatDate(l.date)].filter(Boolean).join(" · ")}
                </p>
                <ul className="mt-3 divide-y divide-hairline rounded-2xl border border-hairline">
                  {l.items.map((i) => (
                    <li key={i.productId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[15px]">
                      <span className="min-w-0 truncate text-ink">{i.name}</span>
                      <span className="shrink-0 tabular-nums text-ink-secondary">{qty(i)}</span>
                    </li>
                  ))}
                </ul>
                {l.note && <p className="mt-3 text-[14px] text-ink-secondary">{l.note}</p>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <ButtonLink href={`/sales/new?load=${l.id}`}>Bill to a party</ButtonLink>
                  <CancelLoad id={l.id} loadNo={l.loadNo} />
                </div>
              </SectionCard>
            ))}
          </div>
        </>
      ) : (
        <p className="surface px-5 py-6 text-center text-[15px] text-ink-secondary">Every load has been billed or cancelled.</p>
      )}

      {done.length > 0 && (
        <SectionCard title="Billed and cancelled">
          <DataTable
            rows={done}
            rowKey={(l) => l.id}
            empty="None yet."
            mobile={(l) => ({
              title: `Load #${l.loadNo} · ${l.vehicleNo}`,
              subtitle: `${formatShortDate(l.date)} · ${itemsText(l)}`,
              meta: l.cancelled ? <Chip tone="neutral">Cancelled</Chip> : <Chip tone="good">{l.partyName}</Chip>,
            })}
            columns={[
              { key: "no", header: "Load", cell: (l) => `#${l.loadNo}`, className: "whitespace-nowrap" },
              { key: "date", header: "Loaded", cell: (l) => formatDate(l.date), className: "whitespace-nowrap text-ink-secondary" },
              { key: "vehicle", header: "Vehicle", cell: (l) => `${l.vehicleNo}${l.rented ? " (rented)" : ""}`, className: "whitespace-nowrap" },
              { key: "items", header: "Items", cell: itemsText, className: "text-ink-secondary" },
              {
                key: "to",
                header: "Billed to",
                cell: (l) =>
                  l.cancelled ? (
                    <span className="text-ink-tertiary">Cancelled {formatShortDate(l.cancelled.date)}</span>
                  ) : (
                    <Link href={`/sales/${l.assigned!.saleId}`} className="text-link hover:underline">
                      {l.partyName}
                    </Link>
                  ),
              },
            ]}
          />
        </SectionCard>
      )}
    </div>
  );
}
