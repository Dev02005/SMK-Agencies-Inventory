import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { SalesData } from "../sales-data";

export const metadata: Metadata = { title: "All godown sales" };

/** Sales › Godown sales › See all: every godown bill, by godown, with dates (This month first), status and sort. */
export default function AllSalesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/sales">Godown sales</BackLink>}
        title="All godown sales"
        subtitle="Every bill from our godowns, with filters for dates, status and godown"
        actions={<ButtonLink href="/sales/new">New sale</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <SalesData />
      </Suspense>
    </div>
  );
}
