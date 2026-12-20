import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getStockOut, getTransfer } from "@/lib/data";
import { FormFor } from "../../form-for";

export const metadata: Metadata = { title: "Edit transfer" };

/** Stock › Transfers › Edit: either kind (self transfers' ids start "tr-", transfers to others' "so-"). Owner only. */
export default function EditTransferPage({ params }: PageProps<"/stock/transfers/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <OwnerOnly what="editing transfers">
          <Edit params={params} />
        </OwnerOnly>
      </Suspense>
    </div>
  );
}

async function Edit({ params }: { params: PageProps<"/stock/transfers/[id]/edit">["params"] }) {
  const { id } = await params;
  const [t, o] = await Promise.all([getTransfer(id), getStockOut(id)]);
  if (t) {
    return (
      <>
        <PageHeader back={<BackLink href="/stock/transfers">Transfers</BackLink>} title={`Edit transfer #${t.transferNo}`} subtitle={`${t.fromName} → ${t.toName}`} />
        <FormFor
          kind="self"
          initial={{ id: t.id, number: t.transferNo, date: t.date, godownId: t.from, to: t.to, status: t.status, receivedOn: t.receivedOn, vehicle: t.vehicle, lines: t.lines, note: t.note }}
        />
      </>
    );
  }
  if (o) {
    return (
      <>
        <PageHeader back={<BackLink href="/stock/transfers?kind=others">Transfers</BackLink>} title={`Edit transfer out #${o.outNo}`} subtitle={`${o.godownName} → ${o.toName}`} />
        <FormFor
          kind="others"
          initial={{ id: o.id, number: o.outNo, date: o.date, godownId: o.godownId, partyId: o.partyId, toName: o.toName, place: o.place, vehicle: o.vehicle, lines: o.lines, note: o.note }}
        />
      </>
    );
  }
  notFound();
}
