import { addDaysISO } from "@/lib/format";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const WEEKDAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const pad = (n: number) => String(n).padStart(2, "0");

export function isoOf(y: number, m: number, d: number): string {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

export function partsOf(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m: m - 1, d };
}

export function weekdayOf(iso: string): number {
  const { y, m, d } = partsOf(iso);
  return new Date(Date.UTC(y, m, d)).getUTCDay();
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
}

/** The 42 days (six weeks, Sunday first) shown for a month, with the edges of the months either side. */
export function monthGrid(y: number, m: number): string[] {
  const first = isoOf(y, m, 1);
  const start = addDaysISO(first, -weekdayOf(first));
  return Array.from({ length: 42 }, (_, i) => addDaysISO(start, i));
}

/** The same day in another month, kept inside that month ("31 Jan" + 1 month → "28 Feb"). */
export function shiftCalendarMonths(iso: string, by: number): string {
  const { y, m, d } = partsOf(iso);
  const total = y * 12 + m + by;
  const ny = Math.floor(total / 12);
  const nm = total % 12;
  return isoOf(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

/** Move a calendar focus date on standard grid keys; returns null for unhandled keys. */
export function moveCalendarFocus(key: string, focus: string, shiftKey = false): string | null {
  switch (key) {
    case "ArrowLeft":
      return addDaysISO(focus, -1);
    case "ArrowRight":
      return addDaysISO(focus, 1);
    case "ArrowUp":
      return addDaysISO(focus, -7);
    case "ArrowDown":
      return addDaysISO(focus, 7);
    case "PageUp":
      return shiftCalendarMonths(focus, shiftKey ? -12 : -1);
    case "PageDown":
      return shiftCalendarMonths(focus, shiftKey ? 12 : 1);
    case "Home":
      return addDaysISO(focus, -weekdayOf(focus));
    case "End":
      return addDaysISO(focus, 6 - weekdayOf(focus));
    default:
      return null;
  }
}
