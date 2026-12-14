import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { LeadsData } from "./leads-data";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Leads"
        subtitle="What staff found in the field; the owner reviews each one and converts it to a party"
        actions={<ButtonLink href="/leads/new">New lead</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <LeadsData recent />
      </Suspense>
    </div>
  );
}
