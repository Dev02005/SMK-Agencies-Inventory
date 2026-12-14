import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PurchasesData } from "../purchases-data";

export const metadata: Metadata = { title: "All godown purchases" };

/** Purchases › Godown › See all: every godown purchase, by godown, with dates (This month first), godown and sort. */
export default function AllPurchasesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/purchases">Godown purchases</BackLink>}
        title="All godown purchases"
        subtitle="Every purchase unloaded into a godown, with filters for dates, godown and damaged bags"
        actions={<ButtonLink href="/purchases/new">New purchase</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <PurchasesData />
      </Suspense>
    </div>
  );
}
