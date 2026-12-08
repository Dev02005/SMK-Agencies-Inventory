import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getFirms, getGodowns, getNextBillNo, getParties, getProducts, getProfiles, getSales } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { lineQty } from "@/lib/quantities";
import { toMT, unitLabel } from "@/lib/sales";
import { buildApprovedBillMessage } from "@/lib/whatsapp/templates";
import type { PendingRequest, ShareBill } from "./sales-list";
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
  const [all, products, profiles, godowns, nextBillNo, parties, firms] = await Promise.all([
    getSales(),
    getProducts(),
    getProfiles(),
    getGodowns(),
    getNextBillNo(),
    getParties(),
    getFirms(),
  ]);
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
  // For each approved bill, the same WhatsApp message as on the bill page, so it can be shared from the list.
  const share: Record<string, ShareBill> = Object.fromEntries(
    sales
      .filter((s) => s.status === "saved")
      .map((s) => {
        const party = parties.find((p) => p.id === s.partyId);
        const firm = firms.find((f) => f.id === s.firmId) ?? firms[0];
        const text = buildApprovedBillMessage(
          {
            billNo: s.billNo ?? "",
            date: formatDate(s.billDate),
            partyName: s.partyName,
            items: s.lines.map((l) => {
              const product = products.find((p) => p.id === l.productId);
              return { name: product?.name ?? "Item", qty: lineQty(l.qty, product), rate: l.rate, amount: l.qty * l.rate };
            }),
            discount: s.discountAmount,
            charges: [
              { name: "Transport", amount: s.transportCharge },
              { name: "Unloading", amount: s.unloadingCharge },
              { name: "Other charges", amount: s.otherCharge },
            ],
            total: s.total,
            balance: s.partyId === "cash" || !party ? undefined : party.balance,
          },
          firm,
        );
        const mobile = party?.mobile?.replace(/\D/g, "").slice(-10);
        return [s.id, { href: mobile?.length === 10 ? `https://wa.me/91${mobile}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`, toNumber: mobile?.length === 10 }];
      }),
  );
  const godownNames = Object.fromEntries(godowns.map((g) => [g.id, g.name]));
  return <SalesList sales={sales} products={products} pending={pending} nextBillNo={nextBillNo} share={share} godownNames={godownNames} />;
}
