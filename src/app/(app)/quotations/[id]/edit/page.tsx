import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getParties, getProducts, getQuotation, getQuotationTerms, getToday, isOwnQuotation } from "@/lib/data";
import { isBuyer } from "@/lib/party-kinds";
import { QuotationForm } from "../../new/quotation-form";

export const metadata: Metadata = { title: "Edit quotation" };

export default function EditQuotationPage({ params }: PageProps<"/quotations/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <EditForm params={params} />
      </Suspense>
    </div>
  );
}

async function EditForm({ params }: { params: PageProps<"/quotations/[id]/edit">["params"] }) {
  const { id } = await params;
  const [quotation, own] = await Promise.all([getQuotation(id), isOwnQuotation(id)]);
  // The kept samples open but can't be changed.
  if (!quotation || !own) notFound();
  const [parties, products, terms, today] = await Promise.all([getParties(), getProducts(), getQuotationTerms(), getToday()]);
  const clients = parties
    .filter((p) => isBuyer(p.kind))
    .map((p) => ({ id: p.id, name: p.name, place: p.place, gstin: p.gstin, mobile: p.mobile, email: p.email }));

  return (
    <>
      <PageHeader back={<BackLink href={`/quotations/${id}`}>Quotation {quotation.quoteNo}</BackLink>} title="Edit quotation" />
      {quotation.portalSharedAt && (
        <p className="mb-4 rounded-2xl bg-accent-soft px-4 py-3 text-[14px] text-accent">
          This quotation is in {quotation.clientName}&apos;s account. They will see your changes as soon as you save.
        </p>
      )}
      <QuotationForm
        clients={clients}
        // Items since taken off the list stay, so the saved lines keep their item.
        products={products.filter((p) => p.active || quotation.lines.some((l) => l.productId === p.id))}
        today={today}
        quoteNo={quotation.quoteNo}
        terms={terms}
        initial={quotation}
      />
    </>
  );
}
