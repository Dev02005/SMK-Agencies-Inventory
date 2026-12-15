import "server-only";
import { readRecord, writeRecord } from "./store";

const FILE = "owner-checklist.json";

export type Cadence = "daily" | "monthly" | "quarterly";
export const cadences: Cadence[] = ["daily", "monthly", "quarterly"];

/** One thing the owner does every day, month or quarter. */
export type ChecklistItem = { id: string; text: string; cadence: Cadence };
/** One item ticked for one day ("2026-12-15"), month ("2026-12") or quarter ("2026-Q4"), by one person. */
export type ChecklistTick = { itemId: string; period: string; profileId: string; at: string };

/** The owner's own lists, from their notebook, used until they change them. */
const defaults: Record<Cadence, string[]> = {
  daily: [
    "Previous day sales & quantity verification",
    "Balance cash verification (employees)",
    "Totals verification",
    "Sales follow-up (orders)",
    "Payments follow-up",
    "Morning medicine",
    "Expenses",
    "Drivers daily maintenance",
    "Previous day quantity verification with godowns and lorries",
    "Paper memos",
    "Homoeo medicine (evening)",
    "Retail verification",
  ],
  monthly: [
    "Purchase quantities (all companies)",
    "Sub-dealer data: Sagar",
    "Sub-dealer data: Maha",
    "Sub-dealer data: UltraTech",
    "GSTR-1 (both firms)",
    "Rent bills",
    "C&F bills",
    "Bank statements upload into Tally",
    "Power bills",
    "Papers to the accountant",
  ],
  quarterly: ["Advance tax", "Vehicle taxes", "TDS", "Municipal taxes"],
};

const defaultItems = (): ChecklistItem[] => cadences.flatMap((c) => defaults[c].map((text, i) => ({ id: `chk-${c}-${i + 1}`, text, cadence: c })));

const isItem = (x: unknown): x is ChecklistItem => {
  const i = x as Partial<ChecklistItem> | null;
  return Boolean(i && typeof i.id === "string" && typeof i.text === "string" && i.text.trim() && cadences.includes(i.cadence as Cadence));
};
const isTick = (x: unknown): x is ChecklistTick => {
  const t = x as Partial<ChecklistTick> | null;
  return Boolean(t && typeof t.itemId === "string" && typeof t.period === "string" && typeof t.profileId === "string");
};

/** The saved lists and ticks; the notebook's lists while nothing has been saved yet. */
export function readChecklist(): { items: ChecklistItem[]; ticks: ChecklistTick[] } {
  const data = readRecord(FILE) as { items?: unknown[]; ticks?: unknown[] } | undefined;
  const items = Array.isArray(data?.items) ? data.items.filter(isItem) : defaultItems();
  const ticks = Array.isArray(data?.ticks) ? data.ticks.filter(isTick) : [];
  return { items, ticks };
}

/** Saves both; call it only inside saving(). */
export function writeChecklist(items: ChecklistItem[], ticks: ChecklistTick[]) {
  writeRecord(FILE, { about: "The owner's daily, monthly and quarterly activities, and what was ticked for each day, month or quarter.", items, ticks });
}

/** The day, month or quarter a tick counts for, from today's date in India ("2026-12-15"). */
export function periodOf(cadence: Cadence, today: string): string {
  if (cadence === "daily") return today;
  if (cadence === "monthly") return today.slice(0, 7);
  return `${today.slice(0, 4)}-Q${Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1}`;
}
