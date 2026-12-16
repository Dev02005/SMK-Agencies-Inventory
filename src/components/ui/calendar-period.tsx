"use client";

import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { MONTH_NAMES, daysInMonth, isoOf } from "@/lib/calendar";
import { cn } from "@/lib/cn";

export type CalendarView = "days" | "months" | "years";

/** Clamp (year, monthIndex 0..11) within optional YYYY-MM-DD min/max bounds. */
export function clampCalendarPeriod(y: number, m: number, min?: string, max?: string): { y: number; m: number } {
  let ny = y;
  let nm = m;
  if (min) {
    const [minY, minM] = min.split("-").map(Number);
    if (ny < minY || (ny === minY && nm < minM - 1)) {
      ny = minY;
      nm = minM - 1;
    }
  }
  if (max) {
    const [maxY, maxM] = max.split("-").map(Number);
    if (ny > maxY || (ny === maxY && nm > maxM - 1)) {
      ny = maxY;
      nm = maxM - 1;
    }
  }
  return { y: ny, m: nm };
}

function monthAllowed(y: number, m: number, min?: string, max?: string): boolean {
  const start = isoOf(y, m, 1);
  const end = isoOf(y, m, daysInMonth(y, m));
  return (!min || end >= min) && (!max || start <= max);
}

function yearAllowed(y: number, min?: string, max?: string): boolean {
  return (!min || `${y}-12-31` >= min) && (!max || `${y}-01-01` <= max);
}

/**
 * Shared calendar header: clicking the month opens the 12-month grid, clicking the year opens 12 surrounding years.
 */
