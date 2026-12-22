import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { SalesData } from "./sales-data";

export const metadata: Metadata = { title: "Godown sales" };

export default function SalesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Godown sales"
        settings={<PageSettings keys={["lists", "firm"]} from="/sales" />}
        subtitle="Bills for bags from our godowns, oldest first. Bills from company lorries are under Lorry sales."
        actions={
          <>
            <ButtonLink href="/sales/new">New sale</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <SalesData recent />
      </Suspense>
    </div>
  );
}
