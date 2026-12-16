import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PrintButton } from "@/components/print/print-button";
import { QuotationSheet } from "@/components/print/quotation-sheet";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { RoleGuard } from "@/components/ui/sub-nav";
import { findBuyerByMobile, getOwnerName, getParty, getQuotation, getQuotationFirm } from "@/lib/data";
import { quotationStatus } from "@/lib/labels";
import { isBuyer } from "@/lib/party-kinds";
import { deleteQuotationAction } from "../actions";
import { SendQuotation } from "./send-quotation";
import { firmLogoUrl } from "@/lib/firm-logo";

export const metadata: Metadata = { title: "Quotation" };

export default function QuotationPage({ params }: PageProps<"/quotations/[id]">) {
  return (
    <Suspense fallback={<ListSkeleton rows={10} />}>
      <QuotationDocument params={params} />
    </Suspense>
  );
}

async function QuotationDocument({ params }: { params: PageProps<"/quotations/[id]">["params"] }) {
  const { id } = await params;
  const quotation = await getQuotation(id);
  if (!quotation) notFound();
  const [firm, owner] = await Promise.all([getQuotationFirm(quotation.firmId), getOwnerName()]);
  // Whose portal account it can go to: the party picked on the form, or else the buyer with its contact number.
  const picked = quotation.partyId ? await getParty(quotation.partyId) : undefined;
  const account = picked && isBuyer(picked.kind) ? picked : quotation.contact ? await findBuyerByMobile(quotation.contact) : undefined;
  const status = quotationStatus[quotation.status];

  return (
    <div className="animate-fade-up">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <BackLink href="/quotations" className="mb-0">Quotations</BackLink>
          <Chip tone={status.tone}>{status.label}</Chip>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/quotations/${id}/edit`} variant="secondary" icon={Pencil}>
            Edit
          </ButtonLink>
          <ButtonLink href="/sales/new">Convert to sale</ButtonLink>
          <PrintButton />
          <RoleGuard roles={["owner", "office"]} fallback={<></>}>
            <ConfirmDelete what={`quotation ${quotation.quoteNo}`} label="Delete" onDelete={deleteQuotationAction.bind(null, id)} after="/quotations" />
          </RoleGuard>
        </div>
      </div>

      <SendQuotation
        quotation={quotation}
        firm={{ name: firm.name, address: firm.address, gstin: firm.gstin, phone: firm.phone, bank: firm.bank, logoUrl: firmLogoUrl(firm) }}
        owner={owner}
        accountName={account?.name}
      />

      <QuotationSheet quotation={quotation} firm={firm} owner={owner} />
    </div>
  );
}
