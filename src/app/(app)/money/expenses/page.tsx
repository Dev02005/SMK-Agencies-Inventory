import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { getCurrentUser, getExpenseHeads, getExpenses, getPendingExpenses, getToday } from "@/lib/data";
import { PendingExpenses } from "./pending-expenses";
import { CashExpensesSwitch } from "../cash-expenses-switch";
import { ExpensesList } from "./expenses-list";

export const metadata: Metadata = { title: "Expenses" };

export default function ExpensesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Cash & expenses"
        settings={<PageSettings keys={["expenseHeads"]} from="/money/expenses" />}
        subtitle="Every rupee spent, by head, with the bill photo and who paid it"
        actions={
          <>
            <ButtonLink href="/money/expenses/new">New expense</ButtonLink>
          </>
        }
      />
      <CashExpensesSwitch show="expenses" />
      <Suspense fallback={<ListSkeleton />}>
        <ExpensesData />
      </Suspense>
    </div>
  );
}

async function ExpensesData() {
  const [expenses, heads, today, me, pending] = await Promise.all([getExpenses(), getExpenseHeads(), getToday(), getCurrentUser(), getPendingExpenses()]);
  return (
    <div className="space-y-4">
      <PendingExpenses expenses={pending} canDecide={me.role === "owner"} />
      <ExpensesList expenses={expenses} heads={heads} month={today.slice(0, 7)} canEdit={me.role === "owner" || me.role === "office"} canDelete={me.role === "owner"} />
    </div>
  );
}
