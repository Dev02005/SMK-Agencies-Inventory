import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getDebitNoteHeads, getParty, getToday } from "@/lib/data";
import { DebitNoteForm } from "../debit-note-form";

export const metadata: Metadata = { title: "Debit note" };

/** Parties › (party) › Debit note: a charge added to the party's account apart from any sale. Owner only. */
export default function NewDebitNotePage({ params }: PageProps<"/parties/[id]/debit-notes/new">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[680px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <OwnerOnly what="debit notes">
          <Form params={params} />
        </OwnerOnly>
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/parties/[id]/debit-notes/new">["params"] }) {
  const { id } = await params;
  const [party, today, heads] = await Promise.all([getParty(id), getToday(), getDebitNoteHeads()]);
  if (!party) notFound();
  return (
    <>
      <PageHeader back={<BackLink href={`/parties/${party.id}`}>{party.name}</BackLink>} title="Customer debit note" subtitle={`Add any charge to ${party.name}'s account, apart from sales.`} />
      <DebitNoteForm partyId={party.id} partyName={party.name} balance={party.balance} today={today} heads={heads} />
    </>
  );
}
