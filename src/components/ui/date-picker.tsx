"use client";

import { CalendarDays } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CalendarPeriodGrid, CalendarPeriodHeader, clampCalendarPeriod, type CalendarView } from "@/components/ui/calendar-period";
import { fieldButtonClass, fieldSizes, PopoverPanel, usePopover } from "@/components/ui/popover";
import { WEEKDAYS_SHORT, daysInMonth, isoOf, monthGrid, moveCalendarFocus, partsOf, shiftCalendarMonths } from "@/lib/calendar";
import { cn } from "@/lib/cn";
import { formatDate, todayISO } from "@/lib/format";
import { markEdited } from "@/lib/unsaved";

/**
 * The app's date field, used instead of the browser's own so it looks the same everywhere. A calendar panel
 * under the field (a bottom sheet on phones). Value is "YYYY-MM-DD" or "" like a native date input.
 * Keyboard: arrows move a day or a week, Page Up/Down a month (with Shift a year), Home/End the week, Enter picks.
 */
export function DatePicker({
  id,
  value,
  onChange,
  label,
  placeholder = "Choose a date",
  min,
  max,
  clearable = false,
  size = "md",
  disabled,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  /** The field's label: the sheet title on phones and the calendar's name for screen readers. */
  label?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  /** Offers "Clear", for dates that may be left empty. */
  clearable?: boolean;
  size?: keyof typeof fieldSizes;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const autoId = useId();
  const name = label ?? ariaLabel ?? "Date";
  const popover = usePopover({ width: 312, height: 420 });
  const { triggerRef, open, close } = popover;
  const gridRef = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(value);
  const [calView, setCalView] = useState<CalendarView>("days");
  const [yearStart, setYearStart] = useState(0);
  // Read when the calendar opens, not while rendering: pages are built ahead of time, when there is no today.
  const [today, setToday] = useState("");
  const allowed = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  // The month on screen. The calendar only shows while open, and opening always sets the focused day.
  const { y, m, d } = focus ? partsOf(focus) : { y: 0, m: 0, d: 1 };
  const todayParts = today ? partsOf(today) : { y: 0, m: 0 };
  const days = focus ? monthGrid(y, m) : [];

  function openPicker() {
    if (disabled) return;
    const now = todayISO();
    const initial = value || (allowed(now) ? now : (min ?? max ?? now));
    setToday(now);
    setFocus(initial);
    setYearStart(partsOf(initial).y - 5);
    setCalView("days");
    popover.show();
  }

  function pick(iso: string) {
    if (!allowed(iso)) return;
    onChange(iso);
    markEdited(triggerRef.current);
    close();
  }

  function selectPeriod(ny: number, nm: number) {
    const clamped = clampCalendarPeriod(ny, nm, min, max);
    const nextIso = isoOf(clamped.y, clamped.m, Math.min(d, daysInMonth(clamped.y, clamped.m)));
    setFocus(min && nextIso < min ? min : max && nextIso > max ? max : nextIso);
  }

  function stepMonth(by: number) {
    const shifted = shiftCalendarMonths(focus, by);
    const p = partsOf(shifted);
    selectPeriod(p.y, p.m);
  }

  // Keep keyboard focus on the focused day as it moves (and when the calendar opens).
  useEffect(() => {
    if (!open || calView !== "days") return;
    const frame = requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focus}"]`)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, calView, focus]);

  function onGridKey(e: KeyboardEvent) {
    const moved = moveCalendarFocus(e.key, focus, e.shiftKey);
    if (moved) {
      e.preventDefault();
      setFocus(moved);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(focus);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : openPicker())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPicker();
          }
        }}
        className={cn(fieldButtonClass, fieldSizes[size], "tabular-nums", open && "border-accent ring-2 ring-accent/25", className)}
      >
        <CalendarDays size={size === "md" ? 19 : 16} strokeWidth={1.75} className="shrink-0 text-accent" aria-hidden />
        <span className={cn("min-w-0 flex-1 truncate", !value && "text-ink-tertiary")}>{value ? formatDate(value) : placeholder}</span>
      </button>

      <PopoverPanel popover={popover} title={name}>
        <CalendarPeriodHeader
          year={y}
          month={m}
          view={calView}
          onViewChange={setCalView}
          yearStart={yearStart}
          onYearStartChange={setYearStart}
          onStepMonth={stepMonth}
          onSelectPeriod={selectPeriod}
          showYearArrows
          min={min}
          max={max}
          labelId={`${autoId}-month`}
          className="px-3 pt-3"
        />
        {calView === "days" ? (
          <>
            <div className="grid grid-cols-7 px-3 pt-2 text-center text-[12px] font-medium text-ink-tertiary" aria-hidden>
              {WEEKDAYS_SHORT.map((w) => (
                <span key={w} className="py-1">
                  {w}
                </span>
              ))}
            </div>
            <div ref={gridRef} role="group" aria-labelledby={`${autoId}-month`} onKeyDown={onGridKey} className="grid grid-cols-7 gap-y-1 px-3 pb-2">
              {days.map((iso) => {
                const inMonth = partsOf(iso).m === m;
                const selected = iso === value;
                const ok = allowed(iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    data-day={iso}
                    tabIndex={iso === focus ? 0 : -1}
                    aria-pressed={selected}
                    aria-current={iso === today ? "date" : undefined}
                    aria-label={formatDate(iso)}
                    aria-disabled={!ok}
                    onClick={() => pick(iso)}
                    className={cn(
                      "mx-auto grid size-10 place-items-center rounded-full text-[15px] tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
                      selected
                        ? "bg-accent font-semibold text-white"
                        : iso === today
                          ? "font-semibold text-accent ring-1 ring-inset ring-accent/40 hover:bg-accent-soft"
                          : inMonth
                            ? "text-ink hover:bg-accent-soft"
                            : "text-ink-tertiary/70 hover:bg-hairline",
                      !ok && "pointer-events-none opacity-30",
                    )}
                  >
                    {partsOf(iso).d}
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
            min={min}
            max={max}
            onSelectPeriod={selectPeriod}
            onDone={() => setCalView("days")}
            className="px-3 pb-2 pt-3"
          />
        )}
        <div className="flex items-center justify-between gap-2 border-t border-hairline px-4 py-2.5">
          <button
            type="button"
            onClick={() => {
              setCalView("days");
              pick(today);
            }}
            disabled={!allowed(today)}
            className="text-[15px] font-medium text-link hover:underline disabled:opacity-40"
          >
            Today
          </button>
          {clearable && value && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                markEdited(triggerRef.current);
                close();
              }}
              className="text-[15px] text-ink-secondary hover:text-ink hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      </PopoverPanel>
    </>
  );
}
