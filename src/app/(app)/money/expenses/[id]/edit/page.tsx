import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getCashSummary, getCurrentUser, getExpenseHeads, getExpenses, getMyGodowns, getProfiles, getVehicleNames } from "@/lib/data";
import { formatINR, todayISO } from "@/lib/format";
import { ExpenseForm } from "../../new/expense-form";

export const metadata: Metadata = { title: "Edit expense" };

export default function EditExpensePage({ params }: PageProps<"/money/expenses/[id]/edit">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: PageProps<"/money/expenses/[id]/edit">["params"] }) {
  const { id } = await params;
  const [expenses, user] = await Promise.all([getExpenses(), getCurrentUser()]);
  const expense = expenses.find((e) => e.id === id);
  if (!expense) notFound();
  const header = <PageHeader back={<BackLink href="/money/expenses">Expenses</BackLink>} title="Edit expense" />;
  if (user.role !== "owner" && user.role !== "office") {
    return (
      <>
        {header}
        <div className="surface px-6 py-12 text-center text-[15px] text-ink-secondary">Only the owner and the office can change an expense.</div>
      </>
    );
  }
  const [holders, banks, godowns, profiles, vehicles, heads] = await Promise.all([
    getCashSummary(),
    getBusinessBankOptions(),
    getMyGodowns(),
    getProfiles(),
    getVehicleNames(),
    getExpenseHeads(),
  ]);
  const { paidFromLabel: _label, headLabel: _headLabel, ...saved } = expense;
  void _label;
  void _headLabel;
  return (
    <>
      {header}
      <ExpenseForm
        today={todayISO()}
        heads={heads}
        paidFrom={[
          { value: "cash:office", label: "Cash · Admin" },
        ...holders.map((h) => ({ value: `cash:${h.holder}`, label: `Cash · ${h.name} (has ${formatINR(h.closing)})` })),
          ...banks.map((b) => ({
            value: b.id,
            label: [b.name, b.accountNo, b.ifsc && `IFSC ${b.ifsc}`, b.firmName].filter(Boolean).join(" · "),
          })),
        ]}
        tags={{
          vehicle: vehicles,
          employee: profiles.filter((p) => p.role !== "owner").map((p) => p.fullName),
          godown: godowns.map((g) => g.name),
        }}
        initial={saved}
      />
    </>
  );
}
