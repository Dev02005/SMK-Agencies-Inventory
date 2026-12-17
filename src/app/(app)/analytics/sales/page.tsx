import { FileBarChart2 } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getAnalyticsData } from "@/lib/data";
import { SalesAnalyticsBoard } from "./sales-analytics-board";

export const metadata: Metadata = { title: "Sales analytics" };

/** Insights › Analytics › Sales: dynamic sales breakdown by area, region, customer type, category, brand & type. */
export default function SalesAnalyticsPage() {
  return (
    <RoleGuard roles={["owner", "office"]} path="/analytics">
      <div className="animate-fade-up space-y-5">
        <PageHeader
          title="Sales analytics"
          subtitle="Dynamic sales breakdown by area, customer type, category, brand, and variant"
          actions={
            <ButtonLink href="/reports/sales" variant="secondary" icon={FileBarChart2}>
              Sales report
            </ButtonLink>
          }
        />
        <Suspense fallback={<ListSkeleton rows={8} />}>
          <SalesAnalyticsContent />
        </Suspense>
      </div>
    </RoleGuard>
  );
}

async function SalesAnalyticsContent() {
  const data = await getAnalyticsData();
  return <SalesAnalyticsBoard data={data} />;
}
