"use server";

import { revalidatePath } from "next/cache";
import {
  addChitRecord,
  addRentalRecord,
  deleteChit,
  deleteDocumentRecord,
  deletePolicyRecord,
  deleteRental,
  editChitRecord,
  getChits,
  getCurrentUser,
  getPolicies,
  getRentals,
  recordChitLifted,
  recordChitPayment,
  recordRentPayment,
  saveDocumentRecord,
  savePolicyRecord,
  type Attachment,
} from "@/lib/data";
import { cleanAttachments, deleteFiles, droppedFiles } from "@/lib/data/files";
import { shiftMonth } from "@/lib/format";
import { isPersonalUnlocked } from "@/lib/personal-lock";

export type RecordResult = { ok: true } | { ok: false; problem: string };

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
/** Rupees rounded to paise, or null when it isn't a sensible amount. */
const money = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100_000_000 ? Math.round(v * 100) / 100 : null);
const whole = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

/** Personal records are the owner's, and only while Personal is unlocked with the PIN. */
async function locked(): Promise<string | null> {
  if ((await getCurrentUser()).role !== "owner") return "Only the owner can change personal records.";
  if (!(await isPersonalUnlocked())) return "Personal is locked. Enter the PIN again.";
  return null;
}

// ── Chits ────────────────────────────────────────────────────────────────────

export type ChitInput = {
  organiser: string;
  chitNo: string;
  scope: "business" | "personal";
  totalValue: number;
  months: number;
  instalment: number;
  startDate: string;
  paidMonths: number;
  paidBefore: number | null;
  /** Chit papers, optional. */
  files?: Attachment[];
};

function cleanChit(input: ChitInput): Omit<Parameters<typeof addChitRecord>[0], never> | string {
  const organiser = text(input?.organiser, 60);
  if (organiser.length < 2) return "Enter the chit company.";
  const totalValue = money(input.totalValue);
  if (!totalValue) return "Enter the chit value.";
  const months = whole(input.months, 1, 120);
  if (!months) return "Enter how many months the chit runs (1 to 120).";
  const instalment = money(input.instalment);
  if (!instalment) return "Enter the monthly instalment.";
  if (!isDate(input.startDate)) return "Enter the first instalment date.";
  const paidMonths = whole(input.paidMonths, 0, months);
  if (paidMonths === null) return "Instalments already paid can't be more than the months.";
  const paidBefore = input.paidBefore === null || paidMonths === 0 ? undefined : money(input.paidBefore);
  if (paidBefore === null) return "Enter what was paid so far in rupees.";
  const files = cleanAttachments(input.files);
  return {
    organiser,
    chitNo: text(input.chitNo, 30),
    scope: input.scope === "business" ? "business" : "personal",
    totalValue,
    months,
    instalment,
    startDate: input.startDate,
    dueDay: Number(input.startDate.slice(8, 10)),
    paidMonths,
    paidBefore,
    ...(files.length ? { files } : {}),
  };
}

export async function addChit(input: ChitInput): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const chit = cleanChit(input);
  if (typeof chit === "string") return { ok: false, problem: chit };
  await addChitRecord(chit);
  return { ok: true };
}

/** Saves changes to a chit: every field, and its papers (instalments recorded in the app stay). */
export async function editChit(id: string, input: ChitInput): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const chit = cleanChit(input);
  if (typeof chit === "string") return { ok: false, problem: chit };
  const result = await editChitRecord(String(id), { ...chit, files: chit.files });
  if (!result) return { ok: false, problem: "That chit is no longer there. Reload the page." };
  await deleteFiles(droppedFiles(result.before.files, result.saved.files));
  return { ok: true };
}

/** The next instalment: the day it was paid and what was paid (it can be less than the full instalment). */
export async function recordInstalment(id: string, input: { date: string; amount: number }): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const chit = (await getChits()).find((c) => c.id === id);
  if (!chit) return { ok: false, problem: "That chit is no longer there. Reload the page." };
  if (chit.paidMonths >= chit.months) return { ok: false, problem: "Every instalment of this chit is already paid." };
  if (!isDate(input?.date)) return { ok: false, problem: "Enter the day it was paid." };
  const amount = money(input.amount);
  if (!amount || amount > chit.instalment * 10) return { ok: false, problem: "Enter the amount paid." };
  await recordChitPayment(id, { month: chit.paidMonths + 1, date: input.date, amount });
  return { ok: true };
}

