import type { ReactNode } from "react";
import { ExportMenu } from "@/components/ui/export-menu";
import { UrlFilterSort, type UrlFilter } from "@/components/ui/filter-sort";
import { cn } from "@/lib/cn";
import { defaultPresets, type DatePreset } from "@/lib/date-filter";

/**
 * The row above a list: one Filter & sort button (dates and any other filters or sorts in one panel), then search
 * and Download. The page filters its rows with resolveDateFilter (server) or useDateFilter (browser); Download takes
 * whatever table is then on screen.
 */
export function DataTools({
  title,
  dated = true,
  presets,
  urlFilters,
  result,
  filters,
  children,
  className,
}: {
  /** Names the downloaded file: "SKA Sales 1 Nov 2026.xlsx". */
  title: string;
  dated?: boolean;
  presets?: DatePreset[];
  /** Filters and sorts kept in the address, shown in the panel after the dates (for server-drawn lists). */
  urlFilters?: UrlFilter[];
  /** What the panel's Done button says, e.g. "Show 12 bills". */
  result?: string;
  /** A Filter & sort button the page builds itself (for lists filtered in the browser); replaces the default one. */
  filters?: ReactNode;
  /** Shown before Download (usually the search box). */
  children?: ReactNode;
  /** Kept for older callers; the row is always the single compact one now. */
  compact?: boolean;
  className?: string;
}) {
  const own = filters ?? ((dated || (urlFilters?.length ?? 0) > 0) && <UrlFilterSort presets={dated ? (presets ?? defaultPresets) : undefined} filters={urlFilters} result={result} />);
  return (
    <div className={cn("flex flex-wrap items-center gap-2 print:hidden", className)}>
      {own}
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        {children}
        <ExportMenu title={title} dated={dated ? (presets ?? true) : undefined} />
      </div>
    </div>
  );
}
