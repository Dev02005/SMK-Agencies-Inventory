import { Landmark } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getBusinessBankOptions, getPayments, getProfiles, getReceipts, getToday } from "@/lib/data";
import { MoneyLists } from "./money-lists";
import { NewMoneyMenu } from "./new-money-menu";

export const metadata: Metadata = { title: "Receipts & payments" };

export default function MoneyPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Receipts & payments"
        subtitle="Money received from parties and paid to companies"
        actions={
          <>
            <RoleGuard roles={["owner", "office"]} fallback={<></>}>
              <ButtonLink href="/money/banks" variant="secondary" icon={Landmark}>
                Banks
              </ButtonLink>
            </RoleGuard>
            <NewMoneyMenu />
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <MoneyData />
      </Suspense>
    </div>
  );
}

async function MoneyData() {
  const [receipts, payments, profiles, bankOptions] = await Promise.all([getReceipts(), getPayments(), getProfiles(), getBusinessBankOptions()]);
  const staff = Object.fromEntries(profiles.map((p) => [p.id, p.fullName]));
  const fieldStaff = profiles.filter((p) => p.role === "field").map((p) => p.id);
  return <MoneyLists receipts={receipts} payments={payments} staff={staff} fieldStaff={fieldStaff} month={(await getToday()).slice(0, 7)} banks={bankOptions} />;
}
