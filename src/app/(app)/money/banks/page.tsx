import type { Metadata } from "next";
import { Suspense } from "react";
import { BankList } from "@/components/money/bank-list";
import { BankLinesPanel } from "@/components/money/bank-lines-panel";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getBankAccounts, getCurrentUser, getFirms, getParties, getProfiles } from "@/lib/data";
import { getBankLines } from "@/lib/data/bank-lines";

export const metadata: Metadata = { title: "Banks" };

export default function BanksPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Banks"
        subtitle="Business bank accounts. Open a bank and import its statement to bring in its receipts and payments."
        actions={
          <>
            <ButtonLink href="/money/banks/add">Add bank</ButtonLink>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <BankLinesForOwner />
      </Suspense>
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <Accounts />
      </Suspense>
    </div>
  );
}

/** Statement lines imported from each bank's own page, waiting to be assigned to a party and authorised; owner and office only. */
async function BankLinesForOwner() {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return null;
  const [lines, parties, profiles] = await Promise.all([getBankLines(), getParties(), getProfiles()]);
  // Shown only while imported lines wait to be assigned; with nothing waiting the page is just the banks.
  if (lines.length === 0) return null;
  const person = (p: (typeof parties)[number]) => ({ id: p.id, name: p.name, hint: p.place, mobile: p.mobile });
  return (
    <BankLinesPanel
      lines={lines}
      customers={parties.filter((p) => p.kind !== "company" && p.kind !== "lorry_owner").map(person)}
      suppliers={parties.filter((p) => p.kind === "company" || p.kind === "lorry_owner").map(person)}
      staff={profiles.filter((p) => p.active && p.role !== "driver").map((p) => ({ id: p.id, name: p.fullName, hint: p.role }))}
      isOwner={user.role === "owner"}
    />
  );
}

async function Accounts() {
  const [accounts, firms] = await Promise.all([getBankAccounts("business"), getFirms()]);
  return <BankList accounts={accounts} firms={firms.map((f) => ({ id: f.id, name: f.name }))} />;
}