export function CalendarPeriodHeader({
  year,
  month,
  view,
  onViewChange,
  yearStart,
  onYearStartChange,
  onStepMonth,
  onSelectPeriod,
  showYearArrows = false,
  min,
  max,
  labelId,
  className,
}: {
  year: number;
  month: number;
  view: CalendarView;
  onViewChange: (next: CalendarView) => void;
  yearStart: number;
  onYearStartChange: (start: number) => void;
  onStepMonth: (by: number) => void;
  onSelectPeriod: (y: number, m: number) => void;
  showYearArrows?: boolean;
  min?: string;
  max?: string;
  labelId?: string;
  className?: string;
}) {
  const minYear = min ? Number(min.slice(0, 4)) : undefined;
  const maxYear = max ? Number(max.slice(0, 4)) : undefined;

  const prevMonthNum = month === 0 ? 11 : month - 1;
  const prevMonthYear = month === 0 ? year - 1 : year;
  const nextMonthNum = month === 11 ? 0 : month + 1;
  const nextMonthYear = month === 11 ? year + 1 : year;

  const disablePrev =
    view === "days"
      ? !monthAllowed(prevMonthYear, prevMonthNum, min, max)
      : view === "months"
        ? Boolean(minYear !== undefined && year - 1 < minYear)
        : Boolean(minYear !== undefined && yearStart - 1 < minYear);

  const disableNext =
    view === "days"
      ? !monthAllowed(nextMonthYear, nextMonthNum, min, max)
      : view === "months"
        ? Boolean(maxYear !== undefined && year + 1 > maxYear)
        : Boolean(maxYear !== undefined && yearStart + 12 > maxYear);

  const navBtnClass =
    "grid size-9 shrink-0 place-items-center rounded-full text-ink-secondary transition-colors hover:bg-hairline hover:text-ink disabled:pointer-events-none disabled:opacity-30";

  function handlePrev() {
    if (view === "days") onStepMonth(-1);
    else if (view === "months") {
      const clamped = clampCalendarPeriod(year - 1, month, min, max);
      onSelectPeriod(clamped.y, clamped.m);
    } else {
      onYearStartChange(yearStart - 12);
    }
  }

  function handleNext() {
    if (view === "days") onStepMonth(1);
    else if (view === "months") {
      const clamped = clampCalendarPeriod(year + 1, month, min, max);
      onSelectPeriod(clamped.y, clamped.m);
    } else {
      onYearStartChange(yearStart + 12);
    }
  }

  return (
    <div className={cn("flex items-center gap-0.5", className)}>
      {showYearArrows && view === "days" && (
        <button
          type="button"
          onClick={() => onStepMonth(-12)}
          disabled={minYear !== undefined && year - 1 < minYear}
          aria-label="Previous year"
          className={navBtnClass}
        >
          <ChevronsLeft size={18} strokeWidth={2} aria-hidden />
        </button>
      )}
      <button
        type="button"
        onClick={handlePrev}
        disabled={disablePrev}
        aria-label={view === "days" ? "Previous month" : view === "months" ? "Previous year" : "Previous years"}
        className={navBtnClass}
      >
        <ChevronLeft size={18} strokeWidth={2} aria-hidden />
      </button>

      <div id={labelId} className="flex flex-1 items-center justify-center gap-1" aria-live="polite">
        {view === "days" && (
          <>
            <button
              type="button"
              onClick={() => onViewChange("months")}
              aria-label={`Choose month (currently ${MONTH_NAMES[month]})`}
              className="rounded-lg px-2 py-1 text-[16px] font-semibold tracking-[-0.2px] text-ink transition-colors hover:bg-accent-soft hover:text-accent"
            >
              {MONTH_NAMES[month]}
            </button>
            <button
              type="button"
              onClick={() => {
                onYearStartChange(year - 5);
                onViewChange("years");
              }}
              aria-label={`Choose year (currently ${year})`}
              className="rounded-lg px-2 py-1 text-[16px] font-semibold tracking-[-0.2px] tabular-nums text-ink transition-colors hover:bg-accent-soft hover:text-accent"
            >
              {year}
            </button>
          </>
        )}

        {view === "months" && (
          <button
            type="button"
            onClick={() => {
              onYearStartChange(year - 5);
              onViewChange("years");
            }}
            aria-label={`Choose year (currently ${year})`}
            className="rounded-lg px-2.5 py-1 text-[16px] font-semibold tracking-[-0.2px] tabular-nums text-ink transition-colors hover:bg-accent-soft hover:text-accent"
          >
            {year}
          </button>
        )}

        {view === "years" && (
          <button
            type="button"
            onClick={() => onViewChange("days")}
            aria-label="Back to calendar days"
            className="rounded-lg px-2.5 py-1 text-[15px] font-semibold tracking-[-0.2px] tabular-nums text-ink transition-colors hover:bg-hairline"
          >
            {yearStart} – {yearStart + 11}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={handleNext}
        disabled={disableNext}
        aria-label={view === "days" ? "Next month" : view === "months" ? "Next year" : "Next years"}
        className={navBtnClass}
      >
        <ChevronRight size={18} strokeWidth={2} aria-hidden />
      </button>
      {showYearArrows && view === "days" && (
        <button
          type="button"
          onClick={() => onStepMonth(12)}
          disabled={maxYear !== undefined && year + 1 > maxYear}
          aria-label="Next year"
          className={navBtnClass}
        >
          <ChevronsRight size={18} strokeWidth={2} aria-hidden />
        </button>
      )}
    </div>
  );
}

/**
 * Grid body shown instead of the day grid when choosing a month (all 12 months) or year (12 surrounding years).
 */
export function CalendarPeriodGrid({
  view,
  year,
  month,
  yearStart,
  todayYear,
  todayMonth,
  min,
  max,
  onSelectPeriod,
  onDone,
  className,
}: {
  view: Exclude<CalendarView, "days">;
  year: number;
  month: number;
  yearStart: number;
  todayYear?: number;
  todayMonth?: number;
  min?: string;
  max?: string;
  onSelectPeriod: (y: number, m: number) => void;
  onDone: () => void;
  className?: string;
}) {
  if (view === "months") {
    return (
      <div role="group" aria-label={`Months in ${year}`} className={cn("grid grid-cols-3 gap-2 py-2", className)}>
        {MONTH_NAMES.map((name, idx) => {
          const active = idx === month;
          const isCurrent = todayYear === year && todayMonth === idx;
          const ok = monthAllowed(year, idx, min, max);
          return (
            <button
              key={name}
              type="button"
              disabled={!ok}
              aria-pressed={active}
              onClick={() => {
                onSelectPeriod(year, idx);
                onDone();
              }}
              className={cn(
                "rounded-xl py-2.5 text-[14px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                active
                  ? "bg-accent font-semibold text-white"
                  : isCurrent
                    ? "font-semibold text-accent ring-1 ring-inset ring-accent/40 hover:bg-accent-soft"
                    : "text-ink hover:bg-accent-soft hover:text-accent",
                !ok && "pointer-events-none opacity-30",
              )}
            >
              {name.slice(0, 3)}
            </button>
          );
        })}
      </div>
    );
  }

  const years = Array.from({ length: 12 }, (_, i) => yearStart + i);
  return (
    <div role="group" aria-label={`Years ${yearStart} to ${yearStart + 11}`} className={cn("grid grid-cols-3 gap-2 py-2", className)}>
      {years.map((yr) => {
        const active = yr === year;
        const isCurrent = todayYear === yr;
        const ok = yearAllowed(yr, min, max);
        return (
          <button
            key={yr}
            type="button"
            disabled={!ok}
            aria-pressed={active}
            onClick={() => {
              const clamped = clampCalendarPeriod(yr, month, min, max);
              onSelectPeriod(clamped.y, clamped.m);
              onDone();
            }}
            className={cn(
              "rounded-xl py-2.5 text-[14px] tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              active
                ? "bg-accent font-semibold text-white"
                : isCurrent
                  ? "font-semibold text-accent ring-1 ring-inset ring-accent/40 hover:bg-accent-soft"
                  : "text-ink hover:bg-accent-soft hover:text-accent",
              !ok && "pointer-events-none opacity-30",
            )}
          >
            {yr}
          </button>
        );
      })}
    </div>
  );
}
