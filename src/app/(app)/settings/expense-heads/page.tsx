import type { Metadata } from "next";
import { SettingsBack } from "@/components/ui/page-settings";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getExpenseHeads } from "@/lib/data";
import { ExpenseHeadsManager } from "./expense-heads-manager";

export const metadata: Metadata = { title: "Expense heads" };

/** Settings › Expense heads: add, rename or remove expense categories used across Money › Expenses and Reports. */
export default function ExpenseHeadsSettingsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px] space-y-4">
      <PageHeader
        back={<SettingsBack href="/money/expenses" label="Cash & expenses" />}
        title="Expense heads"
        subtitle="Categories shown when recording an expense or filtering the expense report"
      />
      <RoleGuard roles={["owner", "office"]}>
        <Suspense fallback={<ListSkeleton rows={6} />}>
          <Content />
        </Suspense>
      </RoleGuard>
    </div>
  );
}

async function Content() {
  const heads = await getExpenseHeads();
  return <ExpenseHeadsManager initial={heads} />;
}
