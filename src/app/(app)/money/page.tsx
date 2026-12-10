import { Landmark } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { BankLinesPanel } from "@/components/money/bank-lines-panel";
import { getBankAccounts, getCurrentUser, getParties, getPayments, getProfiles, getReceipts, getToday } from "@/lib/data";
import { getBankLines } from "@/lib/data/bank-lines";
import { MoneyLists } from "./money-lists";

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
            <ButtonLink href="/money/payments/new" variant="secondary">
              New payment
            </ButtonLink>
            <ButtonLink href="/money/receipts/new">New receipt</ButtonLink>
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
  const [receipts, payments, profiles, user] = await Promise.all([getReceipts(), getPayments(), getProfiles(), getCurrentUser()]);
  const staff = Object.fromEntries(profiles.map((p) => [p.id, p.fullName]));
  const fieldStaff = profiles.filter((p) => p.role === "field").map((p) => p.id);
  const lists = <MoneyLists receipts={receipts} payments={payments} staff={staff} fieldStaff={fieldStaff} month={(await getToday()).slice(0, 7)} />;
  if (user.role !== "owner" && user.role !== "office") return lists;
  // Owner and office: statement lines from the bank, waiting to be assigned and authorised.
  const [lines, accounts, parties] = await Promise.all([getBankLines(), getBankAccounts("business"), getParties()]);
  const person = (p: (typeof parties)[number]) => ({ id: p.id, name: p.name, hint: p.place, mobile: p.mobile });
  return (
    <>
      <BankLinesPanel
        lines={lines}
        accounts={accounts.map((a) => ({ id: a.id, bank: a.bank, name: a.name, accountNo: a.accountNo }))}
        customers={parties.filter((p) => p.kind !== "company" && p.kind !== "lorry_owner").map(person)}
        suppliers={parties.filter((p) => p.kind === "company" || p.kind === "lorry_owner").map(person)}
        staff={profiles.filter((p) => p.active && p.role !== "driver").map((p) => ({ id: p.id, name: p.fullName, hint: p.role }))}
        isOwner={user.role === "owner"}
      />
      {lists}
    </>
  );
}
