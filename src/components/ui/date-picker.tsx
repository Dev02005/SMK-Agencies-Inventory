"use client";

import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { fieldButtonClass, fieldSizes, PopoverPanel, usePopover } from "@/components/ui/popover";
import { MONTH_NAMES, WEEKDAYS_SHORT, monthGrid, moveCalendarFocus, partsOf, shiftCalendarMonths } from "@/lib/calendar";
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
  // Read when the calendar opens, not while rendering: pages are built ahead of time, when there is no today.
  const [today, setToday] = useState("");
  const allowed = (iso: string) => (!min || iso >= min) && (!max || iso <= max);
  // The month on screen. The calendar only shows while open, and opening always sets the focused day.
  const { y, m } = focus ? partsOf(focus) : { y: 0, m: 0 };
  const days = focus ? monthGrid(y, m) : [];

  function openPicker() {
    if (disabled) return;
    const now = todayISO();
    setToday(now);
    setFocus(value || (allowed(now) ? now : (min ?? max ?? now)));
    popover.show();
  }

  function pick(iso: string) {
    if (!allowed(iso)) return;
    onChange(iso);
    markEdited(triggerRef.current);
    close();
  }

  // Keep keyboard focus on the focused day as it moves (and when the calendar opens).
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focus}"]`)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, focus]);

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

  const step = (by: number, label: string, Icon: typeof ChevronLeft) => (
    <button
      type="button"
      onClick={() => setFocus(shiftCalendarMonths(focus, by))}
      aria-label={label}
      className="grid size-9 shrink-0 place-items-center rounded-full text-ink-secondary hover:bg-hairline hover:text-ink"
    >
      <Icon size={18} strokeWidth={2} aria-hidden />
    </button>
  );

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
        <div className="flex items-center gap-1 px-3 pt-3">
          {step(-12, "Previous year", ChevronsLeft)}
          {step(-1, "Previous month", ChevronLeft)}
          <p id={`${autoId}-month`} className="flex-1 text-center text-[16px] font-semibold tracking-[-0.2px] text-ink" aria-live="polite">
            {MONTH_NAMES[m]} {y}
          </p>
          {step(1, "Next month", ChevronRight)}
          {step(12, "Next year", ChevronsRight)}
        </div>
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
        <div className="flex items-center justify-between gap-2 border-t border-hairline px-4 py-2.5">
          <button type="button" onClick={() => pick(today)} disabled={!allowed(today)} className="text-[15px] font-medium text-link hover:underline disabled:opacity-40">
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
