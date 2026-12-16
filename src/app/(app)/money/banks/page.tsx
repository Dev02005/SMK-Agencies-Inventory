import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BankList } from "@/components/money/bank-list";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { notFound } from "next/navigation";
import { canUserOpen } from "@/lib/access";
import { getBankAccounts, getCurrentUser, getFirms } from "@/lib/data";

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
  // Checked here too, next to the data: the owner and office, or someone given Banks under People › access.
  const me = await getCurrentUser();
  if (!canUserOpen(me.role, "/money/banks", me.accessPaths)) notFound();
  const [accounts, firms] = await Promise.all([getBankAccounts("business"), getFirms()]);
  return <BankList accounts={accounts} firms={firms.map((f) => ({ id: f.id, name: f.name }))} />;
}
