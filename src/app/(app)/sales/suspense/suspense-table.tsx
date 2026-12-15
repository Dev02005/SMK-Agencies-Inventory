import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import type { VehicleLoadView } from "@/lib/data";
import { formatDate, formatNumber, formatShortDate } from "@/lib/format";
import { unitLabel } from "@/lib/sales";
import { RowActions } from "@/components/ui/row-actions";
import { deleteLoadAction } from "./actions";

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

/**
 * Suspense loads as a table: load, date, vehicle, items, status, and Bill to a party / Delete. Under a godown's heading
 * the godown isn't repeated; `showGodown` (the See all page's one table) adds it.
 */
export function SuspenseTable({ loads, showGodown = false }: { loads: VehicleLoadView[]; showGodown?: boolean }) {
  // While waiting: Bill to a party (like Approve on godown sales), and three dots to edit (when billed) or delete.
  const billButton = (l: VehicleLoadView) =>
    stateOf(l) === "waiting" ? (
      <ButtonLink href={`/sales/new?load=${l.id}`} size="sm" className="whitespace-nowrap">
        Bill to a party
      </ButtonLink>
    ) : null;
  const menu = (l: VehicleLoadView) => {
    const billed = stateOf(l) === "billed" && !l.sample && Boolean(l.assigned?.saleId);
    return (
      <RowActions
        what={`Suspense load #${l.loadNo}`}
        editHref={billed ? `/sales/${l.assigned!.saleId}/edit` : undefined}
        links={billed ? [{ label: "Open the sale", href: `/sales/${l.assigned!.saleId}` }] : undefined}
        onDelete={deleteLoadAction.bind(null, l.id)}
      />
    );
  };
  const actions = (l: VehicleLoadView) => (
    <div className="flex items-center justify-end gap-1">
      {billButton(l)}
      {menu(l)}
    </div>
  );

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
        // Under a godown's heading the godown isn't repeated on each load.
        subtitle: [formatShortDate(l.date), showGodown && l.godownName, itemsText(l)].filter(Boolean).join(" · "),
        meta: (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <StatusChip load={l} />
            {actions(l)}
          </div>
        ),
      })}
      columns={[
        {
          // Load no. over the day it was loaded, as on godown sales.
          key: "no",
          header: "Load / date",
          cell: (l) => (
            <div className="py-0.5">
              <span className="flex items-center gap-1.5 whitespace-nowrap font-medium text-ink">
                #{l.loadNo}
                {l.sample && <Chip tone="accent">Sample</Chip>}
              </span>
              <span className="mt-0.5 block whitespace-nowrap text-ink-secondary">{formatDate(l.date)}</span>
            </div>
          ),
        },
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
        ...(showGodown
          ? [{ key: "godown", header: "From godown", cell: (l: VehicleLoadView) => <span className="text-ink-secondary">{l.godownName}</span> }]
          : []),
        {
          key: "items",
          header: "Items",
          cell: (l) =>
            l.items.map((i) => (
              <span key={i.productId} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium text-ink">{i.name}</span>
                <span className="whitespace-nowrap tabular-nums text-ink-secondary">{qty(i)}</span>
              </span>
            )),
        },
        { key: "status", header: "Status", cell: (l) => <StatusChip load={l} /> },
        { key: "actions", header: "", srHeader: "Bill, edit or delete", align: "right", cell: actions },
      ]}
    />
  );
}
