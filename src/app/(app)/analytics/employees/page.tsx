import { Users } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getEmployeeAnalyticsData } from "@/lib/data";
import { EmployeesAnalyticsBoard } from "./employees-analytics-board";

export const metadata: Metadata = { title: "Employee analytics" };

/** Insights › Analytics › Employees: dynamic employee performance, collections, attendance & targets analytics. */
export default function EmployeeAnalyticsPage() {
  return (
    <RoleGuard roles={["owner", "office"]} path="/analytics">
      <div className="animate-fade-up space-y-5">
        <PageHeader
          title="Employee analytics"
          subtitle="Sales handled, collections, orders, attendance, cash in hand, and target progress per employee"
          actions={
            <ButtonLink href="/people" variant="secondary" icon={Users}>
              Open people
            </ButtonLink>
          }
        />
        <Suspense fallback={<ListSkeleton rows={8} />}>
          <EmployeeAnalyticsContent />
        </Suspense>
      </div>
    </RoleGuard>
  );
}

async function EmployeeAnalyticsContent() {
  const data = await getEmployeeAnalyticsData();
  return <EmployeesAnalyticsBoard data={data} />;
}
