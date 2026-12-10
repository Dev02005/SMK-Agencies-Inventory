import type { Metadata } from "next";
import { FileBarChart2 } from "lucide-react";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getAnalyticsData } from "@/lib/data";
import { AnalyticsBoard } from "./analytics-board";

export const metadata: Metadata = { title: "Analytics" };

/** Insights › Analytics: live ERP insights, financial trends, stock health, and ageing risk. */
export default function AnalyticsPage() {
  return (
    <RoleGuard roles={["owner", "office"]} path="/analytics">
      <div className="animate-fade-up space-y-5">
        <PageHeader
          title="Analytics"
          subtitle="Live ERP insights across sales, collections, stock, and receivables"
          actions={
            <ButtonLink href="/reports" variant="secondary" icon={FileBarChart2}>
              Open reports
            </ButtonLink>
          }
        />
        <Suspense fallback={<ListSkeleton rows={8} />}>
          <AnalyticsContent />
        </Suspense>
      </div>
    </RoleGuard>
  );
}

async function AnalyticsContent() {
  const data = await getAnalyticsData();
  return <AnalyticsBoard data={data} />;
}
