import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getOffer } from "@/lib/data";
import { offerFormData } from "../../form-data";
import { OfferForm } from "../../offer-form";

export const metadata: Metadata = { title: "Edit offer" };

export default function EditOfferPage({ params }: PageProps<"/customer-app/offers/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px]">
      <RoleGuard roles={["owner"]}>
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Form params={params} />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/customer-app/offers/[id]/edit">["params"] }) {
  const { id } = await params;
  const [offer, data] = await Promise.all([getOffer(id), offerFormData()]);
  if (!offer) notFound();
  return (
    <>
      <PageHeader back={<BackLink href="/customer-app/offers">Offers &amp; points</BackLink>} title={`Edit ${offer.title}`} />
      <OfferForm {...data} initial={offer} />
    </>
  );
}
