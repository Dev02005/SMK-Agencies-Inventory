import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getCashHandover, getCashMoveOptions, getCurrentUser } from "@/lib/data";
import { CashMoveForm } from "../cash-move-form";

export const metadata: Metadata = { title: "Change cash entry" };

/** Changes a cash handover (the owner and the office). */
export default function EditCashMovePage({ params }: PageProps<"/money/cash/move/[id]">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/money/cash/move/[id]">["params"] }) {
  const { id } = await params;
  const [handover, options, me] = await Promise.all([getCashHandover(id), getCashMoveOptions(), getCurrentUser()]);
  if (!handover || (me.role !== "owner" && me.role !== "office")) notFound();
  const person = [handover.from, handover.to].find((h) => h !== "office" && h !== "admin" && !h.startsWith("bank:"));
  const backHref = person ? `/money/cash/${person}` : "/money/cash";
  return (
    <>
      <PageHeader back={<BackLink href={backHref}>Cash & expenses</BackLink>} title={`Change cash #${handover.handoverNo ?? ""}`.trim()} subtitle={`${handover.fromName} → ${handover.toName}`} />
      <CashMoveForm options={options} initial={handover} backHref={backHref} />
    </>
  );
}
