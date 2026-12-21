import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getFirm, getMoneyAbilities, getParties, getProfiles } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { ModeChooser, modeFrom } from "../../mode-chooser";
import { PaymentForm } from "../../payment-form";
import { isBuyer } from "@/lib/party-kinds";

export const metadata: Metadata = { title: "New receipt" };

export default function NewReceiptPage({ searchParams }: PageProps<"/money/receipts/new">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <FormForToday searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Cash or bank comes from where it was opened (?mode=); without it, the choice comes first. */
async function FormForToday({ searchParams }: { searchParams: PageProps<"/money/receipts/new">["searchParams"] }) {
  await connection();
  // Staff bring cash only, collected by themselves; banks are the admin's (or whoever the admin gave Banks).
  const can = await getMoneyAbilities();
  const mode = can.banks ? modeFrom((await searchParams).mode) : "cash";
  const header = (
    <PageHeader
      back={<BackLink href={mode === "bank" ? "/money?view=bank" : "/money"}>Receipts & payments</BackLink>}
      title={mode ? `New ${mode} receipt` : "New receipt"}
      subtitle={mode ? undefined : "Cash or bank?"}
    />
  );
  if (!mode)
    return (
      <>
        {header}
        <ModeChooser kind="receipt" />
      </>
    );
  const [parties, profiles, firm, banks] = await Promise.all([getParties(), getProfiles(), getFirm(), getBusinessBankOptions()]);
  return (
    <>
      {header}
    <PaymentForm
      kind="receipt"
      parties={parties
        .filter((p) => isBuyer(p.kind))
        .map((p) => ({ id: p.id, name: p.name, place: p.place, balance: p.balance, mobile: p.mobile }))}
      staff={can.banks ? profiles.filter((p) => p.role !== "driver").map((p) => ({ id: p.id, name: p.fullName })) : []}
      banks={can.banks ? banks : []}
      today={todayISO()}
      firm={{ name: firm.name, phone: firm.phone, address: firm.address }}
      fixedMode={mode}
    />
    </>
  );
}
