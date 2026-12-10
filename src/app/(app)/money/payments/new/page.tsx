import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getFirm, getParties } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { PaymentForm } from "../../payment-form";

export const metadata: Metadata = { title: "New payment" };

export default function NewPaymentPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <PageHeader back={<BackLink href="/money">Receipts & payments</BackLink>} title="New payment" />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <FormForToday />
      </Suspense>
    </div>
  );
}

async function FormForToday() {
  await connection();
  const [parties, firm, banks] = await Promise.all([getParties(), getFirm(), getBusinessBankOptions()]);
  return (
    <PaymentForm
      kind="payment"
      parties={parties
        .filter((p) => p.kind === "company" || p.kind === "lorry_owner")
        .map((p) => ({ id: p.id, name: p.name, place: p.place, balance: p.balance }))}
      staff={[]}
      banks={banks}
      today={todayISO()}
      firm={{ name: firm.name, phone: firm.phone, address: firm.address }}
    />
  );
}
