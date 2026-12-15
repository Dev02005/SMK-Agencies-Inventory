import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getCurrentUser, getParties, getPayments, getProfiles, getReceipts, getToday } from "@/lib/data";
import { getBankLines } from "@/lib/data/bank-lines";
import { BanksMenu } from "./banks-menu";
import { MoneyLists } from "./money-lists";
import { NewMoneyMenu } from "./new-money-menu";

export const metadata: Metadata = { title: "Receipts & payments" };

export default function MoneyPage({ searchParams }: PageProps<"/money">) {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Receipts & payments"
        subtitle="Money received from parties and paid to companies"
        actions={
          <>
            {/* Banks (owner and office): pick a bank to upload its statement. */}
            <Suspense fallback={null}>
              <Banks />
            </Suspense>
            <NewMoneyMenu />
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <MoneyData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function MoneyData({ searchParams }: { searchParams: PageProps<"/money">["searchParams"] }) {
  const [{ view }, receipts, payments, profiles, bankOptions, user] = await Promise.all([searchParams, getReceipts(), getPayments(), getProfiles(), getBusinessBankOptions(), getCurrentUser()]);
  const staff = Object.fromEntries(profiles.map((p) => [p.id, p.fullName]));
  const fieldStaff = profiles.filter((p) => p.role === "field").map((p) => p.id);
  // Bank statement entries waiting to be assigned and authorised (owner and office): shown inside each bank's group.
  const canAssign = user.role === "owner" || user.role === "office";
  const [bankLines, parties] = canAssign ? await Promise.all([getBankLines(), getParties()]) : [[], []];
  const person = (p: (typeof parties)[number]) => ({ id: p.id, name: p.name, hint: p.place, mobile: p.mobile });
  return (
    <MoneyLists
      receipts={receipts}
      payments={payments}
      staff={staff}
      fieldStaff={fieldStaff}
      month={(await getToday()).slice(0, 7)}
      banks={bankOptions}
      bankLines={bankLines}
      linePeople={{
        customers: parties.filter((p) => p.kind !== "company" && p.kind !== "lorry_owner").map(person),
        suppliers: parties.filter((p) => p.kind === "company" || p.kind === "lorry_owner").map(person),
        staff: profiles.filter((p) => p.active && p.role !== "driver").map((p) => ({ id: p.id, name: p.fullName, hint: p.role })),
      }}
      isOwner={user.role === "owner"}
      initialKind={view === "bank" ? "bank" : "cash"}
    />
  );
}

async function Banks() {
  const [user, banks] = await Promise.all([getCurrentUser(), getBusinessBankOptions()]);
  if (user.role !== "owner" && user.role !== "office") return null;
  return <BanksMenu banks={banks} />;
}
