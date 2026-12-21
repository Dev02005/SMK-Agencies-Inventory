import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getExpenseCashChoices, getExpenseHeads, getMyGodowns, getProfiles, getVehicleNames } from "@/lib/data";
import { formatINR, todayISO } from "@/lib/format";
import { ExpenseForm } from "../../expenses/new/expense-form";

export const metadata: Metadata = { title: "Add expense" };

/**
 * A manager's expense from staff cash (?from=cash:<holder>): from their own cash or from cash they gave someone, such as
 * a driver's diesel. It waits for the admin's approval. The admin and the account manager go to Expenses instead.
 */
export default function CashExpensePage({ searchParams }: PageProps<"/money/cash/expense">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/money/cash/expense">["searchParams"] }) {
  await connection();
  const from = (await searchParams).from;
  const start = typeof from === "string" ? from : undefined;
  const choices = await getExpenseCashChoices();
  if (choices.direct) redirect(start ? `/money/expenses/new?from=${encodeURIComponent(start)}` : "/money/expenses/new");
  const [heads, godowns, profiles, vehicles] = await Promise.all([getExpenseHeads(), getMyGodowns(), getProfiles(), getVehicleNames()]);
  const person = start?.startsWith("cash:") ? start.slice(5) : undefined;
  const backHref = person && choices.holders.some((h) => h.holder === person) ? `/money/cash/${person}` : "/money/cash";
  return (
    <>
      <PageHeader back={<BackLink href={backHref}>Cash & expenses</BackLink>} title="Add expense" subtitle="Paid from your cash, or from cash you gave someone. The admin approves it." />
      <ExpenseForm
        today={todayISO()}
        heads={heads}
        startFrom={start}
        backHref={backHref}
        waitsForApproval
        paidFrom={choices.holders.map((h) => ({ value: `cash:${h.holder}`, label: `Cash · ${h.name} (has ${formatINR(h.closing)})` }))}
        tags={{
          vehicle: vehicles,
          employee: profiles.filter((p) => p.role !== "owner").map((p) => p.fullName),
          godown: godowns.map((g) => g.name),
        }}
      />
    </>
  );
}
