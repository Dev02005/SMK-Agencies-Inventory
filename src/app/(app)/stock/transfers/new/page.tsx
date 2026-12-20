import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { FormFor } from "../form-for";

export const metadata: Metadata = { title: "New transfer" };

/** Stock › Transfers › New: ?kind=others for stock handed to someone outside the firm; otherwise between our godowns. */
export default async function NewTransferPage({ searchParams }: PageProps<"/stock/transfers/new">) {
  const kind = (await searchParams).kind === "others" ? "others" : "self";
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader
        back={<BackLink href={kind === "others" ? "/stock/transfers?kind=others" : "/stock/transfers"}>Transfers</BackLink>}
        title={kind === "others" ? "Transfer to others" : "Self transfer"}
        subtitle={
          kind === "others"
            ? "Stock given to someone outside the firm, not sold: it leaves the godown's count, with no bill and no money."
            : "Our stock moved from one of our godowns to another."
        }
      />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <FormFor kind={kind} />
      </Suspense>
    </div>
  );
}
