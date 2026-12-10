import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportViewer } from "@/components/reports/report-viewer";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { cn } from "@/lib/cn";
import { getCurrentUser, getFirm, getToday } from "@/lib/data";
import { resolveDateFilter } from "@/lib/date-filter";
import { formatDate } from "@/lib/format";
import { applyReportFilters, buildReportFilters } from "@/lib/report-tools";
import { findReport, reports } from "@/lib/reports";

export function generateStaticParams() {
  return reports.map((r) => ({ report: r.key }));
}

export async function generateMetadata({ params }: PageProps<"/reports/[report]">): Promise<Metadata> {
  const { report } = await params;
  return { title: findReport(report)?.title ?? "Report" };
}

type Params = PageProps<"/reports/[report]">["params"];
type SearchParams = PageProps<"/reports/[report]">["searchParams"];

export default function ReportPage({ params, searchParams }: PageProps<"/reports/[report]">) {
  return (
    <RoleGuard roles={["owner", "office"]} path="/reports">
      <div className="print:hidden">
        <BackLink href="/reports">Reports</BackLink>
        <Suspense fallback={<div className="mb-5 h-[66px] md:mb-7" />}>
          <ReportHeading params={params} />
        </Suspense>
      </div>
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <ReportBody params={params} searchParams={searchParams} />
      </Suspense>
    </RoleGuard>
  );
}

async function ReportHeading({ params }: { params: Params }) {
  const def = findReport((await params).report);
  if (!def) notFound();
  return <PageHeader title={def.title} subtitle={def.description} />;
}

async function ReportBody({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const def = findReport((await params).report);
  if (!def) notFound();
  // Checked here, before the report runs: reports are for the owner and the office; People and Vehicles for the owner alone.
  const viewer = await getCurrentUser();
  if (viewer.role !== "owner" && (viewer.role !== "office" || def.group === "People" || def.group === "Vehicles")) {
    return <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner can see this report.</div>;
  }
  const [sp, today] = await Promise.all([searchParams, getToday()]);
  const by = def.groupings?.find((g) => g.key === sp.by)?.key ?? def.groupings?.[0]?.key;
  // Reports without date choices are "as of today": every date is included.
  const dates = resolveDateFilter(def.periods ? sp : {}, today, def.periods ?? ["all"]);

  const [rawResult, firm, user] = await Promise.all([def.run(dates, by), getFirm(), getCurrentUser()]);
  const urlFilters = buildReportFilters({ key: def.key, groupings: def.groupings, result: rawResult });
  const { result, activeNotes } = applyReportFilters({ key: def.key, result: rawResult, filters: urlFilters, sp });

  const periodLabel = def.periods ? dates.label : `As of ${formatDate(today)}`;
  const groupingLabel = def.groupings?.find((g) => g.key === by)?.label;
  const wide = result.columns.length >= 8;

  return (
    <div className={cn("space-y-4", wide && "print-landscape")}>
      <header className="hidden border-b-2 border-[#0071e3] pb-2 text-[#1d1d1f] print:block">
        <p className="text-[16px] font-bold uppercase tracking-[-0.2px]">{firm.name}</p>
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-[14px] font-semibold">
            {def.title}
            {groupingLabel && <span className="font-normal"> · {groupingLabel.toLowerCase()}</span>}
          </p>
          <p className="text-[11px] text-[#6e6e73]">
            {periodLabel} · printed {formatDate(today)} by {user.fullName}
          </p>
        </div>
      </header>

      <ReportViewer
        title={def.title}
        periods={def.periods}
        urlFilters={urlFilters}
        periodLabel={periodLabel}
        groupingLabel={groupingLabel}
        activeNotes={activeNotes}
        result={result}
      />
    </div>
  );
}
