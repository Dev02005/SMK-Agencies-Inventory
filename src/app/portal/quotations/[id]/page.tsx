import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { QuotationSheet } from "@/components/print/quotation-sheet";
import { requireCustomer } from "@/lib/auth";
import { getCustomerQuotations, getOwnerName, getQuotationFirm } from "@/lib/data";
import { DownloadQuotation } from "./download-quotation";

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
        <Link href="/portal" className="inline-flex items-center gap-1.5 text-[15px] font-medium text-accent hover:underline">
          <ArrowLeft size={16} strokeWidth={2} aria-hidden /> Your account
        </Link>
        <DownloadQuotation
          quotation={quotation}
          firm={{ name: firm.name, address: firm.address, gstin: firm.gstin, phone: firm.phone, bank: firm.bank }}
          owner={owner}
        />
      </div>
      <QuotationSheet quotation={quotation} firm={firm} owner={owner} />
    </main>
  );
}