/** The month the chit was lifted (taken) and what was received. */
export async function recordLifted(id: string, input: { month: number; amount: number; date: string }): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const chit = (await getChits()).find((c) => c.id === id);
  if (!chit) return { ok: false, problem: "That chit is no longer there. Reload the page." };
  if (chit.lifted) return { ok: false, problem: "This chit is already lifted." };
  const month = whole(input?.month, 1, chit.months);
  if (!month) return { ok: false, problem: `Enter the month it was lifted (1 to ${chit.months}).` };
  const amount = money(input.amount);
  if (!amount || amount > chit.totalValue) return { ok: false, problem: "Enter the amount received (not more than the chit value)." };
  if (!isDate(input.date)) return { ok: false, problem: "Enter the day it was lifted." };
  await recordChitLifted(id, { month, amount, date: input.date });
  return { ok: true };
}

// ── Rents ────────────────────────────────────────────────────────────────────

export type RentInput = {
  direction: "received" | "paid";
  property: string;
  counterparty: string;
  phone: string;
  monthlyRent: number;
  dueDay: number;
  advance: number;
  agreementEnd: string;
  paidThrough: string;
  scope: "business" | "personal";
};

export async function addRent(input: RentInput): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const property = text(input?.property, 80);
  if (property.length < 2) return { ok: false, problem: "Enter the property." };
  const counterparty = text(input.counterparty, 60);
  if (counterparty.length < 2) return { ok: false, problem: input.direction === "paid" ? "Enter the owner's name." : "Enter the tenant's name." };
  const phone = text(input.phone, 15).replace(/\D/g, "");
  if (phone && phone.length !== 10) return { ok: false, problem: "Enter a 10-digit mobile number, or leave it empty." };
  const monthlyRent = money(input.monthlyRent);
  if (!monthlyRent) return { ok: false, problem: "Enter the monthly rent." };
  const dueDay = whole(input.dueDay, 1, 31);
  if (!dueDay) return { ok: false, problem: "Enter the day of the month the rent is due (1 to 31)." };
  const advance = money(input.advance);
  if (advance === null) return { ok: false, problem: "Enter the advance in rupees, or 0." };
  if (!isDate(input.agreementEnd)) return { ok: false, problem: "Enter when the agreement ends." };
  if (!isMonth(input.paidThrough)) return { ok: false, problem: "Choose the month the rent is paid up to." };
  await addRentalRecord({
    property,
    direction: input.direction === "paid" ? "paid" : "received",
    counterparty,
    phone: phone || undefined,
    monthlyRent,
    advance,
    dueDay,
    agreementEnd: input.agreementEnd,
    paidThrough: input.paidThrough,
    scope: input.scope === "business" ? "business" : "personal",
  });
  return { ok: true };
}

/** One month's rent received (or paid): the month after the one it was paid up to. */
export async function recordRent(id: string, input: { date: string; amount: number }): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const rental = (await getRentals()).find((r) => r.id === id);
  if (!rental) return { ok: false, problem: "That rent is no longer there. Reload the page." };
  if (!isDate(input?.date)) return { ok: false, problem: "Enter the day it was paid." };
  const amount = money(input.amount);
  if (!amount) return { ok: false, problem: "Enter the amount." };
  await recordRentPayment(id, { month: shiftMonth(rental.paidThrough, 1), date: input.date, amount });
  return { ok: true };
}

// ── Deleting ─────────────────────────────────────────────────────────────────

export async function removeChit(id: string): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const files = (await getChits()).find((c) => c.id === id)?.files ?? [];
  if (!(await deleteChit(String(id)))) return { ok: false, problem: "Only chits you added can be deleted." };
  await deleteFiles(files.map((f) => f.id));
  return { ok: true };
}

export async function removeRent(id: string): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  return (await deleteRental(String(id))) ? { ok: true } : { ok: false, problem: "Only rents you added can be deleted." };
}

// ── Insurance (policies, and electronics with their warranty or insurance) ─────

export type PolicyInput = {
  id?: string;
  kind: "life" | "health" | "vehicle" | "property" | "electronics" | "other";
  title: string;
  insurer: string;
  policyNo: string;
  premium: number;
  frequency: "yearly" | "half-yearly" | "monthly" | "one-time";
  nextDue: string;
  sumAssured: number;
  boughtOn?: string;
  endsOn?: string;
  scope: "business" | "personal";
  note?: string;
  /** Policy papers, or the warranty card and invoice; optional. */
  files?: Attachment[];
};

const policyKinds = ["life", "health", "vehicle", "property", "electronics", "other"] as const;
const frequencies = ["yearly", "half-yearly", "monthly", "one-time"] as const;

