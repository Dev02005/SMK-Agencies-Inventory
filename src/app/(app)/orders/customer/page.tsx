import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { SubNav } from "@/components/ui/sub-nav";
import { getCatalogueProducts, getOrders } from "@/lib/data";
import { CustomerOrdersBoard } from "./customer-orders-board";

export const metadata: Metadata = { title: "Customer Orders" };

/** Orders › Customer orders: incoming portal orders with stock check, workflow stages, and separate offline payment status. */
export default function CustomerOrdersPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/orders">Orders</BackLink>}
        title="Customer orders"
        subtitle="Review incoming online orders, verify product stock, advance order stages, and update offline payment status"
      />
      <SubNav
        label="Orders"
        items={[
          { href: "/orders", label: "All orders" },
          { href: "/orders/customer", label: "Customer orders" },
          { href: "/orders/all", label: "Filter & archive" },
        ]}
      />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <CustomerOrdersData />
      </Suspense>
    </div>
  );
}

async function CustomerOrdersData() {
  const [orders, products] = await Promise.all([getOrders(), getCatalogueProducts()]);
  return <CustomerOrdersBoard orders={orders} products={products} />;
}
