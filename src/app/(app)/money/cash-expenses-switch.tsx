"use client";

import { useRouter } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { canUserOpen } from "@/lib/access";
import { useUserAccess } from "@/lib/roles";

/** Whether this person may open Expenses (the owner and the office; field staff see Staff cash only). */
function useCanOpenExpenses() {
  const { role, accessPaths } = useUserAccess();
  return canUserOpen(role, "/money/expenses", accessPaths);
}

/**
 * Money › Cash & expenses: one menu item, two tabs. Staff cash is where the cash is now (who holds it); Expenses is what
 * it was spent on. A cash expense shows on both: on Expenses, and as cash out of the person who paid it.
 */
export function CashExpensesSwitch({ show }: { show: "cash" | "expenses" }) {
  const router = useRouter();
  const canOpen = useCanOpenExpenses();
  if (!canOpen) return null;
  return (
    <Segmented
      label="Staff cash or expenses"
      className="mb-4 w-full max-w-[360px]"
      value={show}
      onChange={(v) => router.push(v === "expenses" ? "/money/expenses" : "/money/cash")}
      options={[
        { value: "cash", label: "Staff cash" },
        { value: "expenses", label: "Expenses" },
      ]}
    />
  );
}

/** "New expense", for those who may record one. */
export function NewExpenseButton() {
  const canOpen = useCanOpenExpenses();
  if (!canOpen) return null;
  return <ButtonLink href="/money/expenses/new">New expense</ButtonLink>;
}
