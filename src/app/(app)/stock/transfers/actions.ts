"use server";

import { revalidatePath } from "next/cache";
import {
  addStockOut,
  addTransfer,
  deleteStockOut,
  deleteTransfer,
  editStockOut,
  editTransfer,
  getProducts,
  getStockBalances,
  getStockOut,
  getTransfer,
  receiveTransfer,
  type StockOutInput,
  type TransferInput,
} from "@/lib/data";

type Result = { ok: true; id: string } | { ok: false; problem: string };
type Line = { productId: string; qty: number };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function refresh() {
  revalidatePath("/");
  revalidatePath("/stock");
  revalidatePath("/stock/transfers");
  revalidatePath("/stock/movements");
  revalidatePath("/notifications");
}

/** Item lines from the form: blanks and zeros dropped, the same item twice made one line. */
function cleanLines(raw: unknown): Line[] {
  const lines: Line[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    const productId = text(r?.productId, 80);
    const qty = Number(r?.qty);
    if (!productId || !Number.isFinite(qty) || qty <= 0) continue;
    const same = lines.find((l) => l.productId === productId);
    if (same) same.qty += qty;
    else lines.push({ productId, qty });
  }
  return lines;
}

/**
 * Never more than the godown holds. On an edit, what this record already took out of the same godown is counted as
 * still there (it goes back before the new quantities leave).
 */
async function stockProblem(godownId: string, lines: Line[], already: Line[] = []): Promise<string | null> {
  const [balances, products] = await Promise.all([getStockBalances(), getProducts()]);
  for (const l of lines) {
    const has =
      (balances.find((b) => b.godownId === godownId && b.productId === l.productId)?.qty ?? 0) +
      already.filter((a) => a.productId === l.productId).reduce((s, a) => s + a.qty, 0);
    if (l.qty > has) {
      const name = products.find((p) => p.id === l.productId)?.name ?? "an item";
      return `The godown has only ${Math.max(0, has)} of ${name}.`;
    }
  }
  return null;
}

const failed = (err: unknown, fallback: string): Result => ({ ok: false, problem: err instanceof Error ? err.message : fallback });

// ── Self transfers (between our godowns) ────────────────────────────────────

function cleanTransfer(input: TransferInput): { value: TransferInput } | { problem: string } {
  const lines = cleanLines(input?.lines);
  const from = text(input?.from, 80);
  const to = text(input?.to, 80);
  if (!isDate(input?.date)) return { problem: "Choose the date." };
  if (!from) return { problem: "Choose the godown it leaves from." };
  if (!to) return { problem: "Choose the godown it goes to." };
  if (from === to) return { problem: "Choose two different godowns." };
  if (lines.length === 0) return { problem: "Add at least one item with a quantity." };
  const status = input?.status === "received" ? "received" : input?.status === "in_transit" ? "in_transit" : undefined;
  return {
    value: {
      date: input.date,
      from,
      to,
      vehicle: text(input?.vehicle, 40),
      lines,
      note: text(input?.note, 300) || undefined,
      status,
      receivedOn: status === "received" && isDate(input?.receivedOn) ? input.receivedOn : undefined,
    },
  };
}

export async function createTransferAction(input: TransferInput): Promise<Result> {
  const clean = cleanTransfer(input);
  if ("problem" in clean) return { ok: false, problem: clean.problem };
  const problem = await stockProblem(clean.value.from, clean.value.lines);
  if (problem) return { ok: false, problem };
  try {
    const t = await addTransfer(clean.value);
    refresh();
    return { ok: true, id: t.id };
  } catch (err) {
    return failed(err, "Couldn't save the transfer.");
  }
}

export async function updateTransferAction(id: string, input: TransferInput): Promise<Result> {
  const clean = cleanTransfer(input);
  if ("problem" in clean) return { ok: false, problem: clean.problem };
  const old = await getTransfer(text(id, 80));
  if (!old) return { ok: false, problem: "That transfer wasn't found." };
  const problem = await stockProblem(clean.value.from, clean.value.lines, old.from === clean.value.from ? old.lines : []);
  if (problem) return { ok: false, problem };
  try {
    const t = await editTransfer(old.id, clean.value);
    if (!t) return { ok: false, problem: "That transfer wasn't found." };
    refresh();
    return { ok: true, id: t.id };
  } catch (err) {
    return failed(err, "Couldn't save the transfer.");
  }
}

export async function receiveTransferAction(id: string, on: string): Promise<Result> {
  if (!isDate(on)) return { ok: false, problem: "Choose the day it arrived." };
  try {
    const t = await receiveTransfer(text(id, 80), on);
    if (!t) return { ok: false, problem: "That transfer wasn't found." };
    refresh();
    return { ok: true, id: t.id };
  } catch (err) {
    return failed(err, "Couldn't mark it received.");
  }
}

export async function deleteTransferAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  try {
    if (!(await deleteTransfer(text(id, 80)))) return { ok: false, problem: "That transfer wasn't found." };
    refresh();
    return { ok: true };
  } catch (err) {
    return failed(err, "Couldn't delete the transfer.") as { ok: false; problem: string };
  }
}

// ── Carry forward: stock carried to someone else, bag count only, no money ────────

function cleanStockOut(input: StockOutInput): { value: StockOutInput } | { problem: string } {
  const lines = cleanLines(input?.lines);
  const godownId = text(input?.godownId, 80);
  const partyId = text(input?.partyId, 80) || undefined;
  const toName = text(input?.toName, 80);
  if (!isDate(input?.date)) return { problem: "Choose the date." };
  if (!godownId) return { problem: "Choose the godown it leaves from." };
  if (!partyId && !toName) return { problem: "Choose who takes it, or type their name." };
  if (lines.length === 0) return { problem: "Add at least one item with a quantity." };
  return {
    value: {
      date: input.date,
      godownId,
      partyId,
      toName,
      place: text(input?.place, 60) || undefined,
      vehicle: text(input?.vehicle, 40) || undefined,
      lines,
      note: text(input?.note, 300) || undefined,
    },
  };
}

export async function createStockOutAction(input: StockOutInput): Promise<Result> {
  const clean = cleanStockOut(input);
  if ("problem" in clean) return { ok: false, problem: clean.problem };
  const problem = await stockProblem(clean.value.godownId, clean.value.lines);
  if (problem) return { ok: false, problem };
  try {
    const o = await addStockOut(clean.value);
    refresh();
    return { ok: true, id: o.id };
  } catch (err) {
    return failed(err, "Couldn't save the transfer.");
  }
}

export async function updateStockOutAction(id: string, input: StockOutInput): Promise<Result> {
  const clean = cleanStockOut(input);
  if ("problem" in clean) return { ok: false, problem: clean.problem };
  const old = await getStockOut(text(id, 80));
  if (!old) return { ok: false, problem: "That transfer wasn't found." };
  const problem = await stockProblem(clean.value.godownId, clean.value.lines, old.godownId === clean.value.godownId ? old.lines : []);
  if (problem) return { ok: false, problem };
  try {
    const o = await editStockOut(old.id, clean.value);
    if (!o) return { ok: false, problem: "That transfer wasn't found." };
    refresh();
    return { ok: true, id: o.id };
  } catch (err) {
    return failed(err, "Couldn't save the transfer.");
  }
}

export async function deleteStockOutAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  try {
    if (!(await deleteStockOut(text(id, 80)))) return { ok: false, problem: "That transfer wasn't found." };
    refresh();
    return { ok: true };
  } catch (err) {
    return failed(err, "Couldn't delete the transfer.") as { ok: false; problem: string };
  }
}
