import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Loads } from "../suspense-loads";

export const metadata: Metadata = { title: "All suspense loads" };

/** Sales › Suspense loads › See all: every load, this month first, with dates, status, sort and search. */
export default function AllSuspenseLoadsPage({ searchParams }: PageProps<"/sales/suspense/all">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/sales/suspense">Suspense loads</BackLink>}
        title="All suspense loads"
        subtitle="Every load, with filters for dates and status"
        actions={<ButtonLink href="/sales/suspense/new">New suspense load</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <Loads searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
