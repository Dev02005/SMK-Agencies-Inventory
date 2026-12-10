import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getFirm, getParties, getProfiles } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { PaymentForm } from "../../payment-form";
import { isBuyer } from "@/lib/party-kinds";

export const metadata: Metadata = { title: "New receipt" };

export default function NewReceiptPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <PageHeader back={<BackLink href="/money">Receipts & payments</BackLink>} title="New receipt" />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <FormForToday />
      </Suspense>
    </div>
  );
}

async function FormForToday() {
  await connection();
  const [parties, profiles, firm, banks] = await Promise.all([getParties(), getProfiles(), getFirm(), getBusinessBankOptions()]);
  return (
    <PaymentForm
      kind="receipt"
      parties={parties
        .filter((p) => isBuyer(p.kind))
        .map((p) => ({ id: p.id, name: p.name, place: p.place, balance: p.balance, mobile: p.mobile }))}
      staff={profiles.filter((p) => p.role !== "driver").map((p) => ({ id: p.id, name: p.fullName }))}
      banks={banks}
      today={todayISO()}
      firm={{ name: firm.name, phone: firm.phone, address: firm.address }}
    />
  );
}
