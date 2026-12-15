import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Loads } from "./suspense-loads";

export const metadata: Metadata = { title: "Suspense loads" };

/** Goods put on a vehicle before the buyer is known; this month first, See all has every date. */
export default function SuspenseLoadsPage({ searchParams }: PageProps<"/sales/suspense">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Suspense loads"
        subtitle="Goods put on a vehicle before the buyer is known. Bill each load to whoever takes it."
        actions={<ButtonLink href="/sales/suspense/new">New suspense load</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <Loads searchParams={searchParams} recent />
      </Suspense>
    </div>
  );
}
