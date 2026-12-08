import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTools } from "@/components/ui/data-tools";
import { ExportTable } from "@/components/ui/export-table";
import { PageHeader } from "@/components/ui/page-header";
import { getFirms, getLorries, getProducts } from "@/lib/data";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatINR } from "@/lib/format";
import { lorryPapersMissing, lorryState, lorryStateChip } from "@/lib/lorries";
import { pageDateFilter } from "@/lib/page-dates";
import { describeDamaged } from "@/lib/damaged-bags";
import { describeQuantities } from "@/lib/quantities";
import { DeviceLorryImport } from "./device-lorry-import";
import { LorryTable } from "./lorry-table";

export const metadata: Metadata = { title: "Lorry purchases" };

/**
 * Company lorries bought to be sold straight off the truck: firm, company, invoice and what came on them. Each is
 * sold as a whole; its sale is updated under Sales › Lorry sales. Only the owner deals in lorries.
 */
export default function LorryPurchasesPage({ searchParams }: PageProps<"/purchases/lorries">) {
  return (
    <div className="animate-fade-up">
      <Suspense fallback={<ListSkeleton />}>
        <OwnerOnly what="lorry purchases">
          <PageHeader
            title="Lorry purchases"
            subtitle="Company lorries bought to sell straight off the truck"
            actions={
              <>
                <ButtonLink href="/purchases/lorries/new">New lorry purchase</ButtonLink>
              </>
            }
          />
          <DeviceLorryImport />
          <Suspense fallback={<ListSkeleton />}>
            <Lorries searchParams={searchParams} />
          </Suspense>
        </OwnerOnly>
      </Suspense>
    </div>
  );
}

async function Lorries({ searchParams }: { searchParams: PageProps<"/purchases/lorries">["searchParams"] }) {
  const [all, products, dates, firms, params] = await Promise.all([getLorries(), getProducts(), pageDateFilter(searchParams), getFirms(), searchParams]);
  const companies = [...new Set(all.map((l) => l.companyName))].sort((a, b) => a.localeCompare(b));
  const dated = all.filter((l) => inDateFilter(l.invoiceDate, dates));
  const count = (state: "selling" | "sold") => dated.filter((l) => lorryState(l) === state).length;
  const lorries = dated
    .filter(
      (l) =>
        (params.status !== "selling" && params.status !== "sold" ? true : lorryState(l) === params.status) &&
        (typeof params.company !== "string" || !companies.includes(params.company) || l.companyName === params.company) &&
        (params.papers !== "missing" || lorryPapersMissing(l).length > 0) &&
        (params.damaged !== "yes" || Boolean(l.damaged?.length)),
    )
    .sort((a, b) =>
      params.sort === "amount"
        ? (b.invoiceValue ?? 0) - (a.invoiceValue ?? 0)
        : (params.sort === "oldest" ? 1 : -1) * (a.invoiceDate.localeCompare(b.invoiceDate) || a.id.localeCompare(b.id)),
    );
  const firmName = (id?: string) => firms.find((f) => f.id === id)?.name;
  return (
    <div className="space-y-4">
      {/* One Filter & sort button: dates, order, selling or sold out, company, missing papers and damaged bags. */}
      <DataTools
        title="Lorry purchases"
        result={`Show ${lorries.length} ${lorries.length === 1 ? "lorry" : "lorries"}`}
        urlFilters={[
          { param: "sort", title: "Sort by", options: [{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "amount", label: "Biggest amount" }] },
          { param: "status", title: "Status", options: [{ value: "all", label: "All lorries" }, { value: "selling", label: `Selling (${count("selling")})` }, { value: "sold", label: `Sold out (${count("sold")})` }] },
          ...(companies.length > 1 ? [{ param: "company", title: "Company", options: [{ value: "all", label: "All companies" }, ...companies.map((c) => ({ value: c, label: c }))] }] : []),
          { param: "papers", title: "Invoice papers", options: [{ value: "any", label: "Any" }, { value: "missing", label: "Invoice no., value or items missing" }] },
          { param: "damaged", title: "Damaged bags", options: [{ value: "any", label: "Any" }, { value: "yes", label: "With damaged bags" }] },
        ]}
      />
      <ExportTable
        title="Lorry purchases"
        columns={["Invoice number", "Invoice date", "Truck received on", "Firm", "Truck number", "Company", "Driver number", "Items", "Damaged bags", "Invoice value", "Paper copy", "Unloading paid to us", "Sale invoice", "Status"]}
        rows={lorries.map((l) => [
          l.invoiceNo ?? "",
          formatDate(l.invoiceDate),
          l.receivedOn ? formatDate(l.receivedOn) : "",
          firmName(l.firmId) ?? "",
          l.lorryNo,
          l.companyName,
          l.driverMobile ?? "",
          describeQuantities(l.lines, products),
          describeDamaged(l.damaged),
          l.invoiceValue ? formatINR(l.invoiceValue) : "",
          l.invoicePaperKept ? "Yes" : "No",
          l.unloadingCharges ? "Yes" : "No",
          l.sale?.invoiceNo ?? "",
          lorryStateChip[lorryState(l)].label,
        ])}
      />
      <LorryTable lorries={lorries} products={products} firms={firms} empty={all.length === 0 ? "No lorry purchases yet." : "No lorry purchases for these filters."} />
    </div>
  );
}
