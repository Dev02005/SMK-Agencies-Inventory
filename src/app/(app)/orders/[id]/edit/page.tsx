import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getMyGodowns, getOrder, getParties, getProducts } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { isBuyer } from "@/lib/party-kinds";
import { OrderForm } from "../../new/order-form";

export const metadata: Metadata = { title: "Edit order" };

export default function EditOrderPage({ params }: PageProps<"/orders/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/orders/[id]/edit">["params"] }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();
  const [parties, products, godowns] = await Promise.all([getParties(), getProducts(), getMyGodowns()]);
  return (
    <>
      <PageHeader back={<BackLink href={`/orders/${id}`}>Order #{order.orderNo}</BackLink>} title={`Edit order #${order.orderNo}`} />
      <OrderForm
        parties={parties
          .filter((p) => p.kind === "cash" || isBuyer(p.kind) || p.id === order.partyId)
          .map((p) => ({ id: p.id, name: p.name, place: p.place, kind: p.kind, creditLimit: p.creditLimit, outstanding: Math.max(p.balance, 0), mobile: p.mobile }))}
        // Items since taken off the list stay, so the saved lines keep their item.
        products={products.filter((p) => p.active || order.lines.some((l) => l.productId === p.id))}
        godowns={godowns.map((g) => ({ id: g.id, name: g.name, own: g.own, productIds: g.productIds, linkAllProducts: g.linkAllProducts }))}
        today={todayISO()}
        initial={order}
      />
    </>
  );
}
