import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser, getFaqs } from "@/lib/data";
import { FaqManager } from "./faq-manager";

export const metadata: Metadata = { title: "FAQ" };

/** Settings › FAQ: answers to common customer & staff questions, with edit controls for owner & office. */
export default function FaqSettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader
        back={<BackLink href="/settings">Settings</BackLink>}
        title="Frequently Asked Questions"
        subtitle="Common answers on ordering, pricing, deliveries, payments, and accounts. Visible items also show on the Customer App."
      />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <FaqContent />
      </Suspense>
    </div>
  );
}

async function FaqContent() {
  const [items, me] = await Promise.all([getFaqs(), getCurrentUser()]);
  const canEdit = me.role === "owner" || me.role === "office";
  return <FaqManager initialItems={items} canEdit={canEdit} />;
}
