import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import type { VehicleLoadView } from "@/lib/data";
import { formatDate, formatNumber, formatShortDate } from "@/lib/format";
import { unitLabel } from "@/lib/sales";
import { CancelLoad } from "./cancel-load";

export type State = "waiting" | "billed" | "cancelled";
export const stateOf = (l: VehicleLoadView): State => (l.cancelled ? "cancelled" : l.assigned ? "billed" : "waiting");
const qty = (i: VehicleLoadView["items"][number]) => `${formatNumber(i.qty)} ${unitLabel[i.unit] ?? i.unit}`;
export const itemsText = (l: VehicleLoadView) => l.items.map((i) => `${qty(i)} ${i.name}`).join(", ");
const vehicleText = (l: VehicleLoadView) => [l.rented ? "Rented vehicle" : "Our vehicle", l.driver?.name && `driver ${l.driver.name}`].filter(Boolean).join(" · ");

/** No buyer yet, Billed to (the bill), or Cancelled. */
function StatusChip({ load }: { load: VehicleLoadView }) {
  const state = stateOf(load);
  if (state === "waiting") return <Chip tone="warning">No buyer yet</Chip>;
  if (state === "cancelled") return <Chip tone="neutral">Cancelled {formatShortDate(load.cancelled!.date)}</Chip>;
  const chip = <Chip tone="good">Billed to {load.partyName}</Chip>;
  // A sample load's bill is made up too, so there is no bill to open.
  return load.sample ? chip : (
    <Link href={`/sales/${load.assigned!.saleId}`} className="hover:opacity-80">
      {chip}
    </Link>
  );
}

/** All suspense loads as one table: load, date, vehicle, godown, items, status, and Bill to a party / Cancel load while waiting. */
export function SuspenseTable({ loads }: { loads: VehicleLoadView[] }) {
  const actions = (l: VehicleLoadView) =>
    stateOf(l) === "waiting" ? (
      <div className="flex items-center justify-end gap-3">
        <ButtonLink href={`/sales/new?load=${l.id}`} size="sm" className="whitespace-nowrap">
          Bill to a party
        </ButtonLink>
        <CancelLoad id={l.id} loadNo={l.loadNo} />
      </div>
    ) : null;

  return (
    <DataTable
      rows={loads}
      rowKey={(l) => l.id}
      empty="No suspense loads for these filters."
      mobile={(l) => ({
        title: (
          <span className="flex flex-wrap items-center gap-2 font-medium">
            Load #{l.loadNo} · {l.vehicleNo}
            {l.sample && <Chip tone="accent">Sample</Chip>}
          </span>
        ),
        subtitle: [formatShortDate(l.date), l.godownName, itemsText(l)].join(" · "),
        meta: (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <StatusChip load={l} />
            {actions(l)}
          </div>
        ),
      })}
      columns={[
        {
          key: "no",
          header: "Load",
          cell: (l) => (
            <span className="flex items-center gap-2 whitespace-nowrap font-medium text-ink">
              #{l.loadNo}
              {l.sample && <Chip tone="accent">Sample</Chip>}
            </span>
          ),
        },
        { key: "date", header: "Loaded", className: "whitespace-nowrap text-ink-secondary", cell: (l) => formatDate(l.date) },
        {
          key: "vehicle",
          header: "Vehicle",
          cell: (l) => (
            <>
              <span className="block whitespace-nowrap text-ink">{l.vehicleNo}</span>
              <span className="block text-[13px] text-ink-secondary">{vehicleText(l)}</span>
            </>
          ),
        },
        { key: "godown", header: "From", className: "whitespace-nowrap text-ink-secondary", cell: (l) => l.godownName },
        {
          key: "items",
          header: "Items",
          cell: (l) =>
            l.items.map((i) => (
              <span key={i.productId} className="block whitespace-nowrap text-ink">
                {i.name} <span className="tabular-nums text-ink-secondary">{qty(i)}</span>
              </span>
            )),
        },
        { key: "status", header: "Status", cell: (l) => <StatusChip load={l} /> },
        { key: "actions", header: "", srHeader: "Actions", align: "right", cell: actions },
      ]}
    />
  );
}
