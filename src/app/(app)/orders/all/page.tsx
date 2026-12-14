import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { OrdersData } from "../orders-data";

export const metadata: Metadata = { title: "All orders" };

/** Orders › See all: every order, by day, with dates (This month first), which orders and sort. */
export default function AllOrdersPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/orders">Orders</BackLink>}
        title="All orders"
        subtitle="What parties have asked for, and what is still to be sent"
        actions={<ButtonLink href="/orders/new">New order</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton />}>
        <OrdersData />
      </Suspense>
    </div>
  );
}
