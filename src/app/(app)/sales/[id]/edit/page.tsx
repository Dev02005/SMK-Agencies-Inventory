import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser, getDestinations, getFirms, getMyGodowns, getParties, getProducts, getSale, getStockBalances } from "@/lib/data";
import { billName } from "@/lib/labels";
import { isBuyer } from "@/lib/party-kinds";
import { SaleEditForm } from "./sale-edit-form";

export const metadata: Metadata = { title: "Edit bill" };

export default function EditSalePage({ params }: PageProps<"/sales/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <EditForm params={params} />
      </Suspense>
    </div>
  );
}

async function EditForm({ params }: { params: PageProps<"/sales/[id]/edit">["params"] }) {
  const { id } = await params;
  const [sale, user] = await Promise.all([getSale(id), getCurrentUser()]);
  if (!sale) notFound();
  const back = <BackLink href={`/sales/${id}`}>{billName(sale)}</BackLink>;
  const owner = user.role === "owner";
  const allowed = sale.status !== "cancelled" && (owner || (user.role === "office" && sale.status === "pending_approval"));
  if (!allowed) {
    return (
      <>
        <PageHeader back={back} title="Edit bill" />
        <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">
          {sale.status === "cancelled" ? "A cancelled bill can't be changed." : "Only the owner can change a bill; the office can change a sale waiting for approval."}
        </div>
      </>
    );
  }
  const [firms, parties, products, godowns, balances, destinations] = await Promise.all([
    getFirms(),
    getParties(),
    getProducts(),
    getMyGodowns(),
    getStockBalances(),
    getDestinations(),
  ]);
  // What each godown holds, with this sale's own items counted back at its godown (they come back if it is changed).
  const stock = balances.map((b) => ({ godownId: b.godownId, productId: b.productId, qty: b.qty }));
  for (const l of sale.lines) {
    if (!sale.godownId) break;
    const row = stock.find((b) => b.godownId === sale.godownId && b.productId === l.productId);
    if (row) row.qty += Math.abs(l.qty);
    else stock.push({ godownId: sale.godownId, productId: l.productId, qty: Math.abs(l.qty) });
  }
  const buyers = parties.filter((p) => p.kind === "cash" || isBuyer(p.kind)).map((p) => ({ id: p.id, name: p.name, place: p.place, kind: p.kind, mobile: p.mobile }));
  return (
    <>
      <PageHeader back={back} title={sale.status === "saved" ? `Edit ${billName(sale)}` : "Edit sale"} subtitle="Saving changes the godown stock to match" />
      <SaleEditForm
        sale={sale}
        pricing={owner}
        firms={firms.map((f) => ({ id: f.id, name: f.name, gstin: f.gstin }))}
        parties={buyers}
        // Items since taken off the list stay, so the saved lines keep their item.
        products={products.filter((p) => p.active || sale.lines.some((l) => l.productId === p.id))}
        godowns={godowns}
        stock={stock}
        destinations={destinations}
      />
    </>
  );
}