/** Adds an insurance policy or a bought item with its cover, or saves changes to one (with its id). */
export async function savePolicy(input: PolicyInput): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const kind = policyKinds.find((k) => k === input?.kind);
  if (!kind) return { ok: false, problem: "Choose the type." };
  const electronics = kind === "electronics";
  const title = text(input.title, 80);
  if (title.length < 2) return { ok: false, problem: electronics ? "Enter what you bought." : "Enter the policy name." };
  const frequency = electronics ? "one-time" : frequencies.find((f) => f === input.frequency);
  if (!frequency) return { ok: false, problem: "Choose how often the premium is paid." };
  const premium = money(input.premium ?? 0);
  if (premium === null) return { ok: false, problem: "Enter the premium in rupees, or 0." };
  if (frequency !== "one-time" && !premium) return { ok: false, problem: "Enter the premium." };
  const sumAssured = money(input.sumAssured ?? 0);
  if (sumAssured === null) return { ok: false, problem: electronics ? "Enter the price in rupees, or 0." : "Enter the cover in rupees, or 0." };
  if (!isDate(input.nextDue)) return { ok: false, problem: frequency === "one-time" ? "Enter when the warranty or insurance ends." : "Enter when the next premium is due." };
  if (input.boughtOn !== undefined && input.boughtOn !== "" && !isDate(input.boughtOn)) return { ok: false, problem: "Enter the day it was bought." };
  if (input.endsOn !== undefined && input.endsOn !== "" && !isDate(input.endsOn)) return { ok: false, problem: "Enter when the policy ends, or leave it empty." };
  const note = text(input.note, 200);
  const files = cleanAttachments(input.files);
  const before = typeof input.id === "string" && input.id ? (await getPolicies()).find((p) => p.id === input.id) : undefined;
  const saved = await savePolicyRecord({
    ...(typeof input.id === "string" && input.id ? { id: input.id } : {}),
    kind,
    title,
    insurer: text(input.insurer, 80),
    policyNo: text(input.policyNo, 60),
    premium,
    frequency,
    nextDue: input.nextDue,
    sumAssured,
    ...(electronics && input.boughtOn ? { boughtOn: input.boughtOn } : {}),
    ...(!electronics && input.endsOn ? { endsOn: input.endsOn } : {}),
    scope: input.scope === "business" ? "business" : "personal",
    ...(note ? { note } : {}),
    ...(files.length ? { files } : {}),
  });
  if (!saved) return { ok: false, problem: "That entry is no longer there. Reload the page." };
  await deleteFiles(droppedFiles(before?.files, saved.files));
  return { ok: true };
}

export async function removePolicy(id: string): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const files = (await getPolicies()).find((p) => p.id === id)?.files ?? [];
  if (!(await deletePolicyRecord(String(id)))) return { ok: false, problem: "That entry is no longer there." };
  await deleteFiles(files.map((f) => f.id));
  return { ok: true };
}

// ── Documents ────────────────────────────────────────────────────────────────

export type DocumentInput = { id?: string; title: string; kind: string; file?: Attachment; expires?: string; note?: string };

/** Adds a document (with its uploaded file) or saves changes to one; a replaced file is deleted. */
export async function saveDocument(input: DocumentInput): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const title = text(input?.title, 80);
  if (title.length < 2) return { ok: false, problem: "Enter what the document is." };
  const file = cleanAttachments(input.file ? [input.file] : [], 1)[0];
  if (!file) return { ok: false, problem: "Add the file: a PDF or a photo." };
  if (input.expires && !isDate(input.expires)) return { ok: false, problem: "Enter when it expires, or leave it empty." };
  const note = text(input.note, 200);
  const result = await saveDocumentRecord({
    ...(typeof input.id === "string" && input.id ? { id: input.id } : {}),
    title,
    kind: text(input.kind, 40) || "Other",
    file,
    ...(input.expires ? { expires: input.expires } : {}),
    ...(note ? { note } : {}),
  });
  if (!result) return { ok: false, problem: "That document is no longer there. Reload the page." };
  await deleteFiles(droppedFiles(result.before?.file ? [result.before.file] : [], [file]));
  revalidatePath("/personal/documents");
  return { ok: true };
}

export async function removeDocument(id: string): Promise<RecordResult> {
  const problem = await locked();
  if (problem) return { ok: false, problem };
  const doc = await deleteDocumentRecord(String(id));
  if (!doc) return { ok: false, problem: "That document is no longer there." };
  if (doc.file) await deleteFiles([doc.file.id]);
  revalidatePath("/personal/documents");
  return { ok: true };
}
