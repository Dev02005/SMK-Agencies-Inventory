import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getFirms, getGodowns, getProducts, getPurchases } from "@/lib/data";
import { PurchasesList } from "./purchases-list";

export const metadata: Metadata = { title: "Godown purchases" };

export default function PurchasesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Godown purchases"
        subtitle="Stock bought from companies and unloaded into a godown"
        actions={
          <>
            <ButtonLink href="/purchases/new">New purchase</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <PurchasesTable />
      </Suspense>
    </div>
  );
}

async function PurchasesTable() {
  const [all, products, godowns, firms] = await Promise.all([getPurchases({ pending: true }), getProducts(), getGodowns(), getFirms()]);
  // Lorries sold straight off the truck are under Lorry purchases.
  const purchases = all.filter((p) => !p.onLorry);
  const godownNames = Object.fromEntries(godowns.map((g) => [g.id, g.name]));

  return <PurchasesList purchases={purchases} products={products} firms={firms} godownNames={godownNames} />;
}
