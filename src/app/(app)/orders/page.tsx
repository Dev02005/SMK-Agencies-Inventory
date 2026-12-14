import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { OrdersData } from "./orders-data";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Orders"
        subtitle="What parties have asked for, and what is still to be sent"
        actions={
          <>
            <ButtonLink href="/orders/new">New order</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <OrdersData recent />
      </Suspense>
    </div>
  );
}
