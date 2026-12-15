"use client";

import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  Landmark,
  Package,
  PieChart,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Segmented } from "@/components/ui/segmented";
import type { AnalyticsData } from "@/lib/data";
import { inDateFilter, resolveDateFilter, type DatePreset } from "@/lib/date-filter";
import { formatINR, formatMonth, formatNumber, formatShortDate } from "@/lib/format";
import { paymentModeLabels } from "@/lib/labels";
import type { TableData } from "@/lib/export/table";
import { AnalyticsDownload } from "./analytics-download";
import {
  ChartViewSwitch,
  OTHER_COLOR,
  SLICE_COLORS,
  SwitchableChart,
  TrendLine,
  TrendPie,
  type ChartView,
  ProportionList,
  TrendChart,
  pieSlices,
  sumBy,
  type BarItem,
  type TrendPoint,
} from "./analytics-charts";

const modeLabel = (mode: string) => paymentModeLabels[mode as keyof typeof paymentModeLabels] ?? mode.toUpperCase();
const mtText = (n: number) => `${formatNumber(n, 1)} MT`;

const bucketMeta = [
  { key: "0-7", label: "0–7 days", color: "bg-good", hex: "#16794a" },
  { key: "8-30", label: "8–30 days", color: "bg-accent", hex: "#2747b5" },
  { key: "31-60", label: "31–60 days", color: "bg-warning", hex: "#a34f00" },
  { key: "61-90", label: "61–90 days", color: "bg-[#e07b0a]", hex: "#e07b0a" },
  { key: "90+", label: "90+ days", color: "bg-danger", hex: "#c41230" },
] as const;

