import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getDebitNoteHeads, getParties, getToday } from "@/lib/data";
import { isBuyer } from "@/lib/party-kinds";
import { DebitNoteForm } from "../../[id]/debit-notes/debit-note-form";

export const metadata: Metadata = { title: "Add credit note" };

/**
 * Parties › Credit notes › Add: `?kind=supplier` for a credit note a supplier gave us, else an extra amount a
 * customer owes us. The party is picked on the form; the note goes on their ledger. Owner only.
 */
export default function NewNotePage({ searchParams }: PageProps<"/parties/credit-notes/new">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[680px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <OwnerOnly what="credit notes">
          <Form searchParams={searchParams} />
        </OwnerOnly>
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/parties/credit-notes/new">["searchParams"] }) {
  const [params, parties, today, heads] = await Promise.all([searchParams, getParties(), getToday(), getDebitNoteHeads()]);
  const supplier = params.kind === "supplier";
  const list = parties
    .filter((p) => (supplier ? p.kind === "company" || p.kind === "lorry_owner" : isBuyer(p.kind)))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.name, place: p.place, balance: p.balance }));
  return (
    <>
      <PageHeader
        back={<BackLink href="/parties/credit-notes">Credit notes</BackLink>}
        title={supplier ? "Supplier credit: money credited to us by a supplier" : "Customer charge: an extra charge on their ledger"}
        subtitle={supplier ? "A credit a supplier gave us: it brings down what we owe them." : "Any charge added to a customer's account, apart from sales."}
      />
      <DebitNoteForm kind={supplier ? "supplier" : "customer"} parties={list} today={today} heads={heads} backHref="/parties/credit-notes" />
    </>
  );
}
