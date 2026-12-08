"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { DateFilterBar, useDateFilter } from "@/components/ui/date-filter";
import { FilterChips } from "@/components/ui/filters";
import { cn } from "@/lib/cn";
import type { Activity, ActivityKind } from "@/lib/data";
import { inDateFilter, salesPresets } from "@/lib/date-filter";
import { addDaysISO, formatDate, formatINR, todayISO } from "@/lib/format";

/** Sales in the chart: the app's indigo. Purchases: the saffron of the SKA logo. Checked for colour blindness. */
const SALES_COLOUR = "var(--accent)";
const PURCHASES_COLOUR = "var(--brand)";

const kindInfo: Record<ActivityKind, { label: string; tone: ChipTone }> = {
  sale: { label: "Sale", tone: "accent" },
  lorry_sale: { label: "Lorry sale", tone: "accent" },
  purchase: { label: "Purchase", tone: "neutral" },
  lorry_purchase: { label: "Lorry purchase", tone: "neutral" },
  receipt: { label: "Received", tone: "good" },
  payment: { label: "Paid", tone: "warning" },
  expense: { label: "Expense", tone: "warning" },
};

type Show = "all" | "sales" | "purchases" | "in" | "out";
const showKinds: Record<Show, ActivityKind[]> = {
  all: ["sale", "lorry_sale", "purchase", "lorry_purchase", "receipt", "payment", "expense"],
  sales: ["sale", "lorry_sale"],
  purchases: ["purchase", "lorry_purchase"],
  in: ["receipt"],
  out: ["payment", "expense"],
};

const sum = (items: Activity[]) => items.reduce((s, a) => s + a.amount, 0);
const isSale = (a: Activity) => (a.kind === "sale" || a.kind === "lorry_sale") && !a.pending;
const isPurchase = (a: Activity) => a.kind === "purchase" || a.kind === "lorry_purchase";

/**
 * The owner's dashboard for the dates picked (Today unless changed): figures, a day-by-day chart of sales and
 * purchases, where the money went, and every transaction in those dates.
 */
export function BusinessAnalytics({ activity }: { activity: Activity[] }) {
  const filter = useDateFilter(salesPresets);
  const inRange = useMemo(() => activity.filter((a) => inDateFilter(a.date, filter)), [activity, filter]);

  const sales = inRange.filter(isSale);
  const purchases = inRange.filter(isPurchase);
  const received = inRange.filter((a) => a.kind === "receipt");
  const paid = inRange.filter((a) => a.kind === "payment");
  const spent = inRange.filter((a) => a.kind === "expense");
  const moneyIn = sum(received);
  const moneyOut = sum(paid) + sum(spent);
  const net = moneyIn - moneyOut;

  return (
    <div className="space-y-4">
      <DateFilterBar presets={salesPresets} shallow />
      <p className="text-[13px] text-ink-secondary">Showing {filter.label}</p>

      <StatRow label="Figures for these dates" className="md:[grid-template-columns:repeat(5,minmax(0,1fr))]">
        <StatCard label="Sales" value={formatINR(sum(sales))} hint={`${sales.length} ${sales.length === 1 ? "bill" : "bills"}`} />
        <StatCard label="Purchases" value={formatINR(sum(purchases))} hint={`${purchases.length} ${purchases.length === 1 ? "purchase" : "purchases"}`} />
        <StatCard label="Money received" value={formatINR(moneyIn)} hint={`${received.length} ${received.length === 1 ? "receipt" : "receipts"}`} />
        <StatCard label="Money paid out" value={formatINR(moneyOut)} hint={`${formatINR(sum(spent))} on expenses`} />
        <StatCard label="Net cash" value={`${net < 0 ? "−" : ""}${formatINR(Math.abs(net))}`} hint="Received minus paid out" tone={net < 0 ? "danger" : net > 0 ? "good" : undefined} />
      </StatRow>

      <div className="grid gap-4 lg:grid-cols-3">
        <SalesChart activity={activity} from={filter.from} to={filter.to} className="lg:col-span-2" />
        <MoneyOut purchases={purchases} paid={paid} spent={spent} />
      </div>
    </div>
  );
}

/** The days the chart covers: the dates picked, at least a week (one day shows the week up to it), at most 62 days. */
function chartDays(from: string, to: string) {
  const end = to || todayISO();
  let start = from && from !== end ? from : addDaysISO(end, from ? -6 : -29);
  if (addDaysISO(start, 61) < end) start = addDaysISO(end, -61);
  const days: string[] = [];
  for (let d = start; d <= end; d = addDaysISO(d, 1)) days.push(d);
  return days;
}

const short = (iso: string) => formatDate(iso).replace(/ \d{4}$/, "");

