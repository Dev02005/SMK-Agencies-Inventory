import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { Lorries } from "../lorry-sales";

export const metadata: Metadata = { title: "All lorry sales" };

/** Sales › Lorry sales › See all: every lorry, this month first, with dates, selling or sold out, sort and search. */
export default function AllLorrySalesPage({ searchParams }: PageProps<"/sales/lorries/all">) {
  return (
    <div className="animate-fade-up">
      <Suspense fallback={<ListSkeleton />}>
        <OwnerOnly what="lorry sales">
          <PageHeader back={<BackLink href="/sales/lorries">Lorry sales</BackLink>} title="All lorry sales" subtitle="Every company lorry, with filters for dates, selling or sold out" />
          <Suspense fallback={<ListSkeleton />}>
            <Lorries searchParams={searchParams} />
          </Suspense>
        </OwnerOnly>
      </Suspense>
    </div>
  );
}
