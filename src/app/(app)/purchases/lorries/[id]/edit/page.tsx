import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OwnerOnly } from "@/components/auth/owner-only";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getFirms, getLorries, getParties, getProducts, getToday } from "@/lib/data";
import { LorryPurchaseForm } from "../../new/lorry-purchase-form";

export const metadata: Metadata = { title: "Edit lorry purchase" };

/** The lorry purchase form, filled in with a saved lorry. Its sale (bills, sold out) stays as it is. Owner only. */
export default function EditLorryPurchasePage({ params }: PageProps<"/purchases/lorries/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader
        back={<BackLink href="/purchases/lorries">Lorry purchases</BackLink>}
        title="Edit lorry purchase"
        subtitle="What has been sold from it stays as it is"
      />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <OwnerOnly what="lorry purchases">
          <Form params={params} />
        </OwnerOnly>
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/purchases/lorries/[id]/edit">["params"] }) {
  const { id } = await params;
  const [lorries, firms, parties, products, today] = await Promise.all([getLorries(), getFirms(), getParties(), getProducts(), getToday()]);
  const lorry = lorries.find((l) => l.id === id);
  if (!lorry) notFound();
  return (
    <LorryPurchaseForm
      firms={firms.map((f) => ({ id: f.id, name: f.name, gstin: f.gstin }))}
      companies={parties.filter((p) => p.kind === "company").map((p) => ({ id: p.id, name: p.name, brands: p.brands }))}
      // Items since taken off the list stay, so the saved lines keep their item.
      products={products.filter((p) => p.active || lorry.lines.some((l) => l.productId === p.id))}
      today={today}
      initial={lorry}
    />
  );
}
