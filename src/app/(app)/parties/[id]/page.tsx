import { FilePlus2, MessageCircle, Pencil, Phone } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, DetailList, ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { getCurrentUser, getDebitNotes, getFirm, getLoyaltyBalance, getParty, getPartyAgeing, getPartyLedger, getProfile, noteLabel } from "@/lib/data";
import { RowActions } from "@/components/ui/row-actions";
import { deleteDebitNoteAction } from "./debit-notes/actions";
import { getWhatsAppConfig } from "@/lib/whatsapp/service";
import { whatsappUrl } from "@/lib/whatsapp/url";
import { formatBalance, formatDate, formatINR } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { removeParty } from "../actions";
import { LedgerView } from "./ledger-view";

export const metadata: Metadata = { title: "Party" };

export default function PartyPage({ params }: PageProps<"/parties/[id]">) {
  return (
    <div className="animate-fade-up">
      <BackLink href="/parties">Parties</BackLink>
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <PartyDetail params={params} />
      </Suspense>
    </div>
  );
}

const bucketTone = { "0-7": "bg-accent", "8-30": "bg-accent/60", "31-60": "bg-warning", "61-90": "bg-danger/70", "90+": "bg-danger" };

async function PartyDetail({ params }: { params: PageProps<"/parties/[id]">["params"] }) {
  const { id } = await params;
  const party = await getParty(id);
  if (!party) notFound();
  const [ledger, ageing, staff, firm, wa, user, loyaltyPoints, debitNotes] = await Promise.all([
    getPartyLedger(id),
    getPartyAgeing(id),
    getProfile(party.assignedTo),
    getFirm(),
    getWhatsAppConfig(),
    getCurrentUser(),
    getLoyaltyBalance(id),
    getDebitNotes(id),
  ]);
  // Debit notes: the owner adds any charge to the party's account apart from sales.
  const canDebit = user.role === "owner" && party.kind !== "cash";
  const canEdit = (user.role === "owner" || user.role === "office") && party.kind !== "cash";
  // How to pay, from Settings › WhatsApp; each part is left out when it isn't filled in there.
  const payBy = [
    wa.accountNo && `${wa.bankName ? `${wa.bankName} ` : ""}ఖాతా ${wa.accountNo}${wa.ifsc ? ` (IFSC: ${wa.ifsc})` : ""}`,
    wa.upiId && `UPI ID: ${wa.upiId}`,
  ].filter(Boolean).join(" లేదా ");

  const isSupplier = party.kind === "company" || party.kind === "lorry_owner";
  const limit = party.creditLimit;
  const used = limit ? Math.min(100, (Math.max(party.balance, 0) / limit) * 100) : 0;
  const over = limit !== null && party.balance > limit;
  const ageingTotal = Object.values(ageing).reduce((s, v) => s + v, 0);

  return (
    <>
      <PageHeader
        title={party.name}
        subtitle={[party.place, party.region, partyKindLabel(party.kind), party.gstin && `GSTIN ${party.gstin}`].filter(Boolean).join(" · ")}
        actions={
          <>
            {canEdit && (
              <ButtonLink href={`/parties/${party.id}/edit`} variant="secondary" icon={Pencil}>
                Edit
              </ButtonLink>
            )}
            {canDebit && (
              <ButtonLink href={`/parties/${party.id}/debit-notes/new`} variant="secondary" icon={FilePlus2}>
                {isSupplier ? "Credit note" : "Debit note"}
              </ButtonLink>
            )}
            {isSupplier ? (
              <ButtonLink href="/money/payments/new">New payment</ButtonLink>
            ) : (
              <ButtonLink href="/sales/new">New sale</ButtonLink>
            )}
          </>
        }
      />
      {party.original && <ConfirmDelete what={party.name} onDelete={removeParty.bind(null, party.id)} after="/parties" className="-mt-2 mb-4" />}

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title={isSupplier ? "We owe" : "Balance"}>
          <p className={cn("text-[34px] font-semibold leading-[41px] tracking-[-0.4px] tabular-nums", over ? "text-danger" : "text-ink")}>
            {formatBalance(party.balance)}
          </p>
          {limit !== null && (
            <>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-hairline" role="img" aria-label={`${Math.round(used)}% of credit limit used`}>
                <div className={over ? "h-full bg-danger" : "h-full bg-accent"} style={{ width: `${used}%` }} />
              </div>
              <p className="mt-2 text-[13px] text-ink-secondary">
                Limit {formatINR(limit)} ·{" "}
                {over ? (
                  <span className="text-danger">over by {formatINR(party.balance - limit)}</span>
                ) : (
                  `${formatINR(limit - Math.max(party.balance, 0))} available`
                )}
              </p>
            </>
          )}
          {party.kind === "cash" && <p className="mt-2 text-[13px] text-ink-secondary">Walk-in sales, paid on the spot.</p>}
        </SectionCard>

        <SectionCard title="Ageing" action={party.overdue30 > 0 && <Chip tone="warning">{formatINR(party.overdue30)} over 30 days</Chip>}>
          {ageingTotal === 0 ? (
            <p className="py-2 text-[15px] text-ink-secondary">Nothing unpaid.</p>
          ) : (
            <ul className="space-y-2.5">
              {(Object.keys(ageing) as (keyof typeof ageing)[]).map((bucket) => (
                <li key={bucket} className="grid grid-cols-[72px_1fr_auto] items-center gap-3 text-[13px]">
                  <span className="text-ink-secondary">{bucket} days</span>
                  <span className="h-2 overflow-hidden rounded-full bg-hairline">
                    <span
                      className={cn("block h-full", bucketTone[bucket])}
                      style={{ width: `${(ageing[bucket] / ageingTotal) * 100}%` }}
                    />
                  </span>
                  <span className="text-right tabular-nums text-ink">{formatINR(ageing[bucket])}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Details">
          <div className="mb-2 flex gap-2">
            <a
              href={party.mobile ? `tel:+91${party.mobile}` : undefined}
              aria-disabled={!party.mobile}
              className={cn(
                "flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-accent-soft px-4 text-[15px] text-accent",
                !party.mobile && "pointer-events-none opacity-40",
              )}
            >
              <Phone size={16} strokeWidth={1.75} aria-hidden /> Call
            </a>
            <a
              href={
                party.mobile
                  ? whatsappUrl(
                      party.balance > 0
                        ? `Dear ${party.name}, from ${firm.name}. Your balance with us is ${formatINR(party.balance)}. Please pay${payBy ? ` by ${payBy.replaceAll("ఖాతా", "A/c").replaceAll(" లేదా ", " or ")}` : ""}. Thank you!\n\nనమస్కారం ${party.name} గారు, ${firm.name} నుండి. మీ ఖాతా బకాయి మొత్తం ${formatINR(party.balance)}. దయచేసి ${payBy ? `${payBy} ద్వారా ` : ""}చెల్లించగలరు. ధన్యవాదాలు!${firm.phone ? `\n📞 ${firm.phone}` : ""}`
                        : `Dear ${party.name}, from ${firm.name}. You have no dues with us. Thank you!\n\nనమస్కారం ${party.name} గారు, ${firm.name} నుండి. మీ ఖాతాలో ఎలాంటి బకాయి లేదు. ధన్యవాదాలు!`,
                      party.mobile,
                    )
                  : undefined
              }
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!party.mobile}
              className={cn(
                "flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-good-soft px-3 text-[15px] text-good hover:opacity-90",
                !party.mobile && "pointer-events-none opacity-40",
              )}
            >
              <MessageCircle size={16} strokeWidth={1.75} aria-hidden /> WhatsApp Reminder
            </a>
          </div>
          <DetailList
            items={[
              { label: "Mobile", value: party.mobile ?? <span className="text-ink-tertiary">Not added</span> },
              { label: "Staff", value: staff?.fullName },
              { label: "GSTIN", value: party.gstin },
              { label: "Opening balance", value: formatBalance(party.openingBalance) },
              ...(!isSupplier && party.kind !== "cash" ? [{ label: "Loyalty points", value: String(loyaltyPoints) }] : []),
            ]}
          />
        </SectionCard>
      </div>

      {debitNotes.length > 0 && (
        <div className="mt-4">
          <SectionCard title={isSupplier ? "Credit notes from them" : "Debit notes"} action={canDebit ? <ButtonLink href={`/parties/${party.id}/debit-notes/new`} size="sm" variant="secondary">Add</ButtonLink> : undefined}>
            <ul className="divide-y divide-hairline">
              {debitNotes.map((n) => (
                <li key={n.id} className="flex items-center gap-3 py-2.5">
                  <div className="w-[110px] shrink-0">
                    <span className="block font-medium text-ink">#{n.noteNo}</span>
                    <span className="block whitespace-nowrap text-[13px] text-ink-secondary">{formatDate(n.date)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">{n.head}</span>
                    {n.note && <span className="block text-[13px] text-ink-secondary">{n.note}</span>}
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">{formatINR(n.amount)}</span>
                  {canDebit && (
                    <RowActions what={`${noteLabel(n)} #${n.noteNo}`} editHref={`/parties/${party.id}/debit-notes/${n.id}/edit`} onDelete={deleteDebitNoteAction.bind(null, n.id)} />
                  )}
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}

      <div className="mt-4">
        <LedgerView entries={ledger} partyName={party.name} />
      </div>
    </>
  );
}
