import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getDebitNote, getDebitNoteHeads, getParty, getToday } from "@/lib/data";
import { DebitNoteForm } from "../../debit-note-form";

export const metadata: Metadata = { title: "Edit debit note" };

export default function EditDebitNotePage({ params }: PageProps<"/parties/[id]/debit-notes/[noteId]/edit">) {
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

async function Form({ params }: { params: PageProps<"/parties/[id]/debit-notes/[noteId]/edit">["params"] }) {
  const { id, noteId } = await params;
  const [party, note, today, heads] = await Promise.all([getParty(id), getDebitNote(noteId), getToday(), getDebitNoteHeads()]);
  if (!party || !note || note.partyId !== party.id) notFound();
  return (
    <>
      <PageHeader back={<BackLink href={`/parties/${party.id}`}>{party.name}</BackLink>} title={`Edit debit note #${note.noteNo}`} />
      <DebitNoteForm
        partyId={party.id}
        partyName={party.name}
        balance={party.balance}
        today={today}
        heads={heads}
        initial={{ id: note.id, date: note.date, head: note.head, amount: note.amount, note: note.note }}
      />
    </>
  );
}
