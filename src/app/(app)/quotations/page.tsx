import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { QuotationsTable } from "./quotations-table";

export const metadata: Metadata = { title: "Quotations" };

export default function QuotationsPage({ searchParams }: PageProps<"/quotations">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Quotations"
        settings={<PageSettings keys={["firm"]} from="/quotations" />}
        subtitle="Quotations and estimates in the SKA format"
        actions={
          <>
            <ButtonLink href="/quotations/new">New quotation</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <QuotationsTable searchParams={searchParams} recent />
      </Suspense>
    </div>
  );
}
