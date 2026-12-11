import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { RowActions } from "@/components/ui/row-actions";
import { DataTools } from "@/components/ui/data-tools";
import { PageHeader } from "@/components/ui/page-header";
import { getFirms, getGodowns, getProducts, getPurchases } from "@/lib/data";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatINR, formatNumber, formatShortDate } from "@/lib/format";
import { pageDateFilter } from "@/lib/page-dates";
import { describeDamaged } from "@/lib/damaged-bags";
import { describeQuantities, lineQty, sumQuantities } from "@/lib/quantities";
import { deletePurchaseAction } from "./actions";

export const metadata: Metadata = { title: "Godown purchases" };

export default function PurchasesPage({ searchParams }: PageProps<"/purchases">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Godown purchases"
        subtitle="Stock bought from companies and unloaded into a godown"
        actions={
          <>
            <ButtonLink href="/purchases/new">New purchase</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <PurchasesTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function PurchasesTable({ searchParams }: { searchParams: PageProps<"/purchases">["searchParams"] }) {
  const [all, products, godowns, dates, firms, params] = await Promise.all([getPurchases(), getProducts(), getGodowns(), pageDateFilter(searchParams), getFirms(), searchParams]);
  const firmName = (id?: string) => (firms.find((f) => f.id === id) ?? firms.find((f) => f.primary))?.name ?? "–";
  // Lorries sold straight off the truck are under Lorry purchases.
  const purchases = all
    .filter((p) => !p.onLorry && inDateFilter(p.receivedDate, dates) && (params.damaged !== "yes" || Boolean(p.damaged?.length)))
    .sort((a, b) =>
      params.sort === "amount" ? b.total - a.total : (params.sort === "newest" ? -1 : 1) * (a.receivedDate.localeCompare(b.receivedDate) || a.id.localeCompare(b.id)),
    );
  const qty = sumQuantities(purchases.flatMap((p) => p.lines), products);
  const godownName = (id: string) => godowns.find((g) => g.id === id)?.name ?? "–";

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Purchased" value={formatINR(purchases.reduce((s, p) => s + p.total, 0))} hint={`${purchases.length} lorries`} />
        <StatCard label="Cement" value={`${formatNumber(qty.bags)} bags`} hint={`${formatNumber(qty.cementMT)} MT`} />
        <StatCard label="Steel" value={`${formatNumber(qty.steelMT)} MT`} hint={`${formatNumber(qty.kg)} kg`} />
      </StatRow>
      <DataTools
        title="Purchases"
        result={`Show ${purchases.length} ${purchases.length === 1 ? "purchase" : "purchases"}`}
        urlFilters={[
          { param: "sort", title: "Sort by", options: [{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "amount", label: "Biggest amount" }] },
          { param: "damaged", title: "Damaged bags", options: [{ value: "any", label: "Any" }, { value: "yes", label: "With damaged bags" }] },
        ]}
      />
      <DataTable
        rows={purchases}
        empty="No purchases for these dates."
        rowKey={(p) => p.id}
        rowHref={(p) => `/purchases/${p.id}`}
        mobile={(p) => ({
          title: (
            <>
              {p.companyName}
            </>
          ),
          subtitle: `Receipt #${p.purchaseNo} · ${formatShortDate(p.invoiceDate)} · ${describeQuantities(p.lines, products)}`,
          value: formatINR(p.total),
          meta: <RowActions what={`Purchase #${p.purchaseNo}`} editHref={`/purchases/${p.id}/edit`} onDelete={deletePurchaseAction.bind(null, p.id)} />,
        })}
        columns={[
          {
            // Receipt no. over the invoice date, as on godown sales.
            key: "no",
            header: "Receipt / date",
            className: "w-[140px]",
            cell: (p) => (
              <div className="py-0.5">
                <span className="font-medium text-ink">#{p.purchaseNo}</span>
                <span className="mt-0.5 block whitespace-nowrap text-ink-secondary">{formatDate(p.invoiceDate)}</span>
              </div>
            ),
          },
          {
            key: "company",
            header: "Company",
            cell: (p) => (
              <div className="py-0.5">
                <span className="block text-ink">{p.companyName}</span>
                <span className="block text-[13px] text-ink-secondary">
                  {[p.lorryNo, p.invoiceNo && `inv ${p.invoiceNo}`, firms.length > 1 && `for ${firmName(p.firmId)}`].filter(Boolean).join(" · ")}
                </span>
              </div>
            ),
          },
          { key: "godown", header: "Godown", cell: (p) => godownName(p.godownId), className: "hidden text-ink-secondary lg:table-cell" },
          {
            key: "qty",
            header: "Cement / item",
            cell: (p) => (
              <ul className="space-y-0.5">
                {p.lines.map((l, i) => (
                  <li key={`${l.productId}-${i}`} className="flex items-baseline gap-2 whitespace-nowrap">
                    <span className="font-medium text-ink">{products.find((x) => x.id === l.productId)?.name ?? "Item"}</span>
                    <span className="tabular-nums text-ink-secondary">{lineQty(l.qty, products.find((x) => x.id === l.productId))}</span>
                  </li>
                ))}
                {describeDamaged(p.damaged) && <li className="text-[13px] text-warning">Damaged: {describeDamaged(p.damaged)}</li>}
              </ul>
            ),
          },
          { key: "total", header: "Amount", align: "right", className: "w-[150px]", cell: (p) => formatINR(p.total) },
          {
            key: "actions",
            header: "",
            srHeader: "Edit or delete",
            className: "w-[88px] text-right",
            cell: (p) => <RowActions what={`Purchase #${p.purchaseNo}`} editHref={`/purchases/${p.id}/edit`} onDelete={deletePurchaseAction.bind(null, p.id)} />,
          },
        ]}
      />
    </div>
  );
}
