import "server-only";
import { expenseHeadLabels } from "@/lib/labels";
import { readRecord, writeRecord } from "./store";
import type { DefaultExpenseHead, Expense } from "./types";

const FILE = "expense-heads.json";

export type ExpenseHeadItem = {
  value: string;
  label: string;
  count?: number;
};

const defaultOrder: DefaultExpenseHead[] = [
  "rent",
  "salary",
  "driver",
  "fuel",
  "loading",
  "vehicle_repair",
  "electricity",
  "office",
  "other",
];

const defaultExpenseHeads = (): ExpenseHeadItem[] =>
  defaultOrder.map((value) => ({ value, label: expenseHeadLabels[value] }));

const cleanLabel = (raw: unknown) =>
  typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

function isHeadItem(v: unknown): v is { value: string; label: string } {
  const x = v as Partial<ExpenseHeadItem> | null;
  return Boolean(x && typeof x.value === "string" && x.value.trim() && cleanLabel(x.label));
}

/** Saved expense heads from `expense-heads.json`, or the 9 built-in heads if none have been saved yet. */
export function readExpenseHeadsFile(): { value: string; label: string }[] {
  const data = readRecord(FILE) as { heads?: unknown[] } | undefined;
  const saved = Array.isArray(data?.heads)
    ? data.heads.filter(isHeadItem).map((h) => ({ value: h.value.trim(), label: cleanLabel(h.label) }))
    : [];
  if (saved.length === 0) return defaultExpenseHeads();
  if (!saved.some((h) => h.value === "other")) saved.push({ value: "other", label: expenseHeadLabels.other });
  return saved;
}

export function expenseHeadLabelMap(heads = readExpenseHeadsFile()): Record<string, string> {
  return Object.fromEntries(heads.map((h) => [h.value, h.label]));
}

function writeHeads(heads: { value: string; label: string }[]) {
  writeRecord(FILE, {
    about: "Expense categories shown in Money › Expenses and Settings › Expense heads.",
    heads,
  });
}

/** Adds a new expense head; call only inside `saving()`. */
export function addExpenseHeadRecord(labelInput: string): { ok: true; item: ExpenseHeadItem } | { ok: false; problem: string } {
  const label = cleanLabel(labelInput);
  if (label.length < 2 || label.length > 40) {
    return { ok: false, problem: "Enter an expense head name between 2 and 40 characters." };
  }
  const heads = readExpenseHeadsFile();
  if (heads.some((h) => h.label.toLowerCase() === label.toLowerCase())) {
    return { ok: false, problem: `"${label}" is already in the list.` };
  }
  const base = slugify(label) || `head_${Date.now().toString(36)}`;
  let value = base;
  let n = 2;
  while (heads.some((h) => h.value === value)) {
    value = `${base}_${n++}`;
  }
  const item = { value, label };
  const otherIndex = heads.findIndex((h) => h.value === "other");
  const next = otherIndex >= 0 ? [...heads.slice(0, otherIndex), item, ...heads.slice(otherIndex)] : [...heads, item];
  writeHeads(next);
  return { ok: true, item };
}

/** Renames an expense head's display label; call only inside `saving()`. */
export function renameExpenseHeadRecord(
  valueInput: string,
  labelInput: string,
): { ok: true; item: ExpenseHeadItem } | { ok: false; problem: string } {
  const value = valueInput.trim();
  const label = cleanLabel(labelInput);
  if (label.length < 2 || label.length > 40) {
    return { ok: false, problem: "Enter an expense head name between 2 and 40 characters." };
  }
  const heads = readExpenseHeadsFile();
  const target = heads.find((h) => h.value === value);
  if (!target) return { ok: false, problem: "Expense head not found." };
  if (heads.some((h) => h.value !== value && h.label.toLowerCase() === label.toLowerCase())) {
    return { ok: false, problem: `Another head is already named "${label}".` };
  }
  const updated = { value, label };
  writeHeads(heads.map((h) => (h.value === value ? updated : h)));
  return { ok: true, item: updated };
}

/** Deletes an unused expense head (never `"other"`); call only inside `saving()`. */
export function removeExpenseHeadRecord(
  valueInput: string,
  expenses: Expense[],
): { ok: true } | { ok: false; problem: string } {
  const value = valueInput.trim();
  if (value === "other") return { ok: false, problem: '"Other" is kept as the fallback expense head.' };
  const heads = readExpenseHeadsFile();
  if (!heads.some((h) => h.value === value)) return { ok: false, problem: "Expense head not found." };
  const used = expenses.filter((e) => e.head === value).length;
  if (used > 0) {
    return { ok: false, problem: `Used on ${used} saved ${used === 1 ? "expense" : "expenses"} — rename it instead.` };
  }
  writeHeads(heads.filter((h) => h.value !== value));
  return { ok: true };
}
