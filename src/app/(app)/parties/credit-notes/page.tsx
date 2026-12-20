import type { Metadata } from "next";
import { FileMinus2, FilePlus2 } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { RowActions } from "@/components/ui/row-actions";
import { getAllDebitNotes, noteLabel, type DebitNoteRow } from "@/lib/data";
import { formatDate, formatINR } from "@/lib/format";
import { deleteDebitNoteAction } from "../[id]/debit-notes/actions";
import { PartiesTabs } from "../parties-tabs";
import { NotesToggle } from "./notes-toggle";

export const metadata: Metadata = { title: "Credit notes" };

type Show = "customers" | "suppliers";

/**
 * Parties › Credit notes (owner), with a Customers / Suppliers toggle: a log, newest day first, of the extra amounts
 * added to what customers owe us, or of the credit notes suppliers gave us (they bring down what we owe them). Each
 * entry is on the party's ledger and can be changed or deleted here.
 */
export default function CreditNotesPage({ searchParams }: PageProps<"/parties/credit-notes">) {
  return (
    <div className="animate-fade-up">
      <PageHeader title="Parties" subtitle="Buyers, supplier companies, and lorry owners" />
      <PartiesTabs />
      <Suspense fallback={<ListSkeleton />}>
        <OwnerOnly what="credit notes">
          <Notes searchParams={searchParams} />
        </OwnerOnly>
      </Suspense>
    </div>
  );
}

async function Notes({ searchParams }: { searchParams: PageProps<"/parties/credit-notes">["searchParams"] }) {
  const [params, all] = await Promise.all([searchParams, getAllDebitNotes()]);
  const show: Show = params.show === "suppliers" ? "suppliers" : "customers";
  const supplier = show === "suppliers";
  const notes = all.filter((n) => (n.kind === "supplier") === supplier);
  const total = notes.reduce((s, n) => s + n.amount, 0);
  // One group per day, newest first (the list already comes newest first).
  const days = [...new Set(notes.map((n) => n.date))].map((date) => ({ date, notes: notes.filter((n) => n.date === date) }));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <NotesToggle show={show} />
        <ButtonLink href={`/parties/credit-notes/new?kind=${supplier ? "supplier" : "customer"}`} icon={FilePlus2}>
          {supplier ? "Add supplier credit" : "Add customer charge"}
        </ButtonLink>
      </div>
      <section className="surface overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">{supplier ? "Supplier credit" : "Customer charge"}</h2>
            <p className="text-[13px] text-ink-secondary">
              {supplier ? "Money a supplier credits to us: we owe them less, shown on their ledger" : "A charge we add to a customer's ledger: they pay us that much more"}
            </p>
          </div>
          <p className="text-[14px] text-ink-secondary">
            {notes.length} {notes.length === 1 ? "entry" : "entries"} · <span className="font-semibold tabular-nums text-ink">{formatINR(total)}</span>
          </p>
        </header>
        {days.length === 0 ? (
          <p className="px-5 py-8 text-center text-[14px] text-ink-secondary">
            {supplier ? "Nothing yet. Credit a supplier gives you goes here and on their ledger." : "Nothing yet. An extra amount a customer should pay goes here and on their ledger."}
          </p>
        ) : (
          <ol>
            {days.map((d) => (
              <li key={d.date}>
                <p className="bg-card-subtle px-5 py-1.5 text-[12.5px] font-semibold uppercase tracking-[0.4px] text-ink-secondary">{formatDate(d.date)}</p>
                <ul className="divide-y divide-hairline">
                  {d.notes.map((n) => (
                    <LogEntry key={n.id} n={n} supplier={supplier} />
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

/** One entry: what it was for (bold), the party and note number, the amount, then edit and delete. */
function LogEntry({ n, supplier }: { n: DebitNoteRow; supplier: boolean }) {
  const Icon = supplier ? FileMinus2 : FilePlus2;
  return (
    <li className="flex items-start gap-3 px-5 py-3">
      <span className={supplier ? "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-good-soft text-good" : "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"}>
        <Icon size={16} strokeWidth={1.9} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{n.head}</p>
        <p className="text-[13.5px] text-ink-secondary">
          {noteLabel(n)} #{n.noteNo} ·{" "}
          <Link href={`/parties/${n.partyId}`} className="text-ink hover:underline">
            {n.partyName}
          </Link>
          {n.partyPlace && ` · ${n.partyPlace}`}
        </p>
        {n.note && <p className="mt-0.5 text-[13px] text-ink-secondary">{n.note}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        <span className="font-semibold tabular-nums text-ink">{formatINR(n.amount)}</span>
        <span className="text-[12px] text-ink-secondary">{supplier ? "we owe them less" : "they pay us more"}</span>
      </div>
      <RowActions what={`${noteLabel(n)} #${n.noteNo}`} editHref={`/parties/${n.partyId}/debit-notes/${n.id}/edit`} onDelete={deleteDebitNoteAction.bind(null, n.id)} />
    </li>
  );
}
