import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getPartyTypes, getProducts } from "@/lib/data";
import { categoryLabel } from "@/lib/product-options";
import { LeadForm } from "./lead-form";

export const metadata: Metadata = { title: "New lead" };

export default function NewLeadPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <PageHeader back={<BackLink href="/leads">Leads</BackLink>} title="New lead" subtitle="Saved straight away for the owner to review" />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <NewLeadForm />
      </Suspense>
    </div>
  );
}

async function NewLeadForm() {
  const [kinds, products] = await Promise.all([getPartyTypes(), getProducts()]);
  // Every category a product is saved under (cement, steel, and any added later), cement and steel first.
  const rank = (k: string) => (k === "cement" ? 0 : k === "steel" ? 1 : 2);
  const categories = [...new Set(products.filter((p) => p.active).map((p) => p.category).filter(Boolean))]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((value) => ({ value, label: categoryLabel(value) }));
  return <LeadForm kinds={kinds} categories={categories} products={products.filter((p) => p.active)} />;
}
