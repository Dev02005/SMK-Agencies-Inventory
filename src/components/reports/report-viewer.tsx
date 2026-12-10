"use client";

import { useMemo, useState } from "react";
import { ReportTable } from "@/components/reports/report-table";
import { DataTools } from "@/components/ui/data-tools";
import { SearchInput } from "@/components/ui/filters";
import { recomputeReportTotals, type ReportViewerProps } from "@/lib/report-tools";

/**
 * Shared toolbar + search + table + export view for every report screen: a single Filter & sort button
 * (dates, grouping, filters and sort order), instant text search, and Download/Share matched to what is shown.
 */
export function ReportViewer({ title, periods, urlFilters, periodLabel, groupingLabel, activeNotes, result }: ReportViewerProps) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const shownResult = useMemo(() => {
    if (!q) return result;
    const rows = result.rows.filter((row) =>
      result.columns.some((col) => {
        const val = row[col.key];
        return val !== undefined && String(val).toLowerCase().includes(q);
      }),
    );
    return {
      ...result,
      rows,
      totals: recomputeReportTotals(rows, result.totals),
    };
  }, [result, q]);

  const subtitleParts = [groupingLabel, periodLabel, ...activeNotes, q ? `search “${query.trim()}”` : undefined].filter(Boolean);
  const exportSubtitle = subtitleParts.join(" · ");
  const count = shownResult.rows.length;

  return (
    <div className="space-y-4">
      <DataTools
        title={title}
        dated={Boolean(periods)}
        presets={periods}
        urlFilters={urlFilters}
        result={`Show ${count} ${count === 1 ? "row" : "rows"}`}
        exportSubtitle={exportSubtitle}
        exportTables={[
          {
            columns: shownResult.columns.map((c) => ({ label: c.label, kind: c.kind })),
            rows: shownResult.rows.map((r) => shownResult.columns.map((c) => r[c.key])),
            totals: shownResult.totals ? [shownResult.columns.map((c) => shownResult.totals?.[c.key])] : [],
          },
        ]}
      >
        <SearchInput value={query} onChange={setQuery} placeholder={`Search ${title.toLowerCase()}`} className="min-w-0 flex-1 md:w-72 md:flex-none" />
      </DataTools>

      <p className="text-[13px] text-ink-secondary print:hidden">
        {[periodLabel, groupingLabel?.toLowerCase(), ...activeNotes].filter(Boolean).join(" · ")} · {count} {count === 1 ? "row" : "rows"}
      </p>

      <ReportTable result={shownResult} />

      {shownResult.note && <p className="text-[13px] text-ink-secondary print:text-[10px] print:text-[#6e6e73]">{shownResult.note}</p>}
    </div>
  );
}
