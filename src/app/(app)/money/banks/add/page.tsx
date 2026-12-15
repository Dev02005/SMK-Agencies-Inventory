import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AddBankForm } from "@/components/money/add-bank-form";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getFirms } from "@/lib/data";

export const metadata: Metadata = { title: "Add bank" };

export default function AddBankPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[680px]">
      <PageHeader
        back={<BackLink href="/money?view=bank">Receipts &amp; payments</BackLink>}
        title="Add bank"
        subtitle="A business bank account linked to its firm, account number, and IFSC."
      />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <AddBankData />
      </Suspense>
    </div>
  );
}

async function AddBankData() {
  await connection();
  const firms = await getFirms();
  return <AddBankForm firms={firms.map((f) => ({ id: f.id, name: f.name }))} />;
}
