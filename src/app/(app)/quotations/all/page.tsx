import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { QuotationsTable } from "../quotations-table";

export const metadata: Metadata = { title: "All quotations" };

/** Quotations › See all: every quotation and estimate, with dates (This month first). */
export default function AllQuotationsPage({ searchParams }: PageProps<"/quotations/all">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/quotations">Quotations</BackLink>}
        title="All quotations"
        subtitle="Every quotation and estimate in the SKA format, with filters for dates"
        actions={<ButtonLink href="/quotations/new">New quotation</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <QuotationsTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
