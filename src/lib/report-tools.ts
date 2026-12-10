import type { DatePreset } from "@/lib/date-filter";
import type { ReportColumn, ReportResult, ReportRow } from "@/lib/reports";

export type UrlFilterChoice = { param: string; title: string; options: { value: string; label: string }[] };

const AMOUNT_KEYS = ["amount", "billed", "total", "discount", "cost", "closing", "mt"] as const;
const NAME_KEYS = ["name", "party", "detail", "product", "who", "godown", "action"] as const;

function pickKey(columns: ReportColumn[], candidates: readonly string[]) {
  return candidates.find((k) => columns.some((c) => c.key === k));
}

function rowMetric(r: ReportRow, key?: string): number {
  if (key === "billed") return (Number(r.billed) || 0) + (Number(r.in) || 0) + (Number(r.out) || 0);
  if (!key) return 0;
  return Number(r[key]) || 0;
}

/** Recomputes numeric total fields present in `baseTotals` after filtering rows (leaves unit-mixed fields untouched). */
export function recomputeReportTotals(rows: ReportRow[], baseTotals?: ReportRow): ReportRow | undefined {
  if (!baseTotals) return undefined;
  const next: ReportRow = {};
  for (const [key, value] of Object.entries(baseTotals)) {
    if (typeof value === "number") {
      next[key] = rows.reduce((sum, r) => sum + (Number(r[key]) || 0), 0);
    } else {
      next[key] = value;
    }
  }
  return next;
}

/** Filter & sort choices shown inside the Filter & sort panel for any report screen. */
export function buildReportFilters({
  key,
  groupings,
  result,
}: {
  key: string;
  groupings?: { key: string; label: string }[];
  result: ReportResult;
}): UrlFilterChoice[] {
  const filters: UrlFilterChoice[] = [];

  if (groupings?.length) {
    filters.push({
      param: "by",
      title: "Group by",
      options: groupings.map((g) => ({ value: g.key, label: g.label })),
    });
  }

  if (key === "daybook") {
    filters.push({
      param: "type",
      title: "Entry type",
      options: [
        { value: "all", label: "All entries" },
        { value: "Sale", label: "Sales" },
        { value: "Receipt", label: "Receipts" },
        { value: "Payment", label: "Payments" },
        { value: "Expense", label: "Expenses" },
        { value: "Purchase", label: "Purchases" },
      ],
    });
  } else if (key === "activity") {
    filters.push({
      param: "what",
      title: "Action",
      options: [
        { value: "all", label: "All actions" },
        { value: "bill", label: "Bills" },
        { value: "receipt", label: "Receipts" },
        { value: "expense", label: "Expenses" },
        { value: "order", label: "Orders" },
      ],
    });
  } else if (key === "stock") {
    const godowns = [...new Set(result.rows.map((r) => String(r.godown ?? "")).filter(Boolean))];
    if (godowns.length > 1) {
      filters.push({
        param: "godown",
        title: "Godown",
        options: [{ value: "all", label: "All godowns" }, ...godowns.map((g) => ({ value: g, label: g }))],
      });
    }
  } else if (key === "outstanding") {
    filters.push({
      param: "show",
      title: "Show",
      options: [
        { value: "all", label: "All unpaid" },
        { value: "over30", label: "Over 30 days" },
      ],
    });
  }

  const sortOptions: { value: string; label: string }[] = [{ value: "default", label: "Default order" }];
  const dateCol = result.columns.find((c) => c.kind === "date");
  if (dateCol) {
    sortOptions.push({ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" });
  }
  const metricKey = pickKey(result.columns, AMOUNT_KEYS);
  if (metricKey) {
    sortOptions.push({ value: "high", label: "Highest amount" }, { value: "low", label: "Lowest amount" });
  }
  const nameKey = pickKey(result.columns, NAME_KEYS);
  if (nameKey && nameKey !== dateCol?.key) {
    sortOptions.push({ value: "az", label: "Name A to Z" }, { value: "za", label: "Name Z to A" });
  }

  if (sortOptions.length > 1) {
    filters.push({ param: "sort", title: "Sort by", options: sortOptions });
  }

  return filters;
}

/** Applies report-specific URL filters and sort choice cleanly, recomputing numeric totals. */
export function applyReportFilters({
  key,
  result,
  filters,
  sp,
}: {
  key: string;
  result: ReportResult;
  filters: UrlFilterChoice[];
  sp: Record<string, string | string[] | undefined>;
}): { result: ReportResult; activeNotes: string[] } {
  const paramOf = (name: string) => {
    const raw = sp[name];
    return typeof raw === "string" ? raw : undefined;
  };
  const validOption = (param: string) => {
    const f = filters.find((x) => x.param === param);
    if (!f) return undefined;
    const v = paramOf(param);
    return f.options.find((o) => o.value === v) ?? f.options[0];
  };

  let rows = [...result.rows];
  const activeNotes: string[] = [];

  if (key === "daybook") {
    const picked = validOption("type");
    if (picked && picked.value !== "all") {
      rows = rows.filter((r) => r.type === picked.value);
      activeNotes.push(picked.label.toLowerCase());
    }
  } else if (key === "activity") {
    const picked = validOption("what");
    if (picked && picked.value !== "all") {
      rows = rows.filter((r) => String(r.action ?? "").toLowerCase().includes(picked.value));
      activeNotes.push(picked.label.toLowerCase());
    }
  } else if (key === "stock") {
    const picked = validOption("godown");
    if (picked && picked.value !== "all") {
      rows = rows.filter((r) => r.godown === picked.value);
      activeNotes.push(picked.label);
    }
  } else if (key === "outstanding") {
    const picked = validOption("show");
    if (picked?.value === "over30") {
      rows = rows.filter((r) => (Number(r.c) || 0) + (Number(r.d) || 0) + (Number(r.e) || 0) > 0);
      activeNotes.push("over 30 days");
    }
  }

  const sort = validOption("sort");
  if (sort && sort.value !== "default") {
    const dateKey = result.columns.find((c) => c.kind === "date")?.key;
    const metricKey = pickKey(result.columns, AMOUNT_KEYS);
    const nameKey = pickKey(result.columns, NAME_KEYS);
    if ((sort.value === "newest" || sort.value === "oldest") && dateKey) {
      const dir = sort.value === "oldest" ? 1 : -1;
      rows.sort((a, b) => dir * String(a[dateKey] ?? "").localeCompare(String(b[dateKey] ?? "")));
    } else if ((sort.value === "high" || sort.value === "low") && metricKey) {
      const dir = sort.value === "low" ? 1 : -1;
      rows.sort((a, b) => dir * (rowMetric(a, metricKey) - rowMetric(b, metricKey)));
    } else if ((sort.value === "az" || sort.value === "za") && nameKey) {
      const dir = sort.value === "za" ? -1 : 1;
      rows.sort((a, b) => dir * String(a[nameKey] ?? "").localeCompare(String(b[nameKey] ?? "")));
    }
    activeNotes.push(sort.label.toLowerCase());
  }

  return {
    result: {
      ...result,
      rows,
      totals: rows.length === result.rows.length ? result.totals : recomputeReportTotals(rows, result.totals),
    },
    activeNotes,
  };
}

export type ReportViewerProps = {
  title: string;
  periods?: DatePreset[];
  urlFilters: UrlFilterChoice[];
  periodLabel: string;
  groupingLabel?: string;
  activeNotes: string[];
  result: ReportResult;
};
