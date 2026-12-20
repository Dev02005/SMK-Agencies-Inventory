import Link from "next/link";
import type { Product } from "@/lib/data/types";
import { cn } from "@/lib/cn";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { RowActions } from "@/components/ui/row-actions";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { unitLabel } from "@/lib/sales";
import type { SaleParty } from "@/app/(app)/sales/new/new-sale-form";
import { partyKindLabel } from "@/lib/party-kinds";
import { removeLorryBill } from "@/app/(app)/purchases/lorries/actions";

export type SoldBill = {
  date?: string;
  billNo: string;
  partyId?: string;
  soldTo?: string;
  cashName?: string;
  cashMobile?: string;
  place?: string;
  qty: number;
  amount: number;
};

/**
 * What a company lorry has sold: one bar per item ("150 bags left of 600", the filled part sold), then the sale bills
 * from it, each with its date, number, buyer, bags and amount. The same on the lorry sale's page and in the lists.
 */
export function LorryProgress({
  loaded,
  sold,
  products,
  bills,
  parties,
  editHref,
  lorryId,
  shares,
}: {
  /** What came on the lorry. */
  loaded: { productId: string; qty: number }[];
  /** How much of each item is sold. */
  sold: (productId: string) => number;
  products: Product[];
  /** The sale bills so far; no list when there are none. */
  bills?: SoldBill[];
  /** Available customer and party list for customer matching */
  parties?: SaleParty[];
  /** Where the pencil on each bill goes (the lorry's sale page); no pencil when left out. */
  editHref?: string;
  /** The lorry the bills are on: gives each bill a Delete (its bags go back on the lorry). */
  lorryId?: string;
  /** Each bill's WhatsApp message, by bill number: gives each bill a Share on WhatsApp. */
  shares?: Record<string, { href: string; toNumber: boolean }>;
}) {
  const product = (pid: string) => products.find((p) => p.id === pid);
  // The saved party a bill is for (by id, or by the name typed), else the name and place on the bill.
  const buyer = (b: SoldBill) => {
    const party = parties?.find((p) => p.id === b.partyId || (b.soldTo && p.name.trim().toLowerCase() === b.soldTo.trim().toLowerCase()));
    return { party, name: party?.name ?? b.cashName ?? b.soldTo, place: party?.place ?? b.place, mobile: party?.mobile ?? b.cashMobile };
  };
  // The bill's own buttons: edit (the lorry's sale page), share on WhatsApp and delete, as on godown sales.
  const hasActions = Boolean(editHref || lorryId || shares);
  const actions = (b: SoldBill) => {
    const share = shares?.[b.billNo];
    return (
      <RowActions
        what={`Bill #${b.billNo}`}
        editHref={editHref}
        share={shares ? (share ? { href: share.href, label: share.toNumber ? "Share on WhatsApp" : "Share on WhatsApp (no mobile saved)" } : null) : undefined}
        onDelete={lorryId && b.billNo ? removeLorryBill.bind(null, lorryId, b.billNo) : undefined}
      />
    );
  };
  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {loaded.map((l) => {
          const p = product(l.productId);
          const unit = unitLabel[p?.unit ?? "bag"];
          const soldQty = sold(l.productId);
          const left = l.qty - soldQty;
          const share = l.qty > 0 ? Math.min(100, Math.max(0, (soldQty / l.qty) * 100)) : 0;
          return (
            <li key={l.productId}>
              <p className="flex items-baseline justify-between gap-3 text-[15px]">
                <span className="font-medium text-ink">{p?.name ?? "Item"}</span>
                <span className={cn("tabular-nums", left < 0 ? "font-semibold text-danger" : "text-ink")}>
                  <span className="font-semibold">
                    {formatNumber(left)} {unit}
                  </span>{" "}
                  left of {formatNumber(l.qty)}
                </span>
              </p>
              <div
                className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-hairline"
                role="img"
                aria-label={`${formatNumber(soldQty)} of ${formatNumber(l.qty)} ${unit} sold, ${formatNumber(left)} left`}
              >
                <div className={cn("h-full rounded-full transition-[width]", left < 0 ? "bg-danger" : left === 0 ? "bg-good" : "bg-warning")} style={{ width: `${share}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      {bills && bills.length > 0 && (
        <div>
          <p className="mb-2 text-[15px] font-semibold text-ink">Sold from this lorry</p>
          {/* The same layout as godown sales: bill over date, party, bags, amount, then edit, share and delete. */}
          <DataTable
            rows={bills.map((b, i) => ({ ...b, key: `${b.billNo}-${i}` }))}
            rowKey={(b) => b.key}
            mobile={(b) => {
              const who = buyer(b);
              return {
                title: who.name ?? "Spot sale",
                subtitle: [`Bill #${b.billNo}`, b.date && formatShortDate(b.date), `${formatNumber(b.qty)} bags`, who.place].filter(Boolean).join(" · "),
                value: formatINR(b.amount),
                meta: hasActions ? actions(b) : undefined,
              };
            }}
            columns={[
              {
                key: "bill",
                header: "Bill / date",
                className: "w-[140px]",
                cell: (b) => (
                  <div className="py-0.5">
                    <span className="font-medium text-ink">#{b.billNo}</span>
                    {b.date && <span className="mt-0.5 block whitespace-nowrap text-ink-secondary">{formatDate(b.date)}</span>}
                  </div>
                ),
              },
              {
                key: "party",
                header: "Party",
                cell: (b) => {
                  const who = buyer(b);
                  return (
                    <div className="py-0.5">
                      <span className="flex flex-wrap items-center gap-2">
                        {who.party ? (
                          <Link href={`/parties/${who.party.id}`} className="text-ink hover:underline">
                            {who.name}
                          </Link>
                        ) : (
                          <span className={who.name ? "text-ink" : "italic text-ink-secondary"}>{who.name ?? "Spot sale"}</span>
                        )}
                        {who.party?.kind && <Chip tone="accent">{partyKindLabel(who.party.kind)}</Chip>}
                        {who.party && who.party.outstanding > 0 && <Chip tone="warning">Bal {formatINR(who.party.outstanding)}</Chip>}
                      </span>
                      {(who.place || who.mobile) && (
                        <span className="mt-0.5 block text-[13px] text-ink-secondary">
                          {who.place}
                          {who.place && who.mobile && " · "}
                          {who.mobile && (
                            <a href={`tel:+91${who.mobile}`} className="hover:text-ink hover:underline">
                              +91 {who.mobile}
                            </a>
                          )}
                        </span>
                      )}
                    </div>
                  );
                },
              },
              { key: "bags", header: "Bags", align: "right", className: "w-[110px]", cell: (b) => <span className="tabular-nums text-ink-secondary">{formatNumber(b.qty)} bags</span> },
              { key: "amount", header: "Amount", align: "right", className: "w-[150px]", cell: (b) => <span className="tabular-nums">{formatINR(b.amount)}</span> },
              ...(hasActions ? [{ key: "actions", header: "", srHeader: "Actions", className: "w-[120px] text-right", cell: actions }] : []),
            ]}
          />
        </div>
      )}
    </div>
  );
}
