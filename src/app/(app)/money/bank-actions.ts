"use server";

import { revalidatePath } from "next/cache";
import { addBusinessBankAccount, deleteBusinessBankAccount, getCurrentUser, getFirms, updateBusinessBankAccount } from "@/lib/data";
import { assignBankLine, authoriseBankLine, importBankLines, setBankLineIgnored, type ImportRow } from "@/lib/data/bank-lines";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const officeOrOwner = async () => {
  const role = (await getCurrentUser()).role;
  return role === "owner" || role === "office";
};

const failed = (err: unknown, fallback: string) => ({ ok: false as const, error: err instanceof Error ? err.message : fallback });

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Only well-formed rows get through: a real date, a positive amount, in or out, short text. */
function cleanRows(input: unknown): ImportRow[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 3000) return null;
  const rows: ImportRow[] = [];
  for (const r of input as Record<string, unknown>[]) {
    const date = text(r?.date, 10);
    const amount = typeof r?.amount === "number" ? Math.round(r.amount * 100) / 100 : NaN;
    const direction = r?.direction === "in" || r?.direction === "out" ? r.direction : null;
    const balance = typeof r?.balance === "number" && Number.isFinite(r.balance) ? Math.round(r.balance * 100) / 100 : undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || !(amount > 0 && amount < 1e10) || !direction) return null;
    rows.push({ date, amount, direction, description: text(r?.description, 400), ref: text(r?.ref, 80) || undefined, balance });
  }
  return rows;
}

function refresh() {
  revalidatePath("/money", "layout");
  revalidatePath("/parties", "layout");
}

export async function importBankLinesAction(accountId: string, rows: unknown): Promise<Result<{ added: number; skipped: number }>> {
  if (!(await officeOrOwner())) return { ok: false, error: "Only the owner and the office can import bank statements." };
  const clean = cleanRows(rows);
  if (!clean) return { ok: false, error: "The statement's rows couldn't be read. Choose the PDF again." };
  try {
    const result = await importBankLines(text(accountId, 80), clean);
    refresh();
    return { ok: true, ...result };
  } catch (err) {
    return failed(err, "Couldn't save the statement lines.");
  }
}

export async function assignBankLineAction(id: string, partyId: string, collectedBy?: string): Promise<Result> {
  if (!(await officeOrOwner())) return { ok: false, error: "Only the owner and the office can assign bank lines." };
  try {
    await assignBankLine(text(id, 80), text(partyId, 80), text(collectedBy, 80) || undefined);
    refresh();
    return { ok: true };
  } catch (err) {
    return failed(err, "Couldn't save who it is from.");
  }
}

export async function ignoreBankLineAction(id: string, ignored: boolean): Promise<Result> {
  if (!(await officeOrOwner())) return { ok: false, error: "Only the owner and the office can change bank lines." };
  try {
    await setBankLineIgnored(text(id, 80), Boolean(ignored));
    refresh();
    return { ok: true };
  } catch (err) {
    return failed(err, "Couldn't change the bank line.");
  }
}

export async function authoriseBankLineAction(id: string, matchId?: string): Promise<Result> {
  if ((await getCurrentUser()).role !== "owner") return { ok: false, error: "Only the owner can authorise bank lines." };
  try {
    await authoriseBankLine(text(id, 80), text(matchId, 80) || undefined);
    refresh();
    return { ok: true };
  } catch (err) {
    return failed(err, "Couldn't authorise the bank line.");
  }
}

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export type BusinessBankInput = {
  firmId: string;
  bank: string;
  name: string;
  accountNo: string;
  ifsc?: string;
  branch?: string;
  openingBalance: number;
};

function validateBankInput(input: BusinessBankInput):
  | { ok: false; error: string }
  | { ok: true; value: { firmId: string; bank: string; accountNo: string; ifsc: string; branch?: string; name: string; openingBalance: number } } {
  const bank = text(input?.bank, 60);
  if (bank.length < 2) return { ok: false, error: "Choose the bank." };
  const accountNo = text(input?.accountNo, 30).replace(/\s/g, "");
  if (!/^\d{6,20}$/.test(accountNo)) return { ok: false, error: "Enter the account number (6 to 20 digits)." };
  const ifsc = text(input?.ifsc, 11).toUpperCase();
  if (!ifsc || !IFSC_RE.test(ifsc)) return { ok: false, error: "Enter a valid 11-character IFSC code (e.g. HDFC0001012)." };
  const opening = Number(input?.openingBalance);
  if (!Number.isFinite(opening) || Math.abs(opening) > 1_000_000_000) return { ok: false, error: "Enter the opening balance as a number." };
  const branch = text(input?.branch, 60) || undefined;
  const name = text(input?.name, 60) || [bank.replace(/ (Bank|of India)$/i, ""), branch].filter(Boolean).join(" · ");
  return {
    ok: true,
    value: {
      firmId: text(input?.firmId, 60),
      bank,
      accountNo,
      ifsc,
      branch,
      name,
      openingBalance: Math.round(opening * 100) / 100,
    },
  };
}

export async function createBusinessBankAction(input: BusinessBankInput): Promise<Result<{ id: string; name: string }>> {
  if (!(await officeOrOwner())) return { ok: false, error: "Only the owner and the office can add bank accounts." };
  const clean = validateBankInput(input);
  if (!clean.ok) return clean;
  const firms = await getFirms();
  const firmId = firms.some((f) => f.id === clean.value.firmId) ? clean.value.firmId : (firms[0]?.id ?? "");
  if (!firmId) return { ok: false, error: "Choose the firm for this bank account." };
  try {
    const saved = await addBusinessBankAccount({ ...clean.value, firmId });
    revalidatePath("/money", "layout");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true, id: saved.id, name: saved.name };
  } catch (err) {
    return failed(err, "Couldn't add the bank account.");
  }
}

export async function updateBusinessBankAction(id: string, input: BusinessBankInput): Promise<Result<{ name: string }>> {
  if (!(await officeOrOwner())) return { ok: false, error: "Only the owner and the office can edit bank accounts." };
  const clean = validateBankInput(input);
  if (!clean.ok) return clean;
  const firms = await getFirms();
  const firmId = firms.some((f) => f.id === clean.value.firmId) ? clean.value.firmId : (firms[0]?.id ?? "");
  if (!firmId) return { ok: false, error: "Choose the firm for this bank account." };
  try {
    const updated = await updateBusinessBankAccount(text(id, 80), { ...clean.value, firmId });
    if (!updated) return { ok: false, error: "Bank account not found." };
    revalidatePath("/money", "layout");
    revalidatePath(`/money/banks/${id}`);
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true, name: updated.name };
  } catch (err) {
    return failed(err, "Couldn't update the bank account.");
  }
}

export async function deleteBusinessBankAction(id: string): Promise<Result> {
  if ((await getCurrentUser()).role !== "owner") return { ok: false, error: "Only the owner can remove bank accounts." };
  try {
    const ok = await deleteBusinessBankAccount(text(id, 80));
    if (!ok) return { ok: false, error: "Bank account not found." };
    revalidatePath("/money", "layout");
    revalidatePath("/dashboard");
    revalidatePath("/reports");
    return { ok: true };
  } catch (err) {
    return failed(err, "Couldn't remove the bank account.");
  }
}