export function AnalyticsBoard({ data }: { data: AnalyticsData }) {
  const [period, setPeriod] = useState<DatePreset>("month");
  const [trendView, setTrendView] = useState<ChartView>("bar");
  const boardRef = useRef<HTMLDivElement>(null);
  const filter = useMemo(() => resolveDateFilter({ dates: period }, data.today), [period, data.today]);

  // Totals over all dates: they fix each slice's colour and place, so a period switch never repaints one.
  const allTime = useMemo(() => {
    const lines = data.sales.flatMap((s) => s.lines);
    return {
      productName: new Map(lines.map((l) => [l.productId, l.productName])),
      products: sumBy(lines, (l) => l.productId, (l) => l.amount),
      regions: sumBy(data.sales, (s) => s.region, (s) => s.total),
      types: sumBy(data.sales, (s) => s.partyType, (s) => s.total),
      godowns: sumBy(data.sales, (s) => s.godown, (s) => s.total),
      modes: sumBy(data.receipts, (r) => (r.mode === "cash" ? "cash" : "bank"), (r) => r.amount),
      heads: sumBy(data.expenses, (e) => e.headLabel, (e) => e.amount),
    };
  }, [data]);

  const metrics = useMemo(() => {
    const sales = data.sales.filter((s) => inDateFilter(s.date, filter));
    const purchases = data.purchases.filter((p) => inDateFilter(p.date, filter));
    const receipts = data.receipts.filter((r) => inDateFilter(r.date, filter));
    const payments = data.payments.filter((p) => inDateFilter(p.date, filter));
    const expenses = data.expenses.filter((e) => inDateFilter(e.date, filter));

    const totalSales = sales.reduce((s, x) => s + x.total, 0);
    const totalMT = sales.reduce((s, x) => s + x.mt, 0);
    const totalDiscount = sales.reduce((s, x) => s + x.discount, 0);
    const totalPurchases = purchases.reduce((s, x) => s + x.total, 0);
    const totalReceipts = receipts.reduce((s, x) => s + x.amount, 0);
    const totalPayments = payments.reduce((s, x) => s + x.amount, 0);
    const totalExpenses = expenses.reduce((s, x) => s + x.amount, 0);
    const totalOutflow = totalPayments + totalExpenses;
    const netCashFlow = totalReceipts - totalOutflow;
    const collectionPct = totalSales > 0 ? Math.min(999, Math.round((totalReceipts / totalSales) * 100)) : 0;

    // Trend chart buckets: monthly when All dates, daily otherwise.
    const byMonth = period === "all";
    const bucketKey = (d: string) => (byMonth ? d.slice(0, 7) : d.slice(0, 10));
    const bucketLabel = (k: string) => (byMonth ? formatMonth(k) : formatShortDate(k));
    const trendMap = new Map<string, TrendPoint>();
    const ensure = (d: string) => {
      const k = bucketKey(d);
      let row = trendMap.get(k);
      if (!row) {
        row = { key: k, label: bucketLabel(k), sales: 0, spend: 0, receipts: 0 };
        trendMap.set(k, row);
      }
      return row;
    };
    for (const s of sales) ensure(s.date).sales += s.total;
    for (const p of purchases) ensure(p.date).spend += p.total;
    for (const e of expenses) ensure(e.date).spend += e.amount;
    for (const r of receipts) ensure(r.date).receipts += r.amount;
    const trend = [...trendMap.values()].sort((a, b) => a.key.localeCompare(b.key));

    // Top buyers in selected period
    const buyerMap = new Map<string, { key: string; name: string; partyId: string; bills: number; amount: number }>();
    for (const s of sales) {
      const key = s.partyId || `name:${s.partyName}`;
      const cur = buyerMap.get(key) ?? { key, name: s.partyName, partyId: s.partyId, bills: 0, amount: 0 };
      cur.bills += 1;
      cur.amount += s.total;
      buyerMap.set(key, cur);
    }
    const topBuyers: BarItem[] = [...buyerMap.values()]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((b) => ({
        key: b.key,
        label: b.name,
        meta: `${b.bills} ${b.bills === 1 ? "bill" : "bills"}`,
        value: b.amount,
        href: b.partyId ? `/parties/${b.partyId}` : undefined,
      }));

    const lines = sales.flatMap((s) => s.lines);
    const pies = {
      products: pieSlices(
        sumBy(lines, (l) => l.productId, (l) => l.amount),
        allTime.products,
        (k) => allTime.productName.get(k) ?? k,
      ),
      regions: pieSlices(sumBy(sales, (s) => s.region, (s) => s.total), allTime.regions),
      types: pieSlices(sumBy(sales, (s) => s.partyType, (s) => s.total), allTime.types),
      godowns: pieSlices(sumBy(sales, (s) => s.godown, (s) => s.total), allTime.godowns),
      modes: pieSlices(sumBy(receipts, (r) => (r.mode === "cash" ? "cash" : "bank"), (r) => r.amount), allTime.modes, modeLabel),
      heads: pieSlices(sumBy(expenses, (e) => e.headLabel, (e) => e.amount), allTime.heads),
    };

    return {
      pies,
      salesCount: sales.length,
      totalSales,
      totalMT,
      totalDiscount,
      purchaseCount: purchases.length,
      totalPurchases,
      totalReceipts,
      totalPayments,
      totalExpenses,
      totalOutflow,
      netCashFlow,
      collectionPct,
      trend,
      topBuyers,
    };
  }, [data, filter, period, allTime]);

  // Stock is a snapshot (not by period): its slices are ordered by today's tonnes.
  const stockPie = useMemo(() => {
    const byGodown = new Map(data.stock.godowns.map((g) => [g.id, g.totalMT]));
    return pieSlices(byGodown, byGodown, (id) => data.stock.godowns.find((g) => g.id === id)?.name ?? id);
  }, [data.stock.godowns]);
  const stockColor = (id: string) => stockPie.find((s) => s.key === id)?.color ?? OTHER_COLOR;

  const totalAgeing = bucketMeta.reduce((sum, b) => sum + data.receivables.buckets[b.key], 0);
  const totalLiquidity = data.liquidity.staffCash + data.liquidity.bankBalance;

  const noun = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const alerts: { label: string; detail: string; href: string; tone: "danger" | "warning" | "accent" }[] = [];
  if (data.pendingApprovals.count > 0) {
    alerts.push({
      label: `${noun(data.pendingApprovals.count, "sale", "sales")} waiting approval`,
      detail: `${formatINR(data.pendingApprovals.total)} waiting owner pricing`,
      href: "/sales",
      tone: "danger",
    });
  }
  if (data.receivables.overdue30 > 0) {
    alerts.push({
      label: "30+ days overdue",
      detail: `${formatINR(data.receivables.overdue30)} across customers`,
      href: "/money/ageing",
      tone: "warning",
    });
  }
  if (data.operations.overdueOrders > 0 || data.operations.openOrders > 0) {
    alerts.push({
      label: `${noun(data.operations.openOrders, "open order", "open orders")}`,
      detail:
        data.operations.overdueOrders > 0
          ? `${data.operations.overdueOrders} past delivery date`
          : "Pending dispatch",
      href: "/orders",
      tone: data.operations.overdueOrders > 0 ? "danger" : "accent",
    });
  }
  if (data.stock.lowStockItems.length > 0) {
    alerts.push({
      label: `${noun(data.stock.lowStockItems.length, "low-stock item", "low-stock items")}`,
      detail: data.stock.lowStockItems
        .slice(0, 2)
        .map((x) => `${x.productName} (${x.godownName})`)
        .join(", "),
      href: "/stock",
      tone: "warning",
    });
  }
  if (data.userRole === "owner" && data.operations.lorriesMissingDetails > 0) {
    alerts.push({
      label: `${noun(data.operations.lorriesMissingDetails, "lorry needs", "lorries need")} completion`,
      detail: "Missing invoice copy, unloading charges, or total",
      href: "/sales/lorries",
      tone: "warning",
    });
  }

  // Excel: the same figures the board shows, one sheet section per card.
  const exportTables = (): TableData[] => {
    const money = (label: string) => ({ label, kind: "inr" as const });
    const slicesTable = (title: string, slices: { label: string; value: number }[], kind: "inr" | "number" = "inr") => ({
      title,
      columns: [{ label: "Name" }, { label: kind === "inr" ? "Amount" : "Tonnes", kind }],
      rows: slices.map((x) => [x.label, x.value]),
    });
    return [
      {
        title: "Summary",
        columns: [{ label: "Figure" }, money("Amount")],
        rows: [
          ["Sales billed", metrics.totalSales],
          ["Purchases", metrics.totalPurchases],
          ["Money received", metrics.totalReceipts],
          ["Paid and spent", metrics.totalOutflow],
          ["Net cash flow", metrics.netCashFlow],
          ["Customer receivables", data.receivables.total],
          ["Overdue 30+ days", data.receivables.overdue30],
        ],
      },
      {
        title: "Sales vs purchases & expenses",
        columns: [{ label: period === "all" ? "Month" : "Day" }, money("Sales"), money("Purchases & expenses"), money("Receipts")],
        rows: metrics.trend.map((p) => [p.label, p.sales, p.spend, p.receipts]),
      },
      slicesTable("Sales by product", metrics.pies.products),
      slicesTable("Sales by region", metrics.pies.regions),
      slicesTable("Sales by party type", metrics.pies.types),
      slicesTable("Sales by godown or lorry", metrics.pies.godowns),
      slicesTable("Receipts by mode", metrics.pies.modes),
      slicesTable("Expenses by head", metrics.pies.heads),
      slicesTable("Unpaid by age", bucketMeta.map((b) => ({ label: b.label, value: data.receivables.buckets[b.key] }))),
      slicesTable("Good stock by godown (MT)", data.stock.godowns.map((g) => ({ label: g.name, value: g.totalMT })), "number"),
      slicesTable("Top customers", metrics.topBuyers.map((b) => ({ label: b.label, value: b.value }))),
    ];
  };

  return (
    <div ref={boardRef} className="space-y-5">
      {/* Period switcher */}
      <div className="surface flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[12px] font-medium text-ink-tertiary">Period</p>
          <p className="text-[15px] font-semibold text-ink">{filter.label}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-export-skip>
          <Segmented<DatePreset>
            label="Analytics period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "month", label: "This month" },
              { value: "7d", label: "7 days" },
              { value: "yesterday", label: "Yesterday" },
              { value: "today", label: "Today" },
            ]}
          />
          <AnalyticsDownload target={boardRef} subtitle={filter.label} tables={exportTables} />
        </div>
      </div>

      {/* Executive ERP KPI cards */}
      <StatRow>
        <StatCard
          label="Sales billed"
          value={formatINR(metrics.totalSales)}
          hint={`${metrics.salesCount} ${metrics.salesCount === 1 ? "bill" : "bills"}${metrics.totalMT > 0 ? ` · ${formatNumber(metrics.totalMT, 1)} MT` : ""}`}
        />
        <StatCard
          label="Purchases"
          value={formatINR(metrics.totalPurchases)}
          hint={`${metrics.purchaseCount} ${metrics.purchaseCount === 1 ? "purchase" : "purchases"}`}
        />
        <StatCard
          label="Net cash flow"
          value={`${metrics.netCashFlow >= 0 ? "+" : "−"}${formatINR(Math.abs(metrics.netCashFlow))}`}
          tone={metrics.netCashFlow >= 0 ? "good" : "warning"}
          hint={`In ${formatINR(metrics.totalReceipts)} · Out ${formatINR(metrics.totalOutflow)}`}
        />
        <StatCard
          label="Customer receivables"
          value={formatINR(data.receivables.total)}
          tone={data.receivables.overdue30 > 0 ? "warning" : undefined}
          hint={
            data.receivables.overdue30 > 0
              ? `${formatINR(data.receivables.overdue30)} overdue 30+ days`
              : `${data.receivables.partyCountOwing} parties owing`
          }
        />
      </StatRow>

      {/* Revenue vs Spend chart + Operational Insights */}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <SectionCard
          title="Sales vs purchases & expenses"
          icon={TrendingUp}
          iconTone="sky"
          className="lg:col-span-2"
          action={
            <div className="flex items-center gap-2">
              <Chip>{period === "all" ? "Monthly" : "Daily"}</Chip>
              <ChartViewSwitch value={trendView} onChange={setTrendView} label="Sales vs purchases & expenses" />
            </div>
          }
        >
          {trendView === "bar" ? <TrendChart points={metrics.trend} /> : trendView === "line" ? <TrendLine points={metrics.trend} /> : <TrendPie points={metrics.trend} />}
        </SectionCard>

        <SectionCard title="Attention & ERP alerts" icon={AlertTriangle} iconTone={alerts.length > 0 ? "warning" : "good"}>
          {alerts.length === 0 ? (
            <div className="flex items-center gap-2.5 py-4 text-[14px] text-good">
              <CircleCheck size={18} aria-hidden />
              <span>All key operations look healthy.</span>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {alerts.map((a) => (
                <li key={a.label} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center gap-2">
                      <Chip tone={a.tone} className="max-w-full truncate">{a.label}</Chip>
                    </div>
                    <p className="mt-1 truncate text-[12.5px] text-ink-secondary">{a.detail}</p>
                  </div>
                  <ButtonLink href={a.href} variant="secondary" size="sm" trailingIcon={ChevronRight} className="shrink-0">
                    Open
                  </ButtonLink>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Sales mix: four pies for the selected period */}
      <SectionCard
        title="Where the sales came from"
        icon={PieChart}
        iconTone="accent"
        action={
          <div className="flex flex-wrap justify-end gap-2">
            {metrics.totalMT > 0 && <Chip>{mtText(metrics.totalMT)}</Chip>}
            {metrics.totalDiscount > 0 && <Chip tone="warning">Discounts {formatINR(metrics.totalDiscount)}</Chip>}
          </div>
        }
      >
        <div className="grid gap-x-8 gap-y-7 md:grid-cols-2">
          {(
            [
              ["By product", metrics.pies.products],
              ["By region", metrics.pies.regions],
              ["By party type", metrics.pies.types],
              ["By godown or lorry", metrics.pies.godowns],
            ] as const
          ).map(([title, slices]) => (
            <SwitchableChart key={title} title={title} slices={[...slices]} label={`Sales ${title.toLowerCase()}`} empty="No saved sales in this period." />
          ))}
        </div>
      </SectionCard>

      {/* Money Flow & Ageing Distribution */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard
          title="Collections & cash flow"
          icon={Wallet}
          iconTone="good"
          action={
            <ButtonLink href="/money" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Money
            </ButtonLink>
          }
        >
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-card-subtle p-3.5">
            <div>
              <p className="flex items-center gap-1 text-[12px] text-ink-secondary">
                <ArrowDownLeft size={14} className="text-good" aria-hidden /> Money received
              </p>
              <p className="mt-0.5 text-[19px] font-semibold tabular-nums text-good">{formatINR(metrics.totalReceipts)}</p>
              <p className="text-[12px] text-ink-tertiary">Collection ratio: {metrics.collectionPct}% of sales</p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-[12px] text-ink-secondary">
                <ArrowUpRight size={14} className="text-warning" aria-hidden /> Paid &amp; spent
              </p>
              <p className="mt-0.5 text-[19px] font-semibold tabular-nums text-ink">{formatINR(metrics.totalOutflow)}</p>
              <p className="text-[12px] text-ink-tertiary">
                Supplier {formatINR(metrics.totalPayments)} · Expenses {formatINR(metrics.totalExpenses)}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-6 xl:grid-cols-2">
            <SwitchableChart title="Receipts by mode" slices={metrics.pies.modes} label="Receipts by mode" empty="No receipts in period." size={136} />
            <SwitchableChart title="Top expense heads" slices={metrics.pies.heads} label="Expenses by head" empty="No expenses in period." size={136} />
          </div>
        </SectionCard>

        <SectionCard
          title="Receivables ageing risk"
          icon={Users}
          iconTone={data.receivables.overdue30 > 0 ? "warning" : "sky"}
          action={
            <ButtonLink href="/money/ageing" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Ageing
            </ButtonLink>
          }
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[22px] font-semibold tabular-nums text-ink">{formatINR(totalAgeing)}</p>
              <p className="text-[12.5px] text-ink-secondary">Total unpaid across {data.receivables.partyCountOwing} customers</p>
            </div>
            {data.receivables.payables > 0 && (
              <p className="text-[13px] text-ink-secondary">
                Supplier payables: <strong className="tabular-nums text-ink">{formatINR(data.receivables.payables)}</strong>
              </p>
            )}
          </div>

          {/* Oldest to newest kept in order in every view. */}
          <SwitchableChart
            title="Unpaid by age"
            slices={bucketMeta.map((b) => ({ key: b.key, label: b.label, value: data.receivables.buckets[b.key], color: b.hex })).filter((s) => s.value > 0)}
            label="Unpaid by age"
            empty="No customer balances pending."
            defaultView="bar"
            legend={false}
            size={140}
          />

          <ul className="mt-4 divide-y divide-hairline">
            {bucketMeta.map((b) => {
              const amount = data.receivables.buckets[b.key];
              const pct = totalAgeing > 0 ? Math.round((amount / totalAgeing) * 100) : 0;
              return (
                <li key={b.key} className="flex items-center justify-between gap-2 py-2 text-[13.5px]">
                  <span className="inline-flex items-center gap-2 text-ink">
                    <span className={`size-2.5 rounded-full ${b.color}`} aria-hidden />
                    {b.label}
                  </span>
                  <span className="tabular-nums font-medium text-ink">
                    {formatINR(amount)} <span className="ml-1 text-[12px] text-ink-tertiary">{pct}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </div>

      {/* Stock Health & Liquidity */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard
          title="Godown stock health"
          icon={Package}
          iconTone="sky"
          action={
            <ButtonLink href="/stock" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Stock
            </ButtonLink>
          }
        >
          {data.stock.godowns.length > 0 && (
            <div className="mb-2">
              <SwitchableChart title="Tonnes by godown" slices={stockPie} label="Good stock by godown" empty="No stock in any godown." format={mtText} center={mtText} legend={false} size={148} />
            </div>
          )}
          {data.stock.godowns.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">No godowns configured.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {data.stock.godowns.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-1.5 size-2.5 shrink-0 rounded-[3px]" style={{ background: stockColor(g.id) }} aria-hidden />
                    <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{g.name}</p>
                    <p className="text-[12px] text-ink-secondary">
                      {[
                        g.goodBags > 0 ? `${formatNumber(g.goodBags)} bags` : "",
                        g.goodKg > 0 ? `${formatNumber(g.goodKg)} kg` : "",
                        g.damagedUnits > 0 ? `${formatNumber(g.damagedUnits)} damaged` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "No stock"}
                    </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">{formatNumber(g.totalMT, 1)} MT</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Cash & bank liquidity"
          icon={Landmark}
          iconTone="good"
          action={
            <ButtonLink href="/money?view=bank" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Banks
            </ButtonLink>
          }
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card-subtle px-3.5 py-2.5">
            <span className="text-[13px] text-ink-secondary">Total available</span>
            <span className="text-[16px] font-semibold tabular-nums text-good">{formatINR(totalLiquidity)}</span>
          </div>
          <ul className="divide-y divide-hairline text-[13.5px]">
            <li className="flex items-center justify-between gap-2 py-2">
              <Link href="/money/cash" className="text-ink hover:text-accent">
                Cash with staff ({data.liquidity.staffHolders.length})
              </Link>
              <span className="font-medium tabular-nums text-ink">{formatINR(data.liquidity.staffCash)}</span>
            </li>
            {data.liquidity.banks.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/money/banks/${b.id}`} className="truncate text-ink hover:text-accent">
                  {b.name}
                </Link>
                <span className="shrink-0 font-medium tabular-nums text-ink">{formatINR(b.balance)}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      {/* Top Customers & Highest Outstanding */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard
          title="Top customers (selected period)"
          icon={Users}
          iconTone="accent"
          action={
            <ButtonLink href="/parties" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Parties
            </ButtonLink>
          }
        >
          <SwitchableChart
            title="Biggest buyers"
            slices={metrics.topBuyers.map((b, i) => ({ key: b.key, label: b.label, value: b.value, color: SLICE_COLORS[i % SLICE_COLORS.length] }))}
            label="Top customers"
            empty="No saved sales in this period."
            defaultView="bar"
            bar={<ProportionList items={metrics.topBuyers} total={metrics.totalSales} barColor="bg-accent" empty="No saved sales in this period." />}
          />
        </SectionCard>

        <SectionCard
          title="Highest outstanding balances"
          icon={Users}
          iconTone="warning"
          action={
            <ButtonLink href="/reports/outstanding" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Full report
            </ButtonLink>
          }
        >
          {data.receivables.topDebtors.length === 0 ? (
            <p className="py-2 text-[14px] text-ink-secondary">No customer balances pending.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {data.receivables.topDebtors.map((d) => (
                <li key={d.id}>
                  <Link href={`/parties/${d.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:text-accent">
                    <div className="min-w-0">
                      <p className="truncate text-[14.5px] font-medium text-ink">{d.name}</p>
                      <p className="text-[12px] text-ink-secondary">{d.place || "No place"}</p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-[14.5px] font-semibold text-ink">{formatINR(d.unpaid)}</p>
                      {d.overdue30 > 0 && <p className="text-[11.5px] text-warning">{formatINR(d.overdue30)} 30+d</p>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
