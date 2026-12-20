import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getProfiles, getCurrentUser, getFirm, getParties, getPayments } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { PaymentForm } from "../../../payment-form";

export const metadata: Metadata = { title: "Edit payment" };

export default function EditPaymentPage({ params }: PageProps<"/money/payments/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/money/payments/[id]/edit">["params"] }) {
  const { id } = await params;
  const [payments, user] = await Promise.all([getPayments(), getCurrentUser()]);
  const payment = payments.find((p) => p.id === id);
  if (!payment) notFound();
  const header = <PageHeader back={<BackLink href="/money">Receipts & payments</BackLink>} title={`Edit payment ${payment.paymentNo}`} />;
  if (user.role !== "owner" && user.role !== "office") {
    return (
      <>
        {header}
        <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner and the office can change a payment.</div>
      </>
    );
  }
  const [parties, firm, banks, profiles] = await Promise.all([getParties(), getFirm(), getBusinessBankOptions(), getProfiles()]);
  const { partyName: _name, ...saved } = payment;
  void _name;
  return (
    <>
      {header}
      <PaymentForm
        kind="payment"
        parties={parties.filter((p) => p.kind === "company" || p.kind === "lorry_owner" || p.id === payment.partyId).map((p) => ({ id: p.id, name: p.name, place: p.place, balance: p.balance }))}
        staff={profiles.filter((p) => p.active && p.role !== "driver" && p.role !== "labour").map((p) => ({ id: p.id, name: p.fullName }))}
        banks={banks}
        today={todayISO()}
        firm={{ name: firm.name, phone: firm.phone, address: firm.address }}
        initial={saved}
      />
    </>
  );
}
