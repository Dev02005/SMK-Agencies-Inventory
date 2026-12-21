import { CircleAlert, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { PageHeader } from "@/components/ui/page-header";
import { RowActions } from "@/components/ui/row-actions";
import { cn } from "@/lib/cn";
import { getCashBook, getCurrentUser, getExpenseCashChoices, type CashEntry, type CashStatementLine } from "@/lib/data";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { roleLabels } from "@/lib/labels";
import { pageDateFilter } from "@/lib/page-dates";
import { deleteMoneyRecordAction } from "../../actions";
import { deleteCashHandoverAction } from "../actions";

export const metadata: Metadata = { title: "Cash book" };

export default function CashBookPage({ params, searchParams }: PageProps<"/money/cash/[holder]">) {
  return (
    <div className="animate-fade-up">
      <BackLink href="/money/cash">Cash & expenses</BackLink>
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <CashBook params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const signed = (n: number) => (n >= 0 ? `+ ${formatINR(n)}` : `− ${formatINR(-n)}`);

/** Where a line's name points: a person's or the office's cash book. */
const holderHref = (holder?: string) => (holder && !holder.startsWith("bank:") && holder !== "admin" ? `/money/cash/${holder}` : undefined);

/** One line of the denomination: + or −, its total, and who or what it was with underneath. */
function Line({ sign, label, line }: { sign: "+" | "−"; label: string; line: CashStatementLine }) {
  if (line.total === 0) return null;
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] text-ink">
          <span className={cn("mr-2 inline-block w-3 font-semibold", sign === "+" ? "text-good" : "text-ink-secondary")}>{sign}</span>
          {label}
        </span>
        <span className={cn("text-[16px] font-medium tabular-nums", sign === "+" ? "text-good" : "text-ink")}>{formatINR(line.total)}</span>
      </div>
      <ul className="mt-1 space-y-0.5 pl-5 text-[13px] text-ink-secondary">
        {line.parts.slice(0, 8).map((p) => {
          const href = holderHref(p.holder);
          return (
            <li key={`${p.holder ?? ""}-${p.name}`} className="flex justify-between gap-3">
              {href ? (
                <Link href={href} className="truncate hover:text-link hover:underline">
                  {p.name}
                </Link>
              ) : (
                <span className="truncate">{p.name}</span>
              )}
              <span className="tabular-nums">{formatINR(p.amount)}</span>
            </li>
          );
        })}
        {line.parts.length > 8 && <li>and {line.parts.length - 8} more</li>}
      </ul>
    </li>
  );
}

async function CashBook({ params, searchParams }: Pick<PageProps<"/money/cash/[holder]">, "params" | "searchParams">) {
  const { holder } = await params;
  const dates = await pageDateFilter(searchParams);
  const [book, me, choices] = await Promise.all([getCashBook(holder, { from: dates.from, to: dates.to }), getCurrentUser(), getExpenseCashChoices()]);
  if (!book) notFound();
  const s = book.statement;
  const isOffice = book.holder === "office";
  const admin = me.role === "owner" || me.role === "office";
  const own = me.id === book.holder;
  const canSpend = choices.holders.some((h) => h.holder === book.holder);

  // Receipts, payments and expenses: the owner and the office edit them, the owner deletes them. Cash moved between
  // people: the same, from Give or take back cash.
  const editHref = (r: NonNullable<CashEntry["record"]>) =>
    r.type === "handover" ? `/money/cash/move/${r.id}` : `/money/${{ receipt: "receipts", payment: "payments", expense: "expenses" }[r.type]}/${r.id}/edit`;
  const actions = (e: CashEntry) =>
    e.record && admin ? (
      <RowActions
        what={e.description}
        editHref={editHref(e.record)}
        onDelete={
          me.role !== "owner"
            ? undefined
            : e.record.type === "handover"
              ? deleteCashHandoverAction.bind(null, e.record.id)
              : deleteMoneyRecordAction.bind(null, e.record.type, e.record.id)
        }
      />
    ) : null;

  const withWord = isOffice ? "In the office box" : "With them";
  const holding = isOffice ? "in the office box" : `with ${book.name}`;

  return (
    <>
      <PageHeader
        title={book.name}
        subtitle={isOffice ? "Office cash box" : `${roleLabels[book.role]} · holds ${formatINR(book.days[0]?.closing ?? 0)} now`}
        actions={
          <div className="flex flex-wrap gap-2">
            {admin && !isOffice && <ButtonLink href={`/money/cash/move?from=office&to=${book.holder}`}>Give cash</ButtonLink>}
            {admin && !isOffice && (
              <ButtonLink variant="secondary" href={`/money/cash/move?from=${book.holder}&to=office`}>
                Take back
              </ButtonLink>
            )}
            {!admin && own && (
              <ButtonLink variant="secondary" href={`/money/cash/move?from=${book.holder}`}>
                Hand over cash
              </ButtonLink>
            )}
            {(admin || canSpend) && (
              <ButtonLink variant={admin && !isOffice ? "secondary" : "primary"} href={`${admin ? "/money/expenses/new" : "/money/cash/expense"}?from=cash:${book.holder}`}>
                Add expense
              </ButtonLink>
            )}
          </div>
        }
      />

      <DataTools title={`Cash book ${book.name}`} />

      <section className="surface mt-4 p-5 md:p-6" aria-labelledby="denomination">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="denomination" className="text-[20px] font-semibold tracking-[-0.3px] text-ink">
            Denomination
          </h2>
          <span className="text-[13px] text-ink-secondary">{dates.label}</span>
        </div>

        <ul className="mt-3 divide-y divide-hairline">
          <li className="flex items-baseline justify-between gap-3 py-2.5">
            <span className="text-[15px] text-ink">{s.from ? `${withWord} before ${formatDate(s.from)}` : `${withWord} at the start`}</span>
            <span className="text-[16px] font-medium tabular-nums text-ink">{formatINR(s.opening)}</span>
          </li>
          <Line sign="+" label="Collected from customers" line={s.collected} />
          <Line sign="+" label={isOffice ? "Received from staff and the admin" : "Received (given to them)"} line={s.received} />
          <Line sign="−" label="Spent on expenses" line={s.spent} />
          <Line sign="−" label="Paid to suppliers" line={s.paid} />
          <Line sign="−" label="Given to others" line={s.given} />
          <Line sign="−" label="Submitted to the office" line={s.submitted} />
          <Line sign="−" label="Deposited in banks" line={s.deposited} />
          <li className="flex items-baseline justify-between gap-3 pt-3">
            <span className="text-[16px] font-semibold text-ink">{s.to ? `${withWord} on ${formatDate(s.to)}` : `${withWord} now`}</span>
            <span className={cn("text-[28px] font-semibold tabular-nums tracking-[-0.4px]", s.closing < 0 ? "text-danger" : "text-ink")}>{formatINR(s.closing)}</span>
          </li>
        </ul>

        {s.tallies ? (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-good">
            <CircleCheck size={15} aria-hidden /> Tallies: every rupee above adds up to the {formatINR(s.closing)} {holding}.
          </p>
        ) : (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-danger">
            <CircleAlert size={15} aria-hidden /> These figures don&apos;t add up. Please tell the developer before using them.
          </p>
        )}
        {s.closing < 0 && (
          <p className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-[13px] text-danger">
            Below nothing: more went out than came in. An entry is missing, such as cash given to them that wasn&apos;t written down.
          </p>
        )}

        {s.pending.total > 0 && (
          <div className="mt-4 rounded-2xl bg-warning-soft px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-medium text-ink">Waiting for the admin&apos;s approval</span>
              <span className="text-[16px] font-semibold tabular-nums text-ink">− {formatINR(s.pending.total)}</span>
            </div>
            <p className="mt-0.5 text-[13px] text-ink-secondary">
              Not counted above yet. If approved, {formatINR(fromPaiseSafe(book.days[0]?.closing ?? 0, s.pending.total))} stays {holding}.{" "}
              <Link href="/money/expenses" className="text-link hover:underline">
                {me.role === "owner" ? "Approve or reject" : "See them"}
              </Link>
            </p>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.3px] text-ink">Day by day</h2>
          <DataTable
            rows={book.days.filter((d) => inDateFilter(d.date, dates))}
            empty="No days in these dates."
            rowKey={(d) => d.date}
            mobile={(d) => ({
              title: formatDate(d.date),
              subtitle: `${formatINR(d.opening)} + ${formatINR(d.cashIn)} − ${formatINR(d.cashOut)}`,
              value: formatINR(d.closing),
            })}
            columns={[
              { key: "date", header: "Date", cell: (d) => formatShortDate(d.date), className: "whitespace-nowrap" },
              { key: "opening", header: "Opening", align: "right", cell: (d) => formatINR(d.opening) },
              { key: "in", header: "In", align: "right", cell: (d) => (d.cashIn ? formatINR(d.cashIn) : "") },
              { key: "out", header: "Out", align: "right", cell: (d) => (d.cashOut ? formatINR(d.cashOut) : "") },
              { key: "closing", header: "Closing", align: "right", cell: (d) => <span className="font-medium">{formatINR(d.closing)}</span> },
            ]}
          />
        </div>
        <div>
          <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.3px] text-ink">Every entry</h2>
          <DataTable
            rows={book.entries.filter((e) => inDateFilter(e.date, dates))}
            empty="No entries in these dates."
            rowKey={(e) => (e.record ? `${e.record.type}-${e.record.id}` : `${e.date}-${e.description}-${e.amount}`)}
            mobile={(e) => ({
              title: e.description,
              subtitle: formatShortDate(e.date),
              value: <span className={e.amount > 0 ? "text-good" : undefined}>{signed(e.amount)}</span>,
              meta: actions(e),
            })}
            columns={[
              { key: "date", header: "Date", cell: (e) => formatShortDate(e.date), className: "whitespace-nowrap text-ink-secondary" },
              {
                key: "what",
                header: "Entry",
                cell: (e) => {
                  const href = holderHref(e.withHolder) ?? e.href;
                  return href ? (
                    <Link href={href} className="hover:text-link hover:underline">
                      {e.description}
                    </Link>
                  ) : (
                    e.description
                  );
                },
              },
              { key: "amount", header: "Amount", align: "right", cell: (e) => <span className={cn("whitespace-nowrap", e.amount > 0 && "text-good")}>{signed(e.amount)}</span> },
              { key: "actions", header: "", srHeader: "Edit or delete", align: "right", cell: actions, className: "w-[88px] whitespace-nowrap" },
            ]}
          />
        </div>
      </div>
    </>
  );
}

/** What stays once the waiting expenses are approved, added in paise. */
function fromPaiseSafe(closing: number, pending: number) {
  return (Math.round(closing * 100) - Math.round(pending * 100)) / 100;
}
