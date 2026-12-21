import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getBusinessBankOptions, getCashSummary, getExpenseHeads, getMyGodowns, getProfiles, getVehicleNames } from "@/lib/data";
import { formatINR, todayISO } from "@/lib/format";
import { ExpenseForm } from "./expense-form";

export const metadata: Metadata = { title: "New expense" };

export default function NewExpensePage({ searchParams }: PageProps<"/money/expenses/new">) {
  return (
    <div className="animate-fade-up mx-auto max-w-[640px]">
      <PageHeader back={<BackLink href="/money/expenses">Expenses</BackLink>} title="New expense" />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <FormForToday searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** ?from=cash:<holder> starts it on that person's cash (from their cash book). */
async function FormForToday({ searchParams }: { searchParams: PageProps<"/money/expenses/new">["searchParams"] }) {
  await connection();
  const from = (await searchParams).from;
  const [holders, banks, godowns, profiles, vehicles, heads] = await Promise.all([
    getCashSummary(),
    getBusinessBankOptions(),
    getMyGodowns(),
    getProfiles(),
    getVehicleNames(),
    getExpenseHeads(),
  ]);
  return (
    <ExpenseForm
      today={todayISO()}
      startFrom={typeof from === "string" ? from : undefined}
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
    />
  );
}
