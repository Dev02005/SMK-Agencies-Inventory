import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser, getLeads } from "@/lib/data";
import { LeadsBoard } from "./leads-board";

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
        <LeadsData />
      </Suspense>
    </div>
  );
}

async function LeadsData() {
  const [leads, user] = await Promise.all([getLeads(), getCurrentUser()]);
  return <LeadsBoard leads={leads} canConvert={user.role === "owner" || user.role === "office"} />;
}
