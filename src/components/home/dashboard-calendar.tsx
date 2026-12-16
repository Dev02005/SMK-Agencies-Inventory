"use client";

import { BellRing, CalendarDays, Check, Package } from "lucide-react";
import Link from "next/link";
import { Suspense, useEffect, useId, useMemo, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { listQuickNotes, markQuickNoteDone } from "@/app/(app)/quick-note-actions";
import { CalendarPeriodGrid, CalendarPeriodHeader, type CalendarView } from "@/components/ui/calendar-period";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { useToast } from "@/components/ui/toast";
import { MONTH_NAMES, WEEKDAYS_SHORT, daysInMonth, isoOf, monthGrid, moveCalendarFocus, partsOf, shiftCalendarMonths } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import type { Activity, OrderStatus, QuickNote } from "@/lib/data";
import { dashboardPresets } from "@/lib/date-filter";
import { formatDate, formatINR, formatShortDate } from "@/lib/format";
import { orderStatus } from "@/lib/labels";
import { NOTES_CHANGE_EVENT, notifyNotesChanged } from "@/lib/notes-events";

export type OrderReminder = {
  id: string;
  orderNo: number;
  partyName: string;
  date: string;
  hasDeliverBy: boolean;
  destination?: string;
  summary: string;
  status: OrderStatus;
  href: string;
};

type DayStats = {
  inCount: number;
  outCount: number;
  inAmount: number;
  outAmount: number;
};

const indiaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
const indiaTime = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const indiaDayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

function reminderDayISO(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? indiaDay.format(new Date(ms)) : iso.slice(0, 10);
}

/**
 * Interactive month calendar for the home dashboard, styled in the SKA white theme (ledger-ink indigo for
 * selection/inflow, saffron for outflow, and purple for note & order reminders). Clicking any day filters the dashboard.
 */
export function DashboardCalendar({
  activity,
  reminders = [],
  orderReminders = [],
  today,
  className,
}: {
  activity: Activity[];
  reminders?: QuickNote[];
  orderReminders?: OrderReminder[];
  today: string;
  className?: string;
}) {
  return (
    <Suspense fallback={<CalendarCardFallback className={className} />}>
      <LiveDashboardCalendar activity={activity} reminders={reminders} orderReminders={orderReminders} today={today} className={className} />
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

function LiveDashboardCalendar({
  activity,
  reminders,
  orderReminders,
  today,
  className,
}: {
  activity: Activity[];
  reminders: QuickNote[];
  orderReminders: OrderReminder[];
  today: string;
  className?: string;
}) {
  const autoId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const { filter, go } = useDateFilterControl(dashboardPresets, true);

  const anchor = filter.to || filter.from || today;
  const [prevAnchor, setPrevAnchor] = useState(anchor);
  const [focus, setFocus] = useState(anchor);
  const [hovered, setHovered] = useState<string | null>(null);
  const [notes, setNotes] = useState<QuickNote[]>(reminders);
  const [prevReminders, setPrevReminders] = useState(reminders);
  const [, startToggle] = useTransition();

  if (anchor !== prevAnchor) {
    setPrevAnchor(anchor);
    setFocus(anchor);
  }
  if (reminders !== prevReminders) {
    setPrevReminders(reminders);
    setNotes(reminders);
  }

  // Keep synced instantaneously with Quick Notes additions, completions, and deletions.
  useEffect(() => {
    const onNotes = (e: Event) => {
      const detail = (e as CustomEvent<QuickNote[]>).detail;
      if (Array.isArray(detail)) setNotes(detail.filter((n) => Boolean(n.remindAt)));
    };
    window.addEventListener(NOTES_CHANGE_EVENT, onNotes);
    return () => window.removeEventListener(NOTES_CHANGE_EVENT, onNotes);
  }, []);

  const { y, m, d } = partsOf(focus);
  const todayParts = partsOf(today);
  const [calView, setCalView] = useState<CalendarView>("days");
  const [yearStart, setYearStart] = useState(y - 5);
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

  const remindersByDay = useMemo(() => {
    const map = new Map<string, QuickNote[]>();
    for (const n of notes) {
      if (!n.remindAt) continue;
      const day = reminderDayISO(n.remindAt);
      const list = map.get(day) ?? [];
      list.push(n);
      map.set(day, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)) || (a.remindAt ?? "").localeCompare(b.remindAt ?? ""));
    }
    return map;
  }, [notes]);

  const ordersByDay = useMemo(() => {
    const map = new Map<string, OrderReminder[]>();
    for (const o of orderReminders) {
      const day = o.date.slice(0, 10);
      const list = map.get(day) ?? [];
      list.push(o);
      map.set(day, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.orderNo - b.orderNo);
    }
    return map;
  }, [orderReminders]);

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

  const monthNoteReminders = useMemo(
    () =>
      notes
        .filter((n) => n.remindAt && reminderDayISO(n.remindAt).startsWith(monthKey))
        .sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)) || (a.remindAt ?? "").localeCompare(b.remindAt ?? "")),
    [notes, monthKey],
  );
  const monthOrderReminders = useMemo(
    () =>
      orderReminders
        .filter((o) => o.date.slice(0, 10).startsWith(monthKey))
        .sort((a, b) => a.date.localeCompare(b.date) || a.orderNo - b.orderNo),
    [orderReminders, monthKey],
  );
  const monthActiveReminderCount = monthNoteReminders.filter((n) => !n.done).length + monthOrderReminders.length;

  const isSingleDay = filter.kind === "today" || filter.kind === "day";
  const isRange = filter.kind === "7d" || filter.kind === "month" || filter.kind === "range";

  function selectDay(iso: string) {
    setCalView("days");
    setFocus(iso);
    if (iso === today) {
      go({ preset: "today" });
    } else {
      go({ on: iso });
    }
  }

  function selectViewedMonth() {
    setCalView("days");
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

  function toggleReminderDone(n: QuickNote) {
    const nextDone = !n.done;
    startToggle(async () => {
      if (!(await markQuickNoteDone(n.id, nextDone))) {
        toast("That note was deleted.", "error");
        return;
      }
      setNotes((prev) => prev.map((x) => (x.id === n.id ? { ...x, done: nextDone } : x)));
      const latest = await listQuickNotes();
      notifyNotesChanged(latest);
    });
  }

  const selectPeriod = (ny: number, nm: number) => {
    setFocus(isoOf(ny, nm, Math.min(d, daysInMonth(ny, nm))));
  };

  const inspectedDay = hovered ?? (isSingleDay ? filter.from : null);
  const inspectedStats = inspectedDay ? byDay.get(inspectedDay) : undefined;
  const shownNoteReminders = inspectedDay ? (remindersByDay.get(inspectedDay) ?? []) : monthNoteReminders;
  const shownOrderReminders = inspectedDay ? (ordersByDay.get(inspectedDay) ?? []) : monthOrderReminders;
  const shownActiveCount = shownNoteReminders.filter((r) => !r.done).length + shownOrderReminders.length;
  const hasAnyShown = shownNoteReminders.length > 0 || shownOrderReminders.length > 0;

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

          <CalendarPeriodHeader
            year={y}
            month={m}
            view={calView}
            onViewChange={setCalView}
            yearStart={yearStart}
            onYearStartChange={setYearStart}
            onStepMonth={(by) => setFocus(shiftCalendarMonths(focus, by))}
            onSelectPeriod={selectPeriod}
            showYearArrows
            labelId={`${autoId}-month`}
            className="mt-3"
          />

          {calView === "days" ? (
            <>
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
              const activeNotes = (remindersByDay.get(iso) ?? []).filter((r) => !r.done).length;
              const activeOrders = (ordersByDay.get(iso) ?? []).length;
              const activeReminders = activeNotes + activeOrders;
              const hasReminder = activeReminders > 0;
              const activityHint = [
                stats && stats.inCount > 0 ? `${stats.inCount} inflow` : "",
                stats && stats.outCount > 0 ? `${stats.outCount} outflow` : "",
                activeReminders > 0 ? `${activeReminders} ${activeReminders === 1 ? "reminder" : "reminders"}` : "",
              ]
                .filter(Boolean)
                .join(", ");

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
                  {(hasIn || hasOut || hasReminder) && (
                    <span className="mt-1 flex items-center gap-0.5" aria-hidden>
                      {hasIn && <span className={cn("size-1.5 rounded-full", isSolid ? "bg-white" : "bg-accent")} />}
                      {hasOut && <span className={cn("size-1.5 rounded-full", isSolid ? "bg-gold-200" : "bg-brand")} />}
                      {hasReminder && <span className={cn("size-1.5 rounded-full", isSolid ? "bg-purple-200" : "bg-purple")} />}
                    </span>
                  )}
                </button>
              );
            })}
              </div>
            </>
          ) : (
            <CalendarPeriodGrid
              view={calView}
              year={y}
              month={m}
              yearStart={yearStart}
              todayYear={todayParts.y}
              todayMonth={todayParts.m}
              onSelectPeriod={selectPeriod}
              onDone={() => setCalView("days")}
              className="mt-3"
            />
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-secondary" aria-hidden>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-accent" /> Money in
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-brand" /> Money out
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-purple" /> Reminder
            </span>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col border-t border-hairline pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
          <p className="text-[13px] font-medium text-ink-secondary" aria-live="polite">
            {view.label}
          </p>
          <dl className="mt-3 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-hairline">
            <div className="lg:py-3">
              <dt className="flex items-center gap-1.5 text-[12.5px] text-ink-secondary">
                <span className="size-2 rounded-full bg-accent" aria-hidden /> Money in
              </dt>
              <dd className="mt-1 text-[15px] font-semibold tabular-nums text-ink sm:text-[18px] lg:text-[22px]">{formatINR(view.inAmount)}</dd>
              {entries(view.inCount) && <dd className="text-[12px] text-ink-tertiary">{entries(view.inCount)}</dd>}
            </div>
            <div className="lg:py-3">
              <dt className="flex items-center gap-1.5 text-[12.5px] text-ink-secondary">
                <span className="size-2 rounded-full bg-brand" aria-hidden /> Money out
              </dt>
              <dd className="mt-1 text-[15px] font-semibold tabular-nums text-ink sm:text-[18px] lg:text-[22px]">{formatINR(view.outAmount)}</dd>
              {entries(view.outCount) && <dd className="text-[12px] text-ink-tertiary">{entries(view.outCount)}</dd>}
            </div>
            <div className="lg:py-3">
              <dt className="text-[12.5px] text-ink-secondary">Net</dt>
              <dd className={cn("mt-1 text-[15px] font-semibold tabular-nums sm:text-[18px] lg:text-[22px]", net < 0 ? "text-warning" : net > 0 ? "text-accent" : "text-ink")}>
                {net < 0 ? "−" : ""}
                {formatINR(Math.abs(net))}
              </dd>
            </div>
          </dl>

          <div className="mt-3 border-t border-hairline pt-3">
            <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-secondary">
              <BellRing size={13} strokeWidth={2} className="text-purple" aria-hidden />
              {inspectedDay ? "Reminders" : `Reminders in ${MONTH_NAMES[m]}`}
              {shownActiveCount > 0 && (
                <span className="rounded-full bg-purple-soft px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-purple">
                  {shownActiveCount}
                </span>
              )}
            </p>
            {!hasAnyShown ? (
              <p className="mt-1.5 text-[12.5px] text-ink-tertiary">No reminders{inspectedDay ? " on this day" : " this month"}.</p>
            ) : (
              <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:var(--divider)_transparent]">
                {shownOrderReminders.map((o) => {
                  const overdue = o.hasDeliverBy && o.date < today;
                  const meta = [
                    o.hasDeliverBy ? `${overdue ? "Overdue · " : "Deliver by "}${inspectedDay ? "" : formatShortDate(o.date)}`.trim() : `Ordered ${formatShortDate(o.date)}`,
                    o.summary,
                    o.destination,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <li key={`ord-${o.id}`}>
                      <Link
                        href={o.href}
                        className={cn(
                          "flex items-start gap-2 rounded-xl px-2.5 py-2 transition-colors",
                          overdue ? "bg-danger-soft/70 hover:bg-danger-soft" : "bg-purple-soft/60 hover:bg-purple-soft",
                        )}
                      >
                        <Package size={15} strokeWidth={2} className={cn("mt-0.5 shrink-0", overdue ? "text-danger" : "text-purple")} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center justify-between gap-2 text-[13px] font-medium text-ink">
                            <span className="truncate">
                              Order #{o.orderNo} · {o.partyName}
                            </span>
                            <span className="shrink-0 text-[11px] font-medium text-ink-secondary">{orderStatus[o.status].label}</span>
                          </p>
                          <p className={cn("truncate text-[11.5px]", overdue ? "font-medium text-danger" : "text-ink-secondary")}>{meta}</p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
                {shownNoteReminders.map((r) => {
                  const at = r.remindAt!;
                  const timeText = indiaTime.format(new Date(at));
                  const datePrefix = inspectedDay ? "" : `${indiaDayMonth.format(new Date(at))}, `;
                  return (
                    <li key={r.id} className={cn("flex items-start gap-2 rounded-xl px-2.5 py-2", r.done ? "bg-card-subtle" : "bg-purple-soft/60")}>
                      <button
                        type="button"
                        aria-label={r.done ? `Mark "${r.text}" as not done` : `Mark "${r.text}" as done`}
                        onClick={() => toggleReminderDone(r)}
                        className={cn(
                          "mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border transition-colors",
                          r.done ? "border-good bg-good text-white" : "border-purple/50 bg-card text-transparent hover:border-good hover:text-good",
                        )}
                      >
                        <Check size={11} strokeWidth={3} aria-hidden />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-[13px] font-medium", r.done ? "text-ink-tertiary line-through" : "text-ink")}>{r.text}</p>
                        <p className="text-[11.5px] tabular-nums text-ink-secondary">
                          {datePrefix}
                          {timeText}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="mt-auto pt-4 text-[12.5px] text-ink-tertiary tabular-nums">
            {monthSummary.activeDays} {monthSummary.activeDays === 1 ? "day" : "days"} with entries
            {monthActiveReminderCount > 0 ? ` · ${monthActiveReminderCount} ${monthActiveReminderCount === 1 ? "reminder" : "reminders"}` : ""} in {MONTH_NAMES[m]}. Pick a day to see it.
          </p>
        </div>
      </div>
    </section>
  );
}
