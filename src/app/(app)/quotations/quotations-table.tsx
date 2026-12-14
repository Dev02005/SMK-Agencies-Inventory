import { Chip } from "@/components/ui/chip";
import { RowActions } from "@/components/ui/row-actions";
import { RoleGuard } from "@/components/ui/sub-nav";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { UrlFilterSort } from "@/components/ui/filter-sort";
import { JumpToRecentButton } from "@/components/ui/jump-to-recent";
import { getQuotations } from "@/lib/data";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { quotationStatus } from "@/lib/labels";
import { pageDateFilter } from "@/lib/page-dates";
import { deleteQuotationAction } from "./actions";
import { RECENT_COUNT, RecentList } from "@/components/ui/recent-list";

/**
 * Quotations in the dates picked (This month first); with `recent` (the main page) the latest few, newest first, under
 * them, and See all.
 */
export async function QuotationsTable({ searchParams, recent = false }: { searchParams: Promise<Record<string, string | string[] | undefined>>; recent?: boolean }) {
  const [all, dates] = await Promise.all([getQuotations(), pageDateFilter(searchParams)]);
  const quotations = all.filter((q) => inDateFilter(q.date, dates));
  const latest = recent ? [...all].sort((a, b) => b.date.localeCompare(a.date) || b.quoteNo.localeCompare(a.quoteNo)).slice(0, RECENT_COUNT) : [];
  const total = (q: (typeof all)[number]) => q.lines.reduce((s, l) => s + l.qty * l.rate, 0);
  const table = (rows: typeof all, empty: string) => (
    <DataTable
      rows={rows}
      empty={empty}
      rowKey={(q) => q.id}
      rowHref={(q) => `/quotations/${q.id}`}
      mobile={(q) => ({
        title: q.clientName,
        subtitle: `${q.quoteNo} · ${formatShortDate(q.date)} · ${q.lines.map((l) => l.description).join(", ")}`,
        value: formatINR(total(q)),
        meta: (
          <div className="flex items-center gap-1">
            <Chip tone={quotationStatus[q.status].tone}>{quotationStatus[q.status].label}</Chip>
            <RoleGuard roles={["owner", "office"]} fallback={<></>}>
              <RowActions what={`quotation ${q.quoteNo}`} editHref={`/quotations/${q.id}/edit`} onDelete={deleteQuotationAction.bind(null, q.id)} />
            </RoleGuard>
          </div>
        ),
      })}
      columns={[
        { key: "no", header: "Quote no.", cell: (q) => q.quoteNo, className: "whitespace-nowrap" },
        { key: "date", header: "Date", cell: (q) => formatDate(q.date), className: "whitespace-nowrap text-ink-secondary" },
        { key: "client", header: "Client", cell: (q) => q.clientName },
        {
          key: "items",
          header: "Items",
          cell: (q) => q.lines.map((l) => l.description).join(", "),
          className: "hidden text-ink-secondary lg:table-cell",
        },
        { key: "total", header: "Amount", align: "right", cell: (q) => formatINR(total(q)) },
        { key: "status", header: "", cell: (q) => <Chip tone={quotationStatus[q.status].tone}>{quotationStatus[q.status].label}</Chip> },
        {
          key: "actions",
          header: "",
          srHeader: "Edit or delete",
          className: "w-[88px] text-right",
          // Pencil and the three-dot menu for the owner and the office; the tap doesn't open the quotation.
          cell: (q) => (
            <RoleGuard roles={["owner", "office"]} fallback={<></>}>
              <RowActions what={`quotation ${q.quoteNo}`} editHref={`/quotations/${q.id}/edit`} onDelete={deleteQuotationAction.bind(null, q.id)} />
            </RoleGuard>
          ),
        },
      ]}
    />
  );
  return (
    <div className="space-y-4">
      <DataTools
        title="Quotations"
        filters={
          <>
            <UrlFilterSort />
            {recent && <JumpToRecentButton anchor="recent-quotations" what="quotations" />}
          </>
        }
      />
      {table(quotations, "No quotations for these dates.")}
      {recent && (
        <RecentList id="recent-quotations" title="Recent quotations" shown={latest.length} total={all.length} seeAllHref="/quotations/all" seeAllLabel="See all quotations">
          {table(latest, "No quotations yet.")}
        </RecentList>
      )}
    </div>
  );
}
