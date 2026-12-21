import { ChevronRight, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Today } from "@/components/ui/today";
import { cn } from "@/lib/cn";
import { getCashSummary, getCurrentUser, getEmployees, getExpenseCashChoices, getPendingExpenses } from "@/lib/data";
import { formatINR } from "@/lib/format";
import { roleLabels } from "@/lib/labels";
import { CashExpensesSwitch } from "../cash-expenses-switch";

export const metadata: Metadata = { title: "Staff cash" };

export default function StaffCashPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader title="Cash & expenses" subtitle={<>Cash with each person now. Pick someone to give them cash or add their expense · <Today fallback="today" /></>} />
      <CashExpensesSwitch show="cash" />
      <Suspense fallback={<ListSkeleton />}>
        <CashSummary />
      </Suspense>
    </div>
  );
}

const roleOrder = ["office", "field", "godown", "driver"];
const paise = (n: number) => Math.round(n * 100);

async function CashSummary() {
  const [holders, employees, me, choices, pending] = await Promise.all([getCashSummary(), getEmployees(), getCurrentUser(), getExpenseCashChoices(), getPendingExpenses()]);
  const admin = me.role === "owner" || me.role === "office";
  const canSpend = new Set(choices.holders.map((h) => h.holder));
  const designation = new Map(employees.map((e) => [e.profileId, e.designation]));
  const workOf = (h: (typeof holders)[number]) => designation.get(h.holder) ?? roleLabels[h.role];
  const withStaff = holders.filter((h) => h.holder !== "office").reduce((s, h) => s + paise(h.closing), 0) / 100;
  const office = holders.find((h) => h.holder === "office");
  const pendingTotal = pending.reduce((s, e) => s + paise(e.amount), 0) / 100;

  // Grouped by their work, as on People: the office box first, then each designation (sales, godown, drivers…).
  const people = holders.filter((h) => h.holder !== "office");
  const groups = [...new Set(people.map(workOf))]
    .map((name) => ({ name, list: people.filter((h) => workOf(h) === name) }))
    .sort((a, b) => roleOrder.indexOf(a.list[0].role) - roleOrder.indexOf(b.list[0].role) || a.name.localeCompare(b.name));

  const card = (h: (typeof holders)[number]) => {
    const isOffice = h.holder === "office";
    return (
      <li key={h.holder} className="surface flex flex-col p-5 transition hover:shadow-raised">
        <Link href={`/money/cash/${h.holder}`} className="group block">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[17px] font-semibold tracking-[-0.3px] text-ink group-hover:text-accent">{h.name}</p>
              <p className="text-[13px] text-ink-secondary">{isOffice ? "Office cash box" : workOf(h)}</p>
            </div>
            <ChevronRight size={18} strokeWidth={1.75} className="mt-1 shrink-0 text-ink-tertiary" aria-hidden />
          </div>
          <p className="mt-3 text-[13px] text-ink-secondary">{isOffice ? "In the box now" : "With them now"}</p>
          <p className={cn("text-[28px] font-semibold tabular-nums tracking-[-0.4px]", h.closing < 0 ? "text-danger" : "text-ink")}>{formatINR(h.closing)}</p>
          <p className="mt-1 text-[13px] tabular-nums text-ink-secondary">
            Today <span className="text-good">+ {formatINR(h.cashIn)}</span> · − {formatINR(h.cashOut)}
          </p>
        </Link>
        {(admin || canSpend.has(h.holder)) && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-hairline pt-3">
            {admin && !isOffice && (
              <ButtonLink size="sm" href={`/money/cash/move?from=office&to=${h.holder}`}>
                Give cash
              </ButtonLink>
            )}
            <ButtonLink size="sm" variant="secondary" href={`${admin ? "/money/expenses/new" : "/money/cash/expense"}?from=cash:${h.holder}`}>
              Add expense
            </ButtonLink>
            {admin && !isOffice && h.closing > 0 && (
              <ButtonLink size="sm" variant="ghost" href={`/money/cash/move?from=${h.holder}&to=office`}>
                Take back
              </ButtonLink>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <StatRow>
        <StatCard label="With staff now" value={formatINR(withStaff)} />
        <StatCard label="Office cash box" value={formatINR(office?.closing ?? 0)} />
        <StatCard label="Waiting for approval" value={pending.length} tone={pending.length ? "warning" : "good"} hint={pending.length ? formatINR(pendingTotal) : "nothing waiting"} />
      </StatRow>

      {pending.length > 0 && (
        <Link href="/money/expenses" className="flex items-center gap-3 rounded-2xl bg-warning-soft px-4 py-3 text-[14px] text-ink hover:underline">
          <Clock size={17} className="shrink-0 text-warning" aria-hidden />
          {pending.length} {pending.length === 1 ? "expense is" : "expenses are"} waiting for {me.role === "owner" ? "your" : "the admin's"} approval ({formatINR(pendingTotal)}).
        </Link>
      )}

      {office && (
        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold tracking-[-0.3px] text-ink">Office</h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{card(office)}</ul>
        </section>
      )}

      {groups.map((g) => (
        <section key={g.name} className="space-y-3 pt-1">
          <h2 className="flex items-baseline gap-2 text-[20px] font-semibold tracking-[-0.3px] text-ink">
            {g.name}
            <span className="text-[15px] font-normal text-ink-secondary">{g.list.length}</span>
          </h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{g.list.map(card)}</ul>
        </section>
      ))}
    </div>
  );
}