function compactINR(n: number) {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(n >= 1e8 ? 0 : 1)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(n >= 1e6 ? 0 : 1)} L`;
  if (n >= 1e3) return `₹${Math.round(n / 1e3)}k`;
  return `₹${Math.round(n)}`;
}

function SalesChart({ activity, from, to, className }: { activity: Activity[]; from: string; to: string; className?: string }) {
  const days = chartDays(from, to);
  const [hover, setHover] = useState<number | null>(null);
  // Drawn at the card's real width, so the axis text never stretches or squashes.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setW(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const rows = days.map((day) => {
    const onDay = activity.filter((a) => a.date.slice(0, 10) === day);
    return { day, sales: sum(onDay.filter(isSale)), purchases: sum(onDay.filter(isPurchase)) };
  });
  const top = Math.max(1, ...rows.flatMap((r) => [r.sales, r.purchases]));
  const empty = rows.every((r) => !r.sales && !r.purchases);

  // Plot geometry, in pixels.
  const H = 200;
  const left = 44;
  const bottom = 22;
  const plotH = H - bottom - 8;
  const slot = (W - left) / rows.length;
  const bar = Math.max(2, Math.min(14, (slot - 6) / 2));
  const y = (v: number) => 8 + plotH - (v / top) * plotH;
  const ticks = [0, top / 2, top];
  const labelEvery = Math.ceil(rows.length / Math.max(2, Math.floor((W - left) / 56)));
  const shown = hover === null ? null : rows[hover];

  return (
    <section className={cn("surface p-5 md:p-6", className)} aria-label="Sales and purchases by day">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Sales and purchases by day</h2>
        <p className="text-[13px] text-ink-secondary">
          {short(days[0])} to {short(days.at(-1)!)}
        </p>
      </div>
      <div className="mt-2 flex gap-4 text-[13px] text-ink-secondary" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: SALES_COLOUR }} /> Sales
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: PURCHASES_COLOUR }} /> Purchases
        </span>
      </div>

      <div ref={box} className="relative mt-3">
        {empty && <p className="absolute inset-0 grid place-items-center text-[14px] text-ink-secondary">No sales or purchases on these days.</p>}
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img" aria-label="Bar chart of sales and purchases for each day" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={left} x2={W} y1={y(t)} y2={y(t)} stroke="var(--hairline)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              <text x={left - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-tertiary)">
                {compactINR(t)}
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const x = left + i * slot + slot / 2;
            return (
              <g key={r.day}>
                {hover === i && <rect x={left + i * slot} y={8} width={slot} height={plotH} fill="var(--card-subtle)" />}
                {r.sales > 0 && <rect x={x - bar - 1} y={y(r.sales)} width={bar} height={y(0) - y(r.sales)} rx={Math.min(4, bar / 2)} fill={SALES_COLOUR} />}
                {r.purchases > 0 && <rect x={x + 1} y={y(r.purchases)} width={bar} height={y(0) - y(r.purchases)} rx={Math.min(4, bar / 2)} fill={PURCHASES_COLOUR} />}
                {i % labelEvery === 0 && (
                  <text x={x} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--text-tertiary)">
                    {short(r.day)}
                  </text>
                )}
                {/* The whole day's column answers the pointer, not just the thin bars. */}
                <rect x={left + i * slot} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        {shown && (
          <div
            className="animate-pop-in pointer-events-none absolute top-0 z-10 w-44 rounded-xl border border-hairline bg-card p-3 text-[13px] shadow-raised"
            style={{ left: `clamp(0px, calc(${((left + (hover! + 0.5) * slot) / W) * 100}% - 88px), calc(100% - 176px))` }}
          >
            <p className="font-semibold text-ink">{formatDate(shown.day)}</p>
            <p className="mt-1 flex justify-between gap-2 text-ink-secondary">
              Sales <span className="font-medium tabular-nums text-ink">{formatINR(shown.sales)}</span>
            </p>
            <p className="flex justify-between gap-2 text-ink-secondary">
              Purchases <span className="font-medium tabular-nums text-ink">{formatINR(shown.purchases)}</span>
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Where the money went in these dates: purchases, payments to suppliers, and each kind of expense, biggest first. */
function MoneyOut({ purchases, paid, spent }: { purchases: Activity[]; paid: Activity[]; spent: Activity[] }) {
  const byHead = new Map<string, number>();
  for (const e of spent) {
    const head = e.detail?.split(",")[0] ?? "Other";
    byHead.set(head, (byHead.get(head) ?? 0) + e.amount);
  }
  const rows = [
    { label: "Godown purchases", amount: sum(purchases.filter((p) => p.kind === "purchase")) },
    { label: "Lorry purchases", amount: sum(purchases.filter((p) => p.kind === "lorry_purchase")) },
    { label: "Paid to suppliers", amount: sum(paid) },
    ...[...byHead].map(([label, amount]) => ({ label, amount })),
  ]
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const top = Math.max(1, ...rows.map((r) => r.amount));

  return (
    <section className="surface p-5 md:p-6" aria-label="Where the money went">
      <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Where the money went</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-[14px] text-ink-secondary">No purchases, payments or expenses on these dates.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.label}>
              <p className="flex justify-between gap-3 text-[14px]">
                <span className="truncate text-ink-secondary">{r.label}</span>
                <span className="font-medium tabular-nums text-ink">{formatINR(r.amount)}</span>
              </p>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-card-subtle">
                <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-[var(--ease-out)]" style={{ width: `${(r.amount / top) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const PAGE = 40;

/** Every transaction in the picked dates, newest first, paired beside the dashboard Calendar. */
export function DashboardActivity({ activity, className }: { activity: Activity[]; className?: string }) {
  return (
    <Suspense
      fallback={
        <section className={cn("surface p-5 md:p-6 lg:max-h-[480px]", className)} aria-label="Activities for picked dates">
          <div className="h-[340px] animate-pulse rounded-xl bg-card-subtle" />
        </section>
      }
    >
      <LiveDashboardActivity activity={activity} className={className} />
    </Suspense>
  );
}

function LiveDashboardActivity({ activity, className }: { activity: Activity[]; className?: string }) {
  const filter = useDateFilter(salesPresets);
  const items = useMemo(() => activity.filter((a) => inDateFilter(a.date, filter)), [activity, filter]);
  const [show, setShow] = useState<Show>("all");
  const [limit, setLimit] = useState(PAGE);
  const listed = items.filter((a) => showKinds[show].includes(a.kind));
  const visible = listed.slice(0, limit);
  const days = [...new Set(visible.map((a) => a.date.slice(0, 10)))];
  const count = (s: Show) => items.filter((a) => showKinds[s].includes(a.kind)).length;

  return (
    <section className={cn("surface flex flex-col p-5 md:p-6 lg:max-h-[480px]", className)} aria-label="Activities for picked dates">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Activities</h2>
        <p className="text-[13px] font-medium text-ink-secondary">{filter.label}</p>
      </div>
      <div className="mt-3 shrink-0">
        <FilterChips<Show>
          label="Show"
          value={show}
          onChange={(v) => {
            setShow(v);
            setLimit(PAGE);
          }}
          options={[
            { value: "all", label: "All", count: count("all") },
            { value: "sales", label: "Sales", count: count("sales") },
            { value: "purchases", label: "Purchases", count: count("purchases") },
            { value: "in", label: "Money received", count: count("in") },
            { value: "out", label: "Paid and spent", count: count("out") },
          ]}
        />
      </div>

      {listed.length === 0 ? (
        <p className="mt-4 text-[15px] text-ink-secondary">Nothing on these dates. Pick another day on the calendar to see more.</p>
      ) : (
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:var(--divider)_transparent]">
          {days.map((day) => (
            <div key={day}>
              <h3 className="sticky top-0 z-[1] -mx-1 mt-2 bg-card/95 px-1 py-1.5 text-[13px] font-semibold text-ink-secondary backdrop-blur-sm">{formatDate(day)}</h3>
              <ul className="divide-y divide-hairline">
                {visible
                  .filter((a) => a.date.slice(0, 10) === day)
                  .map((a) => (
                    <li key={a.id}>
                      <Link href={a.href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-card-subtle">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-[15px] text-ink">
                            <span className="truncate font-medium">{a.title}</span>
                            <Chip tone={kindInfo[a.kind].tone} className="h-5 px-2 text-[11px]">
                              {kindInfo[a.kind].label}
                            </Chip>
                            {a.pending && (
                              <Chip tone="danger" className="h-5 px-2 text-[11px]">
                                Needs approval
                              </Chip>
                            )}
                          </p>
                          {a.detail && <p className="truncate text-[13px] text-ink-secondary">{a.detail}</p>}
                        </div>
                        <span className={cn("shrink-0 text-[15px] font-semibold tabular-nums", a.kind === "receipt" ? "text-good" : "text-ink")}>
                          {a.kind === "receipt" ? "+" : a.flow === "out" && a.kind !== "purchase" && a.kind !== "lorry_purchase" ? "−" : ""}
                          {formatINR(a.amount)}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          {listed.length > limit && (
            <div className="mt-4 flex justify-center">
              <Button variant="outline" onClick={() => setLimit((n) => n + PAGE)}>
                Show {Math.min(PAGE, listed.length - limit)} more
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
