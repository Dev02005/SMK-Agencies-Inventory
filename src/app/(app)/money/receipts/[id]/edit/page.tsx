import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getCurrentUser, getFirm, getParties, getProfiles, getReceipts } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { isBuyer } from "@/lib/party-kinds";
import { PaymentForm } from "../../../payment-form";

export const metadata: Metadata = { title: "Edit receipt" };

export default function EditReceiptPage({ params }: PageProps<"/money/receipts/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/money/receipts/[id]/edit">["params"] }) {
  const { id } = await params;
  const [receipts, user] = await Promise.all([getReceipts(), getCurrentUser()]);
  const receipt = receipts.find((r) => r.id === id);
  if (!receipt) notFound();
  const header = <PageHeader back={<BackLink href="/money">Receipts & payments</BackLink>} title={`Edit receipt ${receipt.receiptNo}`} />;
  if (user.role !== "owner" && user.role !== "office") {
    return (
      <>
        {header}
        <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner and the office can change a receipt.</div>
      </>
    );
  }
  const [parties, profiles, firm, banks] = await Promise.all([getParties(), getProfiles(), getFirm(), getBusinessBankOptions()]);
  const { partyName: _name, ...saved } = receipt;
  void _name;
  return (
    <>
      {header}
      <PaymentForm
        kind="receipt"
        parties={parties.filter((p) => isBuyer(p.kind) || p.id === receipt.partyId).map((p) => ({ id: p.id, name: p.name, place: p.place, balance: p.balance, mobile: p.mobile }))}
        staff={profiles.filter((p) => p.role !== "driver" && p.role !== "labour").map((p) => ({ id: p.id, name: p.fullName }))}
        banks={banks}
        today={todayISO()}
        firm={{ name: firm.name, phone: firm.phone, address: firm.address }}
        initial={saved}
      />
    </>
  );
}
