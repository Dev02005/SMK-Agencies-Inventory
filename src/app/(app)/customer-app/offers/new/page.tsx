import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { offerFormData } from "../form-data";
import { OfferForm } from "../offer-form";

export const metadata: Metadata = { title: "Add offer" };

export default function NewOfferPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader back={<BackLink href="/customer-app/offers">Offers</BackLink>} title="Add offer" subtitle="Shown on the customer app for the days you choose" />
      <RoleGuard roles={["owner"]}>
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Form />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

async function Form() {
  return <OfferForm {...await offerFormData()} />;
}
