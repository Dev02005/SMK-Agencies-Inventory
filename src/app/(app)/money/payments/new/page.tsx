import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getProfiles, getFirm, getParties } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { ModeChooser, modeFrom } from "../../mode-chooser";
import { PaymentForm } from "../../payment-form";

export const metadata: Metadata = { title: "New payment" };

export default function NewPaymentPage({ searchParams }: PageProps<"/money/payments/new">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <FormForToday searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Cash or bank comes from where it was opened (?mode=); without it, the choice comes first. */
async function FormForToday({ searchParams }: { searchParams: PageProps<"/money/payments/new">["searchParams"] }) {
  await connection();
  const mode = modeFrom((await searchParams).mode);
  const header = (
    <PageHeader
      back={<BackLink href={mode === "bank" ? "/money?view=bank" : "/money"}>Receipts & payments</BackLink>}
      title={mode ? `New ${mode} payment` : "New payment"}
      subtitle={mode ? undefined : "Cash or bank?"}
    />
  );
  if (!mode)
    return (
      <>
        {header}
        <ModeChooser kind="payment" />
      </>
    );
  const [parties, firm, banks, profiles] = await Promise.all([getParties(), getFirm(), getBusinessBankOptions(), getProfiles()]);
  return (
    <>
      {header}
    <PaymentForm
      kind="payment"
      parties={parties
        .filter((p) => p.kind === "company" || p.kind === "lorry_owner")
        .map((p) => ({ id: p.id, name: p.name, place: p.place, balance: p.balance }))}
      staff={profiles.filter((p) => p.active && p.role !== "driver" && p.role !== "labour").map((p) => ({ id: p.id, name: p.fullName }))}
      banks={banks}
      today={todayISO()}
      firm={{ name: firm.name, phone: firm.phone, address: firm.address }}
      fixedMode={mode}
    />
    </>
  );
}
