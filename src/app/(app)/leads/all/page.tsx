import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { LeadsData } from "../leads-data";

export const metadata: Metadata = { title: "All leads" };

/** Leads › See all: every lead, by who logged it, with dates (This month first), open or converted, and sort. */
export default function AllLeadsPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/leads">Leads</BackLink>}
        title="All leads"
        subtitle="Every lead staff found in the field, with filters for dates and open or converted"
        actions={<ButtonLink href="/leads/new">New lead</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <LeadsData />
      </Suspense>
    </div>
  );
}
