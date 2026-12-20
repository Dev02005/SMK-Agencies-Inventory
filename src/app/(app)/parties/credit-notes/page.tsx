import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { RowActions } from "@/components/ui/row-actions";
import { getAllDebitNotes, noteLabel, type DebitNoteRow } from "@/lib/data";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { deleteDebitNoteAction } from "../[id]/debit-notes/actions";
import { PartiesTabs } from "../parties-tabs";

export const metadata: Metadata = { title: "Credit notes" };

/**
 * Parties › Credit notes (owner): extra amounts added to what customers owe us, and credit notes suppliers gave us
 * (they bring down what we owe them), kept by hand on each party's ledger. Each can be added, changed or deleted.
 */
export default function CreditNotesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Parties"
        subtitle="Buyers, supplier companies, and lorry owners"
        actions={
          <>
            <ButtonLink href="/parties/credit-notes/new?kind=customer" variant="secondary">
              Add to a customer
            </ButtonLink>
            <ButtonLink href="/parties/credit-notes/new?kind=supplier">From a supplier</ButtonLink>
          </>
        }
      />
      <PartiesTabs />
      <Suspense fallback={<ListSkeleton />}>
        <OwnerOnly what="credit notes">
          <Notes />
        </OwnerOnly>
      </Suspense>
    </div>
  );
}

async function Notes() {
  const notes = await getAllDebitNotes();
  const customers = notes.filter((n) => n.kind !== "supplier");
  const suppliers = notes.filter((n) => n.kind === "supplier");
  const total = (list: DebitNoteRow[]) => formatINR(list.reduce((s, n) => s + n.amount, 0));
  return (
    <div className="space-y-4">
      <SectionCard title={`Customers: extra amount they owe · ${total(customers)}`}>
        <NotesTable notes={customers} empty="No extra amounts added to customers yet." />
      </SectionCard>
      <SectionCard title={`From suppliers: credit they gave us · ${total(suppliers)}`}>
        <NotesTable notes={suppliers} empty="No credit notes from suppliers yet." />
      </SectionCard>
    </div>
  );
}

/** Note number over date, the party, what it is for (bold), the amount, then edit and delete, as on every list. */
function NotesTable({ notes, empty }: { notes: DebitNoteRow[]; empty: string }) {
  const actions = (n: DebitNoteRow) => (
    <RowActions what={`${noteLabel(n)} #${n.noteNo}`} editHref={`/parties/${n.partyId}/debit-notes/${n.id}/edit`} onDelete={deleteDebitNoteAction.bind(null, n.id)} />
  );
  return (
    <DataTable
      rows={notes}
      rowKey={(n) => n.id}
      empty={empty}
      mobile={(n) => ({
        title: n.head,
        subtitle: [`#${n.noteNo}`, formatShortDate(n.date), n.partyName].join(" · "),
        value: formatINR(n.amount),
        meta: actions(n),
      })}
      columns={[
        {
          key: "no",
          header: "No. / date",
          className: "w-[130px]",
          cell: (n) => (
            <div className="py-0.5">
              <span className="font-medium text-ink">#{n.noteNo}</span>
              <span className="mt-0.5 block whitespace-nowrap text-ink-secondary">{formatDate(n.date)}</span>
            </div>
          ),
        },
        {
          key: "party",
          header: "Party",
          cell: (n) => (
            <div className="py-0.5">
              <Link href={`/parties/${n.partyId}`} className="text-ink hover:underline">
                {n.partyName}
              </Link>
              {n.partyPlace && <span className="mt-0.5 block text-[13px] text-ink-secondary">{n.partyPlace}</span>}
            </div>
          ),
        },
        {
          key: "head",
          header: "For",
          cell: (n) => (
            <div className="py-0.5">
              <span className="font-semibold text-ink">{n.head}</span>
              {n.note && <span className="mt-0.5 block text-[13px] text-ink-secondary">{n.note}</span>}
            </div>
          ),
        },
        { key: "amount", header: "Amount", align: "right", className: "w-[140px]", cell: (n) => <span className="tabular-nums">{formatINR(n.amount)}</span> },
        { key: "actions", header: "", srHeader: "Actions", className: "w-[90px] text-right", cell: actions },
      ]}
    />
  );
}
