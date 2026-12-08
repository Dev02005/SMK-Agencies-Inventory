import Link from "next/link";
import { LorryStateChip } from "@/components/lorries/lorry-bits";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { DataTable } from "@/components/ui/data-table";
import { EditButton } from "@/components/ui/edit-button";
import { describeDamaged } from "@/lib/damaged-bags";
import type { Firm, Lorry, Product } from "@/lib/data/types";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { describeQuantities, lineQty } from "@/lib/quantities";
import { removeLorry } from "./actions";

/** The lorry purchases as one table: truck, invoice, items, value, status, and open sale / edit / delete. */
export function LorryTable({ lorries, products, firms, empty }: { lorries: Lorry[]; products: Product[]; firms: Firm[]; empty: string }) {
  const firmName = (id?: string) => firms.find((f) => f.id === id)?.name;
  const total = lorries.reduce((s, l) => s + (l.invoiceValue ?? 0), 0);
  // Open the lorry's sale, change the purchase, or delete it.
  const actions = (l: Lorry) => (
    <div className="flex items-center justify-end gap-1">
      <Link href={`/sales/lorries/${l.id}`} className="whitespace-nowrap px-1 text-[13px] font-medium text-link hover:underline">
        {l.sold ? "Sale" : "Update sale"}
      </Link>
      <EditButton href={`/purchases/lorries/${l.id}/edit`} label={`Edit lorry ${l.lorryNo}`} />
      <ConfirmDelete what={`lorry ${l.lorryNo}`} onDelete={removeLorry.bind(null, l.id)} compact />
    </div>
  );
  return (
    <DataTable
      rows={lorries}
      rowKey={(l) => l.id}
      empty={empty}
      mobile={(l) => ({
        title: (
          <span className="font-medium">
            {l.lorryNo} <span className="font-normal text-ink-secondary">· {l.companyName}</span>
          </span>
        ),
        subtitle: [formatShortDate(l.invoiceDate), l.invoiceNo ? `inv ${l.invoiceNo}` : "no invoice no.", describeQuantities(l.lines, products) || "no items"].join(" · "),
        value: l.invoiceValue ? formatINR(l.invoiceValue) : <span className="text-[13px] font-normal text-danger">No value</span>,
        meta: (
          <div className="flex items-center gap-1">
            <LorryStateChip lorry={l} />
            {actions(l)}
          </div>
        ),
      })}
      columns={[
        {
          key: "truck",
          header: "Truck / company",
          cell: (l) => (
            <>
              <span className="block font-medium text-ink">{l.lorryNo}</span>
              <span className="block text-[13px] text-ink-secondary">
                {l.companyName}
                {firms.length > 1 && firmName(l.firmId) ? ` · for ${firmName(l.firmId)}` : ""}
              </span>
            </>
          ),
        },
        {
          key: "invoice",
          header: "Invoice",
          cell: (l) => (
            <>
              {l.invoiceNo ? <span className="block text-ink">{l.invoiceNo}</span> : <span className="block text-[13px] font-medium text-danger">No invoice no.</span>}
              <span className="block whitespace-nowrap text-[13px] text-ink-secondary">
                {formatDate(l.invoiceDate)}
                {l.receivedOn && l.receivedOn !== l.invoiceDate ? ` · came ${formatShortDate(l.receivedOn)}` : ""}
              </span>
            </>
          ),
        },
        {
          key: "items",
          header: "Items",
          cell: (l) => (
            <>
              {l.lines.length ? (
                l.lines.map((line) => (
                  <span key={line.productId} className="block whitespace-nowrap text-ink">
                    {products.find((p) => p.id === line.productId)?.name ?? "Item"} <span className="tabular-nums text-ink-secondary">{lineQty(line.qty, products.find((p) => p.id === line.productId))}</span>
                  </span>
                ))
              ) : (
                <span className="text-[13px] font-medium text-danger">No items</span>
              )}
              {describeDamaged(l.damaged) && <span className="block text-[13px] text-warning">Damaged: {describeDamaged(l.damaged)}</span>}
            </>
          ),
        },
        {
          key: "value",
          header: "Invoice value",
          align: "right",
          cell: (l) => (l.invoiceValue ? <span className="font-medium tabular-nums">{formatINR(l.invoiceValue)}</span> : <span className="text-[13px] font-medium text-danger">Not added</span>),
        },
        { key: "status", header: "", srHeader: "Status", cell: (l) => <LorryStateChip lorry={l} /> },
        { key: "actions", header: "", srHeader: "Actions", align: "right", cell: actions },
      ]}
      footer={
        lorries.length > 1 ? (
          <tr className="h-12 text-[14px]">
            <td colSpan={3} className="px-4 pl-6 text-ink-secondary">
              <span className="font-medium text-ink">{lorries.length} lorries</span> · {describeQuantities(lorries.flatMap((l) => l.lines), products)}
            </td>
            <td className="px-4 text-right font-semibold tabular-nums text-ink">{formatINR(total)}</td>
            <td colSpan={2} />
          </tr>
        ) : undefined
      }
    />
  );
}
