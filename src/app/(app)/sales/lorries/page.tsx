import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { Lorries } from "./lorry-sales";

export const metadata: Metadata = { title: "Lorry sales" };

/**
 * Company lorries sold straight off the truck. Each is sold as a whole, not bill by bill: the owner updates what is
 * sold from it and marks it sold out. Owner only. Today's first; See all has every date.
 */
export default function LorrySalesPage({ searchParams }: PageProps<"/sales/lorries">) {
  return (
    <div className="animate-fade-up">
      <Suspense fallback={<ListSkeleton />}>
        <OwnerOnly what="lorry sales">
          <PageHeader title="Lorry sales" subtitle="Update what each lorry sells; mark it sold out when it is empty" />
          <Suspense fallback={<ListSkeleton />}>
            <Lorries searchParams={searchParams} recent />
          </Suspense>
        </OwnerOnly>
      </Suspense>
    </div>
  );
}
