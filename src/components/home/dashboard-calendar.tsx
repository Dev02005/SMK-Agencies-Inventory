"use client";

import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Suspense, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { MONTH_NAMES, WEEKDAYS_SHORT, daysInMonth, isoOf, monthGrid, moveCalendarFocus, partsOf, shiftCalendarMonths } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import type { Activity } from "@/lib/data";
import { salesPresets } from "@/lib/date-filter";
import { formatDate, formatINR } from "@/lib/format";

type DayStats = {
  inCount: number;
  outCount: number;
  inAmount: number;
  outAmount: number;
};

/**
 * Interactive month calendar for the home dashboard, styled in the SKA white theme (ledger-ink indigo for
 * selection/inflow and saffron for outflow). Clicking any day filters the dashboard to that date.
 */
export function DashboardCalendar({ activity, today, className }: { activity: Activity[]; today: string; className?: string }) {
  return (
    <Suspense fallback={<CalendarCardFallback className={className} />}>
      <LiveDashboardCalendar activity={activity} today={today} className={className} />
    </Suspense>
  );
}

function CalendarCardFallback({ className }: { className?: string }) {
  return (
    <section className={cn("surface p-5 md:p-6", className)} aria-label="Calendar">
      <div className="h-[360px] animate-pulse rounded-xl bg-card-subtle" />
    </section>
  );
}

