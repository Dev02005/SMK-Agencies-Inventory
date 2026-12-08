import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser, getFirms, getMyGodowns, getParties, getProducts, getPurchase } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { PurchaseForm } from "../../new/purchase-form";

export const metadata: Metadata = { title: "Edit purchase" };

/** The new-purchase form, filled in with a saved godown purchase; saving redoes its stock. Owner and office. */
export default function EditPurchasePage({ params }: PageProps<"/purchases/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <EditForm params={params} />
      </Suspense>
    </div>
  );
}

async function EditForm({ params }: { params: PageProps<"/purchases/[id]/edit">["params"] }) {
  const { id } = await params;
  const [purchase, user] = await Promise.all([getPurchase(id), getCurrentUser()]);
  if (!purchase || purchase.onLorry) notFound();
  const back = <BackLink href={`/purchases/${id}`}>Purchase Receipt #{purchase.purchaseNo}</BackLink>;
  if (user.role !== "owner" && user.role !== "office") {
    return (
      <>
        <PageHeader back={back} title="Edit purchase" />
        <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner and the office can change a purchase.</div>
      </>
    );
  }
  const [firms, parties, products, godowns] = await Promise.all([getFirms(), getParties(), getProducts(), getMyGodowns()]);
  return (
    <>
      <PageHeader back={back} title="Edit purchase" subtitle="Saving changes the godown stock to match" />
      <PurchaseForm
        firms={firms.map((f) => ({ id: f.id, name: f.name, gstin: f.gstin }))}
        companies={parties.filter((p) => p.kind === "company").map((p) => ({ id: p.id, name: p.name, brands: p.brands }))}
        // Items since taken off the list stay, so the saved lines keep their item.
        products={products.filter((p) => p.active || purchase.lines.some((l) => l.productId === p.id))}
        godowns={godowns}
        today={todayISO()}
        initial={purchase}
      />
    </>
  );
}
