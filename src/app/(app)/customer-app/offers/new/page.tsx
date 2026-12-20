import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import type { OfferKind } from "@/lib/data/types";
import { offerFormData } from "../form-data";
import { OfferForm } from "../offer-form";

export const metadata: Metadata = { title: "Add offer" };

const kinds: OfferKind[] = ["percent", "amount", "free_item", "points", "custom"];

export default function NewOfferPage({ searchParams }: PageProps<"/customer-app/offers/new">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[1100px]">
      <PageHeader back={<BackLink href="/customer-app/offers">Offers &amp; points</BackLink>} title="New offer" subtitle="Six short steps. Customers see it on their app for the days you choose." />
      <RoleGuard roles={["owner"]}>
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

/** ?kind= opens the form on the kind of offer picked on the Offers page. */
async function Form({ searchParams }: { searchParams: PageProps<"/customer-app/offers/new">["searchParams"] }) {
  const [{ kind }, data] = await Promise.all([searchParams, offerFormData()]);
  const startKind = kinds.find((k) => k === kind);
  return <OfferForm {...data} startKind={startKind} />;
}
