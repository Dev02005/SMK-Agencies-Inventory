import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getPartyTypes } from "@/lib/data";
import { LeadForm } from "./lead-form";

export const metadata: Metadata = { title: "New lead" };

export default function NewLeadPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <PageHeader back={<BackLink href="/leads">Leads</BackLink>} title="New lead" subtitle="Saved straight away for the owner to review" />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <NewLeadForm />
      </Suspense>
    </div>
  );
}

async function NewLeadForm() {
  const kinds = await getPartyTypes();
  return <LeadForm kinds={kinds} />;
}
