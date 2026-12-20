import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { FormFor } from "../form-for";

export const metadata: Metadata = { title: "New transfer" };

/** Stock › Transfers › New: ?kind=others to carry stock forward to someone else; otherwise between our godowns. */
export default function NewTransferPage({ searchParams }: PageProps<"/stock/transfers/new">) {
  return (
    <Suspense fallback={<ListSkeleton rows={8} />}>
      <NewTransferContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewTransferContent({ searchParams }: { searchParams: PageProps<"/stock/transfers/new">["searchParams"] }) {
  const kind = (await searchParams).kind === "others" ? "others" : "self";
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader
        back={<BackLink href={kind === "others" ? "/stock/transfers?kind=others" : "/stock/transfers"}>Transfers</BackLink>}
        title={kind === "others" ? "Carry forward" : "Self transfer"}
        subtitle={
          kind === "others"
            ? "Carry stock from the selected godown to someone else. Only the bag count moves: no bill, no money."
            : "Our stock moved from one of our godowns to another."
        }
      />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <FormFor kind={kind} />
      </Suspense>
    </div>
  );
}
