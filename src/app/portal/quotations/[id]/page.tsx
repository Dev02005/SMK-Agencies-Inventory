import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/blocks";
import { QuotationSheet } from "@/components/print/quotation-sheet";
import { requireCustomer } from "@/lib/auth";
import { getCustomerQuotations, getOwnerName, getQuotationFirm } from "@/lib/data";
import { DownloadQuotation } from "./download-quotation";
import { firmLogoUrl } from "@/lib/firm-logo";

export const metadata: Metadata = { title: "Quotation", robots: { index: false, follow: false } };

export default function PortalQuotationPage({ params }: PageProps<"/portal/quotations/[id]">) {
  return (
    <div className="min-h-dvh bg-[#fafafc]">
      <Suspense fallback={<div className="mx-auto h-[70dvh] max-w-[860px] animate-pulse px-4 pt-6"><div className="h-full rounded-card bg-card-subtle" /></div>}>
        <QuotationForCustomer params={params} />
      </Suspense>
    </div>
  );
}

async function QuotationForCustomer({ params }: { params: PageProps<"/portal/quotations/[id]">["params"] }) {
  const [{ id }, { partyId }] = await Promise.all([params, requireCustomer()]);
  // Only a quotation the firm put in this customer's own account opens here.
  const quotation = (await getCustomerQuotations(partyId)).find((q) => q.id === id);
  if (!quotation) notFound();
  const [firm, owner] = await Promise.all([getQuotationFirm(quotation.firmId), getOwnerName()]);

  return (
    <main className="mx-auto w-full max-w-[860px] px-4 pb-16 pt-5 md:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <BackLink href="/portal" className="mb-0">
          Your account
        </BackLink>
        <DownloadQuotation
          quotation={quotation}
          firm={{ name: firm.name, address: firm.address, gstin: firm.gstin, phone: firm.phone, bank: firm.bank, logoUrl: firmLogoUrl(firm) }}
          owner={owner}
        />
      </div>
      <QuotationSheet quotation={quotation} firm={firm} owner={owner} />
    </main>
  );
}
