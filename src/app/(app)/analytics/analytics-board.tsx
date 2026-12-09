"use client";

import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  Landmark,
  Package,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Segmented } from "@/components/ui/segmented";
import type { AnalyticsData } from "@/lib/data";
import { inDateFilter, resolveDateFilter, type DatePreset } from "@/lib/date-filter";
import { formatINR, formatMonth, formatNumber, formatShortDate } from "@/lib/format";
import { paymentModeLabels } from "@/lib/labels";

type TrendPoint = {
  key: string;
  label: string;
  sales: number;
  spend: number;
  receipts: number;
};

type BarItem = {
  key: string;
  label: string;
  value: number;
  meta?: string;
  href?: string;
  tone?: string;
};

function compactINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "−" : "";
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(1)}Cr`;
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(1)}L`;
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(0)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

/** Shared horizontal bar list for products, payment modes, expense heads, and top parties. */
function ProportionList({
  items,
  total,
  barColor = "bg-accent",
  empty,
}: {
  items: BarItem[];
  total: number;
  barColor?: string;
  empty: string;
}) {
  if (items.length === 0) return <p className="py-2 text-[14px] text-ink-secondary">{empty}</p>;
  const max = Math.max(...items.map((x) => x.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
        const pct = Math.max(4, Math.round((item.value / max) * 100));
        const row = (
          <>
            <div className="flex items-baseline justify-between gap-2 text-[13.5px]">
              <span className="min-w-0 truncate font-medium text-ink">
                {item.label}
                {item.meta ? <span className="ml-1.5 font-normal text-ink-secondary">· {item.meta}</span> : null}
              </span>
              <span className="shrink-0 tabular-nums font-medium text-ink">
                {formatINR(item.value)}
                <span className="ml-1.5 text-[12px] text-ink-tertiary">{share}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-hairline">
              <div className={`h-full rounded-full ${item.tone ?? barColor}`} style={{ width: `${pct}%` }} />
            </div>
          </>
        );
        return (
          <li key={item.key}>
            {item.href ? (
              <Link href={item.href} className="block rounded-lg transition-opacity hover:opacity-85">
                {row}
              </Link>
            ) : (
              row
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Dual-bar SVG chart comparing Sales vs Purchases & Expenses across days or months. */
function TrendChart({ points }: { points: TrendPoint[] }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  if (points.length === 0) {
    return <p className="py-10 text-center text-[14px] text-ink-secondary">No sales, purchase, or expense entries in this period yet.</p>;
  }

  const shown = points.slice(-14);
  const peak = Math.max(...shown.flatMap((p) => [p.sales, p.spend]), 1);
  const selected = shown.find((p) => p.key === activeKey) ?? shown.at(-1)!;

  const width = 640;
  const height = 210;
  const padLeft = 52;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 28;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const slotW = innerW / shown.length;
  const barW = Math.min(18, Math.max(6, Math.floor((slotW - 10) / 2)));

  const yTicks = [1, 0.5, 0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card-subtle px-3.5 py-2.5 text-[13px]">
        <span className="font-semibold text-ink">{selected.label}</span>
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="text-ink-secondary">
            Sales: <strong className="text-accent">{formatINR(selected.sales)}</strong>
          </span>
          <span className="text-ink-secondary">
            Purchases &amp; expenses: <strong className="text-gold-600">{formatINR(selected.spend)}</strong>
          </span>
          <span className="text-ink-secondary">
            Receipts: <strong className="text-good">{formatINR(selected.receipts)}</strong>
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[220px] w-full min-w-[440px]" role="img" aria-label="Sales vs purchases and expenses chart">
          {yTicks.map((ratio) => {
            const y = padTop + innerH * (1 - ratio);
            return (
              <g key={ratio}>
                <line x1={padLeft} x2={width - padRight} y1={y} y2={y} stroke="var(--divider)" strokeDasharray={ratio === 0 ? undefined : "3 3"} />
                <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10.5" fill="var(--ink-tertiary)">
                  {compactINR(peak * ratio)}
                </text>
              </g>
            );
          })}

          {shown.map((p, idx) => {
            const cx = padLeft + slotW * idx + slotW / 2;
            const salesH = p.sales > 0 ? Math.max(3, (p.sales / peak) * innerH) : 0;
            const spendH = p.spend > 0 ? Math.max(3, (p.spend / peak) * innerH) : 0;
            const isActive = p.key === selected.key;
            const labelEvery = shown.length > 10 ? 2 : 1;
            const showLabel = idx % labelEvery === 0 || idx === shown.length - 1;

            return (
              <g
                key={p.key}
                className="cursor-pointer"
                onMouseEnter={() => setActiveKey(p.key)}
                onClick={() => setActiveKey(p.key)}
              >
                {isActive && (
                  <rect
                    x={padLeft + slotW * idx + 2}
                    y={padTop}
                    width={Math.max(4, slotW - 4)}
                    height={innerH}
                    rx={6}
                    fill="var(--accent-soft)"
                    opacity={0.45}
                  />
                )}
                <rect
                  x={cx - barW - 1.5}
                  y={padTop + innerH - salesH}
                  width={barW}
                  height={salesH}
                  rx={3}
                  fill="var(--accent)"
                />
                <rect
                  x={cx + 1.5}
                  y={padTop + innerH - spendH}
                  width={barW}
                  height={spendH}
                  rx={3}
                  fill="var(--gold-500, #e07b0a)"
                />
                {showLabel && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={isActive ? 600 : 400}
                    fill={isActive ? "var(--ink)" : "var(--ink-tertiary)"}
                  >
                    {p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-accent" aria-hidden /> Sales billed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-[#e07b0a]" aria-hidden /> Purchases &amp; expenses
        </span>
        {points.length > 14 && <span className="ml-auto text-ink-tertiary">Showing latest 14 periods</span>}
      </div>
    </div>
  );
}

const bucketMeta = [
  { key: "0-7", label: "0–7 days", color: "bg-good" },
  { key: "8-30", label: "8–30 days", color: "bg-accent" },
  { key: "31-60", label: "31–60 days", color: "bg-warning" },
  { key: "61-90", label: "61–90 days", color: "bg-[#e07b0a]" },
  { key: "90+", label: "90+ days", color: "bg-danger" },
] as const;

export function AnalyticsBoard({ data }: { data: AnalyticsData }) {
  const [period, setPeriod] = useState<DatePreset>("month");
  const filter = useMemo(() => resolveDateFilter({ dates: period }, data.today), [period, data.today]);

  const metrics = useMemo(() => {
    const sales = data.sales.filter((s) => inDateFilter(s.date, filter));
    const purchases = data.purchases.filter((p) => inDateFilter(p.date, filter));
    const receipts = data.receipts.filter((r) => inDateFilter(r.date, filter));
    const payments = data.payments.filter((p) => inDateFilter(p.date, filter));
    const expenses = data.expenses.filter((e) => inDateFilter(e.date, filter));

    const totalSales = sales.reduce((s, x) => s + x.total, 0);
    const totalMT = sales.reduce((s, x) => s + x.mt, 0);
    const totalDiscount = sales.reduce((s, x) => s + x.discount, 0);
    const godownSales = sales.filter((s) => s.kind === "godown").reduce((s, x) => s + x.total, 0);
    const lorrySales = sales.filter((s) => s.kind === "lorry").reduce((s, x) => s + x.total, 0);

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

    // Product breakdown
    const productMap = new Map<string, { id: string; name: string; unit: string; qty: number; mt: number; amount: number }>();
    for (const s of sales) {
      for (const l of s.lines) {
        const cur = productMap.get(l.productId) ?? { id: l.productId, name: l.productName, unit: l.unit, qty: 0, mt: 0, amount: 0 };
        cur.qty += l.qty;
        cur.mt += l.mt;
        cur.amount += l.amount;
        productMap.set(l.productId, cur);
      }
    }
    const topProducts: BarItem[] = [...productMap.values()]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((p) => ({
        key: p.id,
        label: p.name,
        meta: p.mt > 0 ? `${formatNumber(p.mt, 1)} MT` : `${formatNumber(p.qty)} ${p.unit}`,
        value: p.amount,
      }));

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

    // Receipt modes
    const modeMap = new Map<string, number>();
    for (const r of receipts) modeMap.set(r.mode, (modeMap.get(r.mode) ?? 0) + r.amount);
    const receiptModes: BarItem[] = [...modeMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([mode, amount]) => ({
        key: mode,
        label: paymentModeLabels[mode as keyof typeof paymentModeLabels] ?? mode.toUpperCase(),
        value: amount,
        tone: mode === "cash" ? "bg-good" : "bg-accent",
      }));

    // Expense heads
    const expMap = new Map<string, number>();
    for (const e of expenses) expMap.set(e.headLabel, (expMap.get(e.headLabel) ?? 0) + e.amount);
    const topExpenses: BarItem[] = [...expMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, amount]) => ({ key: label, label, value: amount, tone: "bg-[#e07b0a]" }));

    return {
      salesCount: sales.length,
      totalSales,
      totalMT,
      totalDiscount,
      godownSales,
      lorrySales,
      purchaseCount: purchases.length,
      totalPurchases,
      totalReceipts,
      totalPayments,
      totalExpenses,
      totalOutflow,
      netCashFlow,
      collectionPct,
      trend,
      topProducts,
      topBuyers,
      receiptModes,
      topExpenses,
    };
  }, [data, filter, period]);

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

  return (
    <div className="space-y-5">
      {/* Period switcher */}
      <div className="surface flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[12px] font-medium text-ink-tertiary">Period</p>
          <p className="text-[15px] font-semibold text-ink">{filter.label}</p>
        </div>
        <Segmented<DatePreset>
          label="Analytics period"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "month", label: "This month" },
            { value: "7d", label: "7 days" },
            { value: "today", label: "Today" },
            { value: "all", label: "All dates" },
          ]}
        />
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
          action={<Chip>{period === "all" ? "Monthly" : "Daily"}</Chip>}
        >
          <TrendChart points={metrics.trend} />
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

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[13px] font-semibold text-ink-secondary">Receipts by mode</p>
              <ProportionList items={metrics.receiptModes} total={metrics.totalReceipts} barColor="bg-good" empty="No receipts in period." />
            </div>
            <div>
              <p className="mb-2 text-[13px] font-semibold text-ink-secondary">Top expense heads</p>
              <ProportionList items={metrics.topExpenses} total={metrics.totalExpenses} barColor="bg-[#e07b0a]" empty="No expenses in period." />
            </div>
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

          {totalAgeing > 0 ? (
            <div className="flex h-3 overflow-hidden rounded-full bg-hairline">
              {bucketMeta.map((b) => {
                const amount = data.receivables.buckets[b.key];
                const widthPct = (amount / totalAgeing) * 100;
                return widthPct > 0 ? <div key={b.key} className={b.color} style={{ width: `${widthPct}%` }} title={`${b.label}: ${formatINR(amount)}`} /> : null;
              })}
            </div>
          ) : (
            <div className="h-3 rounded-full bg-hairline" />
          )}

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

      {/* Product Mix, Stock Health & Liquidity */}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <SectionCard title="Top products sold" icon={Package} iconTone="amber">
          <div className="mb-3 flex flex-wrap gap-2 text-[12.5px] text-ink-secondary">
            <Chip tone="accent">Godown {formatINR(metrics.godownSales)}</Chip>
            {data.userRole === "owner" && <Chip>Lorry {formatINR(metrics.lorrySales)}</Chip>}
            {metrics.totalDiscount > 0 && <Chip tone="warning">Discounts {formatINR(metrics.totalDiscount)}</Chip>}
          </div>
          <ProportionList items={metrics.topProducts} total={metrics.totalSales} barColor="bg-accent" empty="No product sales in period." />
        </SectionCard>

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
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card-subtle px-3.5 py-2.5">
            <span className="text-[13px] text-ink-secondary">Total good stock</span>
            <span className="text-[16px] font-semibold tabular-nums text-ink">{formatNumber(data.stock.totalGoodMT, 1)} MT</span>
          </div>
          {data.stock.godowns.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">No godowns configured.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {data.stock.godowns.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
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
            <ButtonLink href="/money/banks" variant="secondary" size="sm" trailingIcon={ChevronRight}>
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
          <ProportionList items={metrics.topBuyers} total={metrics.totalSales} barColor="bg-accent" empty="No saved sales in this period." />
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
