"use client";

import { ChartColumn, ChartLine, ChartPie } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { formatINR } from "@/lib/format";

export type TrendPoint = {
  key: string;
  label: string;
  sales: number;
  spend: number;
  receipts: number;
};

export type BarItem = {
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
export function ProportionList({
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
export function TrendChart({ points }: { points: TrendPoint[] }) {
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
                <rect x={cx - barW - 1.5} y={padTop + innerH - salesH} width={barW} height={salesH} rx={3} fill="var(--accent)" />
                <rect x={cx + 1.5} y={padTop + innerH - spendH} width={barW} height={spendH} rx={3} fill="var(--gold-500, #e07b0a)" />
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

// ── Pie (donut) charts ───────────────────────────────────────────────────────

/** Slice colours in fixed order (checked for colour-blind separation); "Other" is always grey. */
export const SLICE_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];
export const OTHER_COLOR = "#a3a9b4";

export type Slice = { key: string; label: string; value: number; color: string };

/** Adds up `value` per `key`. */
export function sumBy<T>(rows: T[], key: (row: T) => string, value: (row: T) => number): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) {
    const k = key(r);
    out.set(k, (out.get(k) ?? 0) + value(r));
  }
  return out;
}

/**
 * Slices for one period. The biggest names over ALL dates keep their colour and place, so switching the
 * period never repaints a product or region; anything past six folds into a grey "Other".
 */
export function pieSlices(current: Map<string, number>, allTime: Map<string, number>, label: (key: string) => string = (k) => k): Slice[] {
  const ranked = [...allTime.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const keep = ranked.slice(0, ranked.length <= SLICE_COLORS.length ? SLICE_COLORS.length : SLICE_COLORS.length - 1);
  const slices: Slice[] = keep
    .map((k, i) => ({ key: k, label: label(k), value: current.get(k) ?? 0, color: SLICE_COLORS[i] }))
    .filter((s) => s.value > 0);
  const rest = [...current.entries()].filter(([k, v]) => v > 0 && !keep.includes(k)).reduce((sum, [, v]) => sum + v, 0);
  if (rest > 0) slices.push({ key: "__other", label: "Other", value: rest, color: OTHER_COLOR });
  return slices;
}

const inr = (n: number) => formatINR(n);

/**
 * A donut: hover or tap a slice (or a legend row) to read it in the middle. The legend lists every
 * slice with its figure and share, so the numbers never depend on colour alone.
 */
export function DonutChart({
  slices,
  label,
  empty,
  format = inr,
  center = compactINR,
  legend = true,
  size = 156,
}: {
  slices: Slice[];
  label: string;
  empty: string;
  format?: (n: number) => string;
  center?: (n: number) => string;
  legend?: boolean;
  size?: number;
}) {
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);

  if (total <= 0) {
    return (
      <div className="flex items-center gap-4 py-2">
        <svg viewBox="0 0 100 100" className="size-[72px] shrink-0" aria-hidden>
          <circle cx="50" cy="50" r="40" fill="none" stroke="var(--hairline)" strokeWidth="13" />
        </svg>
        <p className="text-[14px] text-ink-secondary">{empty}</p>
      </div>
    );
  }

  const r = 40;
  const stroke = 13;
  const circ = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 0.9 : 0; // ≈2px of white between slices at the drawn size
  const arcs = slices.map((s, i) => {
    const before = slices.slice(0, i).reduce((sum, x) => sum + x.value, 0);
    const len = (s.value / total) * circ;
    return { ...s, dash: Math.max(len - gap, 0.4), offset: (before / total) * circ };
  });
  const shown = slices.find((s) => s.key === active);
  const pct = (v: number) => {
    const p = (v / total) * 100;
    return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
  };

  return (
    <div className="@container">
      <div className={`flex flex-col items-center gap-4 ${legend ? "@[21rem]:flex-row @[21rem]:items-center" : ""}`}>
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg
            viewBox="0 0 100 100"
            className="size-full -rotate-90"
            role="img"
            aria-label={`${label}: ${slices.map((s) => `${s.label} ${format(s.value)} (${pct(s.value)})`).join(", ")}`}
            onMouseLeave={() => setActive(null)}
          >
            <circle cx="50" cy="50" r={r} fill="none" stroke="var(--card-subtle)" strokeWidth={stroke} />
            {arcs.map((a) => (
              <circle
                key={a.key}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={a.color}
                strokeWidth={active === a.key ? stroke + 3 : stroke}
                strokeDasharray={`${a.dash} ${circ - a.dash}`}
                strokeDashoffset={-a.offset}
                className="cursor-pointer transition-[opacity,stroke-width] duration-150"
                opacity={active && active !== a.key ? 0.3 : 1}
                onMouseEnter={() => setActive(a.key)}
                onClick={() => setActive(active === a.key ? null : a.key)}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            {shown ? (
              <>
                <span className="line-clamp-2 text-[11.5px] leading-tight text-ink-secondary">{shown.label}</span>
                <span className="text-[16px] font-semibold tabular-nums text-ink">{center(shown.value)}</span>
                <span className="text-[11.5px] tabular-nums text-ink-tertiary">{pct(shown.value)}</span>
              </>
            ) : (
              <>
                <span className="text-[11.5px] text-ink-secondary">Total</span>
                <span className="text-[17px] font-semibold tabular-nums text-ink">{center(total)}</span>
              </>
            )}
          </div>
        </div>

        {legend && (
          <ul className="w-full min-w-0 flex-1 space-y-0.5" onMouseLeave={() => setActive(null)}>
            {slices.map((s) => (
              <li key={s.key}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(s.key)}
                  onFocus={() => setActive(s.key)}
                  onBlur={() => setActive(null)}
                  className={`flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] transition-colors ${
                    active === s.key ? "bg-card-subtle" : ""
                  }`}
                >
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-ink" title={s.label}>{s.label}</span>
                  <span className="shrink-0 tabular-nums font-medium text-ink">{format(s.value)}</span>
                  <span className="w-9 shrink-0 text-right text-[12px] tabular-nums text-ink-tertiary">{pct(s.value)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ── One chart, three ways: Bar, Pie or Line (the switch at each chart's top right) ──────────────────────────────

export type ChartView = "bar" | "pie" | "line";

const viewOptions: { value: ChartView; label: string; Icon: typeof ChartColumn }[] = [
  { value: "bar", label: "Bar chart", Icon: ChartColumn },
  { value: "pie", label: "Pie chart", Icon: ChartPie },
  { value: "line", label: "Line chart", Icon: ChartLine },
];

/** Three small icon buttons that pick how one chart is drawn; the figures stay the same. */
export function ChartViewSwitch({ value, onChange, label }: { value: ChartView; onChange: (v: ChartView) => void; label: string }) {
  return (
    <div role="group" aria-label={`Show ${label} as`} data-export-skip className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-card-subtle p-0.5">
      {viewOptions.map(({ value: v, label: l, Icon }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          aria-label={l}
          title={l}
          onClick={() => onChange(v)}
          className={`grid size-7 cursor-pointer place-items-center rounded-md transition-colors ${
            value === v ? "bg-card text-accent shadow-[0_1px_2px_rgba(15,23,42,0.12)]" : "text-ink-tertiary hover:text-ink"
          }`}
        >
          <Icon size={15} strokeWidth={2} aria-hidden />
        </button>
      ))}
    </div>
  );
}

const pctOf = (v: number, total: number) => {
  const p = total > 0 ? (v / total) * 100 : 0;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
};

/** Bar view of slices: one bar per name in the order given, in the slice's colour, with figure and share. */
export function SliceBars({ slices, format = inr, empty }: { slices: Slice[]; format?: (n: number) => string; empty: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (total <= 0) return <p className="py-2 text-[14px] text-ink-secondary">{empty}</p>;
  const max = Math.max(...slices.map((x) => x.value), 1);
  return (
    <ul className="space-y-3">
      {slices.map((s) => (
        <li key={s.key}>
          <div className="flex items-baseline justify-between gap-2 text-[13.5px]">
            <span className="min-w-0 truncate font-medium text-ink" title={s.label}>
              {s.label}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-ink">
              {format(s.value)}
              <span className="ml-1.5 text-[12px] text-ink-tertiary">{pctOf(s.value, total)}</span>
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-hairline">
            <div className="h-full rounded-full" style={{ width: `${Math.max(3, (s.value / max) * 100)}%`, background: s.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Line view of slices: a point per name, joined in the order given; hover or tap a point to read it. */
export function SliceLine({ slices, format = inr, label, empty }: { slices: Slice[]; format?: (n: number) => string; label: string; empty: string }) {
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (total <= 0) return <p className="py-2 text-[14px] text-ink-secondary">{empty}</p>;
  const width = 600;
  const height = 200;
  const padL = 12;
  const padR = 12;
  const padT = 16;
  const padB = 30;
  const peak = Math.max(...slices.map((x) => x.value), 1);
  const step = slices.length > 1 ? (width - padL - padR) / (slices.length - 1) : 0;
  const pts = slices.map((s, i) => ({
    ...s,
    x: slices.length > 1 ? padL + i * step : width / 2,
    y: padT + (height - padT - padB) * (1 - s.value / peak),
  }));
  const shown = pts.find((p) => p.key === active) ?? pts.reduce((a, b) => (b.value > a.value ? b : a));
  const short = (t: string) => (t.length > 12 ? `${t.slice(0, 11)}…` : t);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card-subtle px-3 py-2 text-[13px]">
        <span className="inline-flex min-w-0 items-center gap-2 font-medium text-ink">
          <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: shown.color }} aria-hidden />
          <span className="truncate">{shown.label}</span>
        </span>
        <span className="tabular-nums text-ink">
          <strong>{format(shown.value)}</strong> <span className="text-ink-tertiary">{pctOf(shown.value, total)}</span>
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[190px] w-full"
        role="img"
        aria-label={`${label}: ${slices.map((s) => `${s.label} ${format(s.value)}`).join(", ")}`}
        onMouseLeave={() => setActive(null)}
      >
        <line x1={padL} x2={width - padR} y1={height - padB} y2={height - padB} stroke="var(--divider)" />
        <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p) => (
          <g key={p.key} className="cursor-pointer" onMouseEnter={() => setActive(p.key)} onClick={() => setActive(p.key)}>
            <rect x={p.x - Math.max(step, 40) / 2} y={0} width={Math.max(step, 40)} height={height} fill="transparent" />
            <circle cx={p.x} cy={p.y} r={shown.key === p.key ? 6.5 : 5} fill={p.color} stroke="var(--card)" strokeWidth={2} />
            <text x={p.x} y={height - 10} textAnchor={p.x < 40 ? "start" : p.x > width - 40 ? "end" : "middle"} fontSize="11" fill={shown.key === p.key ? "var(--text)" : "var(--text-tertiary)"}>
              {short(p.label)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * A chart with its own Bar / Pie / Line switch at the top right: the title on the left, the switch on the right, and
 * the same slices drawn the chosen way. `bar` can stand in for the plain bar view (e.g. a list whose rows link).
 */
export function SwitchableChart({
  title,
  slices,
  label,
  empty,
  format = inr,
  center,
  size = 156,
  defaultView = "pie",
  bar,
  legend = true,
}: {
  title: string;
  slices: Slice[];
  label: string;
  empty: string;
  format?: (n: number) => string;
  center?: (n: number) => string;
  size?: number;
  defaultView?: ChartView;
  bar?: ReactNode;
  /** The pie's own list of names; off where the card lists them already. */
  legend?: boolean;
}) {
  const [view, setView] = useState<ChartView>(defaultView);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold text-ink-secondary">{title}</p>
        <ChartViewSwitch value={view} onChange={setView} label={title} />
      </div>
      {view === "pie" ? (
        <DonutChart slices={slices} label={label} empty={empty} format={format} center={center} size={size} legend={legend} />
      ) : view === "bar" ? (
        (bar ?? <SliceBars slices={slices} format={format} empty={empty} />)
      ) : (
        <SliceLine slices={slices} format={format} label={label} empty={empty} />
      )}
    </div>
  );
}

const TREND_COLORS = { sales: "#2747b5", spend: "#e07b0a", receipts: "#16794a" };

/** The trend as lines: sales, purchases & expenses, and receipts per day (or month); hover a day to read it. */
export function TrendLine({ points }: { points: TrendPoint[] }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  if (points.length === 0) {
    return <p className="py-10 text-center text-[14px] text-ink-secondary">No sales, purchase, or expense entries in this period yet.</p>;
  }
  const shown = points.slice(-14);
  const peak = Math.max(...shown.flatMap((p) => [p.sales, p.spend, p.receipts]), 1);
  const selected = shown.find((p) => p.key === activeKey) ?? shown.at(-1)!;
  const width = 640;
  const height = 210;
  const padLeft = 52;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 28;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;
  const xAt = (i: number) => (shown.length > 1 ? padLeft + (innerW * i) / (shown.length - 1) : padLeft + innerW / 2);
  const yAt = (v: number) => padTop + innerH * (1 - v / peak);
  const series = (["sales", "spend", "receipts"] as const).map((k) => ({ k, d: shown.map((p, i) => `${xAt(i)},${yAt(p[k])}`).join(" ") }));
  const labelEvery = shown.length > 10 ? 2 : 1;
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
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[220px] w-full min-w-[440px]" role="img" aria-label="Sales, purchases and expenses, and receipts over time">
          {[1, 0.5, 0].map((ratio) => {
            const y = padTop + innerH * (1 - ratio);
            return (
              <g key={ratio}>
                <line x1={padLeft} x2={width - padRight} y1={y} y2={y} stroke="var(--divider)" strokeDasharray={ratio === 0 ? undefined : "3 3"} />
                <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10.5" fill="var(--text-tertiary)">
                  {compactINR(peak * ratio)}
                </text>
              </g>
            );
          })}
          {shown.map((p, i) => p.key === selected.key && <line key="cross" x1={xAt(i)} x2={xAt(i)} y1={padTop} y2={padTop + innerH} stroke="var(--divider)" />)}
          {series.map(({ k, d }) => (
            <polyline key={k} points={d} fill="none" stroke={TREND_COLORS[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {shown.map((p, i) => (
            <g key={p.key} className="cursor-pointer" onMouseEnter={() => setActiveKey(p.key)} onClick={() => setActiveKey(p.key)}>
              <rect x={xAt(i) - innerW / Math.max(shown.length, 1) / 2} y={padTop} width={innerW / Math.max(shown.length, 1)} height={innerH} fill="transparent" />
              {(["sales", "spend", "receipts"] as const).map((k) => (
                <circle key={k} cx={xAt(i)} cy={yAt(p[k])} r={p.key === selected.key ? 4.5 : 3} fill={TREND_COLORS[k]} stroke="var(--card)" strokeWidth={1.5} />
              ))}
              {(i % labelEvery === 0 || i === shown.length - 1) && (
                <text x={xAt(i)} y={height - 8} textAnchor="middle" fontSize="10.5" fontWeight={p.key === selected.key ? 600 : 400} fill={p.key === selected.key ? "var(--text)" : "var(--text-tertiary)"}>
                  {p.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-ink-secondary">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: TREND_COLORS.sales }} aria-hidden /> Sales billed</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: TREND_COLORS.spend }} aria-hidden /> Purchases &amp; expenses</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: TREND_COLORS.receipts }} aria-hidden /> Receipts</span>
      </div>
    </div>
  );
}

/** The trend as a pie: the period's sales, purchases & expenses and receipts side by side as shares. */
export function TrendPie({ points }: { points: TrendPoint[] }) {
  const sum = (k: "sales" | "spend" | "receipts") => points.reduce((s, p) => s + p[k], 0);
  return (
    <DonutChart
      slices={[
        { key: "sales", label: "Sales billed", value: sum("sales"), color: TREND_COLORS.sales },
        { key: "spend", label: "Purchases & expenses", value: sum("spend"), color: TREND_COLORS.spend },
        { key: "receipts", label: "Receipts", value: sum("receipts"), color: TREND_COLORS.receipts },
      ].filter((s) => s.value > 0)}
      label="Sales, purchases and expenses, and receipts in this period"
      empty="No sales, purchase, or expense entries in this period yet."
    />
  );
}