function LiveDashboardCalendar({ activity, today, className }: { activity: Activity[]; today: string; className?: string }) {
  const autoId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const { filter, go } = useDateFilterControl(salesPresets, true);

  const anchor = filter.to || filter.from || today;
  const [prevAnchor, setPrevAnchor] = useState(anchor);
  const [focus, setFocus] = useState(anchor);
  const [hovered, setHovered] = useState<string | null>(null);

  if (anchor !== prevAnchor) {
    setPrevAnchor(anchor);
    setFocus(anchor);
  }

  const { y, m } = partsOf(focus);
  const days = useMemo(() => monthGrid(y, m), [y, m]);
  const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;

  const byDay = useMemo(() => {
    const map = new Map<string, DayStats>();
    for (const item of activity) {
      const day = item.date.slice(0, 10);
      const current = map.get(day) ?? { inCount: 0, outCount: 0, inAmount: 0, outAmount: 0 };
      if (item.flow === "in") {
        if (!item.pending) {
          current.inCount += 1;
          current.inAmount += item.amount;
        }
      } else {
        current.outCount += 1;
        current.outAmount += item.amount;
      }
      map.set(day, current);
    }
    return map;
  }, [activity]);

  const monthSummary = useMemo(() => {
    let activeDays = 0;
    let inAmount = 0;
    let outAmount = 0;
    for (const [day, stats] of byDay) {
      if (!day.startsWith(monthKey)) continue;
      if (stats.inCount > 0 || stats.outCount > 0) activeDays += 1;
      inAmount += stats.inAmount;
      outAmount += stats.outAmount;
    }
    return { activeDays, inAmount, outAmount };
  }, [byDay, monthKey]);

  const isSingleDay = filter.kind === "today" || filter.kind === "day";
  const isRange = filter.kind === "7d" || filter.kind === "month" || filter.kind === "range";

  function selectDay(iso: string) {
    setFocus(iso);
    if (iso === today) {
      go({ preset: "today" });
    } else {
      go({ on: iso });
    }
  }

  function selectViewedMonth() {
    if (monthKey === today.slice(0, 7)) {
      go({ preset: "month" });
    } else {
      go({ from: isoOf(y, m, 1), to: isoOf(y, m, daysInMonth(y, m)) });
    }
  }

  function moveFocusAndEl(nextIso: string) {
    setFocus(nextIso);
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${nextIso}"]`)?.focus());
  }

  function onGridKey(e: KeyboardEvent) {
    const moved = moveCalendarFocus(e.key, focus, e.shiftKey);
    if (moved) {
      e.preventDefault();
      moveFocusAndEl(moved);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      selectDay(focus);
    }
  }

  const stepButton = (by: number, label: string, Icon: typeof ChevronLeft) => (
    <button
      type="button"
      onClick={() => setFocus(shiftCalendarMonths(focus, by))}
      aria-label={label}
      className="grid size-8 shrink-0 place-items-center rounded-full text-ink-secondary transition-colors hover:bg-hairline hover:text-ink"
    >
      <Icon size={16} strokeWidth={2} aria-hidden />
    </button>
  );

  const inspectedDay = hovered ?? (isSingleDay ? filter.from : null);
  const inspectedStats = inspectedDay ? byDay.get(inspectedDay) : undefined;

  const view = inspectedDay
    ? {
        label: formatDate(inspectedDay),
        inAmount: inspectedStats?.inAmount ?? 0,
        outAmount: inspectedStats?.outAmount ?? 0,
        inCount: inspectedStats?.inCount ?? 0,
        outCount: inspectedStats?.outCount ?? 0,
      }
    : { label: `${MONTH_NAMES[m]} ${y}`, ...monthSummary, inCount: 0, outCount: 0 };
  const net = view.inAmount - view.outAmount;
  const entries = (n: number) => (inspectedDay && n > 0 ? `${n} ${n === 1 ? "entry" : "entries"}` : "");

  return (
    <section className={cn("surface p-5 md:p-6", className)} aria-label="Calendar">
      <div className="flex flex-col gap-5 lg:flex-row lg:gap-8">
        <div className="w-full lg:max-w-[480px] lg:shrink-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-[17px] font-semibold tracking-[-0.3px] text-ink">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-gold-200/60 bg-gold-50 text-gold-600">
                <CalendarDays size={17} strokeWidth={2.2} aria-hidden />
              </span>
              Calendar
            </h2>
            <div className="flex items-center gap-3 text-[13px] font-medium">
              <button type="button" onClick={selectViewedMonth} className="text-ink-secondary transition-colors hover:text-ink hover:underline">
                This month
              </button>
              <button
                type="button"
                onClick={() => selectDay(today)}
                className={cn("text-link hover:underline", filter.kind === "today" && monthKey === today.slice(0, 7) && "font-semibold")}
              >
                Today
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-0.5">
            {stepButton(-12, "Previous year", ChevronsLeft)}
            {stepButton(-1, "Previous month", ChevronLeft)}
            <p id={`${autoId}-month`} className="flex-1 whitespace-nowrap text-center text-[16px] font-semibold tracking-[-0.2px] text-ink" aria-live="polite">
              {MONTH_NAMES[m]} {y}
            </p>
            {stepButton(1, "Next month", ChevronRight)}
            {stepButton(12, "Next year", ChevronsRight)}
          </div>

          <div className="mt-2 grid grid-cols-7 text-center text-[12px] font-medium text-ink-tertiary" aria-hidden>
            {WEEKDAYS_SHORT.map((w) => (
              <span key={w} className="py-1">
                {w}
              </span>
            ))}
          </div>

          <div
            ref={gridRef}
            role="group"
            aria-labelledby={`${autoId}-month`}
            onKeyDown={onGridKey}
            onMouseLeave={() => setHovered(null)}
            className="grid grid-cols-7 gap-1"
          >
            {days.map((iso) => {
              const inMonth = partsOf(iso).m === m;
              const isSingleSelected = isSingleDay && filter.from === iso;
              const isStart = isRange && Boolean(filter.from) && iso === filter.from;
              const isEnd = isRange && Boolean(filter.to) && iso === filter.to;
              const isEndpoint = isStart || isEnd;
              const isInRange = isRange && (!filter.from || iso >= filter.from) && (!filter.to || iso <= filter.to);
              const isSolid = isSingleSelected || isEndpoint;
              const stats = byDay.get(iso);
              const hasIn = Boolean(stats && stats.inCount > 0);
              const hasOut = Boolean(stats && stats.outCount > 0);
              const activityHint = stats
                ? [stats.inCount > 0 ? `${stats.inCount} inflow` : "", stats.outCount > 0 ? `${stats.outCount} outflow` : ""].filter(Boolean).join(", ")
                : "";

              return (
                <button
                  key={iso}
                  type="button"
                  data-day={iso}
                  tabIndex={iso === focus ? 0 : -1}
                  aria-pressed={isSolid}
                  aria-current={iso === today ? "date" : undefined}
                  aria-label={activityHint ? `${formatDate(iso)}, ${activityHint}` : formatDate(iso)}
                  onClick={() => selectDay(iso)}
                  onMouseEnter={() => setHovered(iso)}
                  className={cn(
                    "relative flex h-10 w-full flex-col items-center justify-center rounded-lg text-[14px] tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 md:h-11",
                    isSolid
                      ? "bg-accent font-semibold text-white"
                      : isInRange
                        ? "bg-accent-soft font-medium text-accent hover:bg-accent/15"
                        : iso === today
                          ? "font-semibold text-accent ring-1 ring-inset ring-accent/40 hover:bg-accent-soft"
                          : inMonth
                            ? "text-ink hover:bg-accent-soft"
                            : "text-ink-tertiary/65 hover:bg-hairline",
                  )}
                >
                  <span className="leading-none">{partsOf(iso).d}</span>
                  {(hasIn || hasOut) && (
                    <span className="mt-1 flex items-center gap-0.5" aria-hidden>
                      {hasIn && <span className={cn("size-1.5 rounded-full", isSolid ? "bg-white" : "bg-accent")} />}
                      {hasOut && <span className={cn("size-1.5 rounded-full", isSolid ? "bg-gold-200" : "bg-brand")} />}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col border-t border-hairline pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <p className="text-[13px] font-medium text-ink-secondary" aria-live="polite">
            {view.label}
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-hairline">
            <div className="lg:py-3.5">
              <dt className="flex items-center gap-1.5 text-[12.5px] text-ink-secondary">
                <span className="size-2 rounded-full bg-accent" aria-hidden /> Money in
              </dt>
              <dd className="mt-1 text-[15px] font-semibold tabular-nums sm:text-[18px] text-ink lg:text-[22px]">{formatINR(view.inAmount)}</dd>
              {entries(view.inCount) && <dd className="text-[12px] text-ink-tertiary">{entries(view.inCount)}</dd>}
            </div>
            <div className="lg:py-3.5">
              <dt className="flex items-center gap-1.5 text-[12.5px] text-ink-secondary">
                <span className="size-2 rounded-full bg-brand" aria-hidden /> Money out
              </dt>
              <dd className="mt-1 text-[15px] font-semibold tabular-nums sm:text-[18px] text-ink lg:text-[22px]">{formatINR(view.outAmount)}</dd>
              {entries(view.outCount) && <dd className="text-[12px] text-ink-tertiary">{entries(view.outCount)}</dd>}
            </div>
            <div className="lg:py-3.5">
              <dt className="text-[12.5px] text-ink-secondary">Net</dt>
              <dd className={cn("mt-1 text-[15px] font-semibold tabular-nums sm:text-[18px] lg:text-[22px]", net < 0 ? "text-warning" : net > 0 ? "text-accent" : "text-ink")}>
                {net < 0 ? "−" : ""}
                {formatINR(Math.abs(net))}
              </dd>
            </div>
          </dl>
          <p className="mt-auto pt-4 text-[12.5px] text-ink-tertiary tabular-nums">
            {monthSummary.activeDays} {monthSummary.activeDays === 1 ? "day" : "days"} with entries in {MONTH_NAMES[m]}. Pick a day to see it.
          </p>
        </div>
      </div>
    </section>
  );
}
