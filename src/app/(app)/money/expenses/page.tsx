import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser, getExpenseHeads, getExpenses, getToday } from "@/lib/data";
import { CashExpensesSwitch } from "../cash-expenses-switch";
import { ExpensesList } from "./expenses-list";

export const metadata: Metadata = { title: "Expenses" };

export default function ExpensesPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Cash & expenses"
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
  const [expenses, heads, today, me] = await Promise.all([getExpenses(), getExpenseHeads(), getToday(), getCurrentUser()]);
  return <ExpensesList expenses={expenses} heads={heads} month={today.slice(0, 7)} canEdit={me.role === "owner" || me.role === "office"} canDelete={me.role === "owner"} />;
}
