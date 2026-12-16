import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BankList } from "@/components/money/bank-list";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getBankAccounts, getFirms } from "@/lib/data";

export const metadata: Metadata = { title: "Banks" };

/**
 * Money › Receipts & payments › Banks: every business bank account in the records, by firm. Open one to upload its
 * statement (its entries then wait in that bank's group on the Bank list of Receipts & payments); Add bank adds one.
 */
export default function BanksPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        back={<BackLink href="/money?view=bank">Receipts & payments</BackLink>}
        title="Banks"
        subtitle="Your business bank accounts. Open a bank to upload its statement."
        actions={
          <ButtonLink href="/money/banks/add" icon={Plus}>
            Add bank
          </ButtonLink>
        }
      />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Accounts />
      </Suspense>
    </div>
  );
}

async function Accounts() {
  const [accounts, firms] = await Promise.all([getBankAccounts("business"), getFirms()]);
  return <BankList accounts={accounts} firms={firms.map((f) => ({ id: f.id, name: f.name }))} />;
}
