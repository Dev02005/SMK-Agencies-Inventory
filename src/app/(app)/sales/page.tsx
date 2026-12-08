import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getGodowns, getNextBillNo, getProducts, getProfiles, getSales } from "@/lib/data";
import { toMT, unitLabel } from "@/lib/sales";
import type { PendingRequest } from "./sales-list";
import { SalesList } from "./sales-list";

export const metadata: Metadata = { title: "Godown sales" };

export default function SalesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Godown sales"
        subtitle="Bills for bags from our godowns, newest first. Bills from company lorries are under Lorry sales."
        actions={
          <>
            <ButtonLink href="/sales/new">New sale</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <SalesData />
      </Suspense>
    </div>
  );
}

async function SalesData() {
  const [all, products, profiles, godowns, nextBillNo] = await Promise.all([getSales(), getProducts(), getProfiles(), getGodowns(), getNextBillNo()]);
  const sales = all.filter((s) => s.source !== "lorry");
  // For each sale waiting approval, what the owner's price-and-approve dialog shows (the same as on the bill page).
  const pending: Record<string, PendingRequest> = Object.fromEntries(
    sales
      .filter((s) => s.status === "pending_approval")
      .map((s) => [
        s.id,
        {
          lines: s.lines.map((l) => {
            const product = products.find((p) => p.id === l.productId);
            const unit = product?.unit ?? "bag";
            return { productId: l.productId, name: product?.name ?? "Item", unit, unitLabel: unitLabel[unit] || unit, qty: l.qty, mt: toMT(l.qty, unit), initialRate: l.rate > 0 ? l.rate : undefined };
          }),
          requestedBy: profiles.find((p) => p.id === s.createdBy)?.fullName,
          godownName: godowns.find((g) => g.id === s.godownId)?.name,
          transportMode: s.transportMode,
        },
      ]),
  );
  return <SalesList sales={sales} products={products} pending={pending} nextBillNo={nextBillNo} />;
}
