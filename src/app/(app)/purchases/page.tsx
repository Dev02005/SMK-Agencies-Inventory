import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { PurchasesData } from "./purchases-data";

export const metadata: Metadata = { title: "Godown purchases" };

export default function PurchasesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Godown purchases"
        settings={<PageSettings keys={["godowns"]} from="/purchases" />}
        subtitle="Stock bought from companies and unloaded into a godown"
        actions={
          <>
            <ButtonLink href="/purchases/new">New purchase</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <PurchasesData recent />
      </Suspense>
    </div>
  );
}
