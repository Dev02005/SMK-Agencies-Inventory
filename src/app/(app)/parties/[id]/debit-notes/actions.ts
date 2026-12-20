"use server";

import { revalidatePath } from "next/cache";
import { addDebitNote, deleteDebitNote, editDebitNote, getDebitNote, type DebitNoteInput } from "@/lib/data";

type Result = { ok: true; id: string } | { ok: false; problem: string };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

function refresh(partyId: string) {
  revalidatePath("/");
  revalidatePath("/parties");
  revalidatePath("/parties/credit-notes");
  revalidatePath(`/parties/${partyId}`);
  revalidatePath("/reports");
}

function clean(input: Omit<DebitNoteInput, "partyId">): Omit<DebitNoteInput, "partyId"> | string {
  const amount = Math.round(Number(input?.amount) * 100) / 100;
  const head = text(input?.head, 60);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input?.date ?? "")) return "Choose the date.";
  if (!head) return "Say what it is for.";
  if (!Number.isFinite(amount) || amount <= 0) return "Enter the amount.";
  return { date: input.date, head, amount, note: text(input?.note, 300) || undefined };
}

/** Parties › Debit note or credit note: adds it to the party's account (the data layer checks it's the owner). */
export async function createDebitNoteAction(partyId: string, input: Omit<DebitNoteInput, "partyId">): Promise<Result> {
  const value = clean(input);
  if (typeof value === "string") return { ok: false, problem: value };
  try {
    const n = await addDebitNote({ ...value, partyId: text(partyId, 80) });
    refresh(n.partyId);
    return { ok: true, id: n.id };
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't save the note." };
  }
}

export async function updateDebitNoteAction(id: string, input: Omit<DebitNoteInput, "partyId">): Promise<Result> {
  const value = clean(input);
  if (typeof value === "string") return { ok: false, problem: value };
  try {
    const n = await editDebitNote(text(id, 80), value);
    if (!n) return { ok: false, problem: "That note wasn't found." };
    refresh(n.partyId);
    return { ok: true, id: n.id };
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't save the note." };
  }
}

export async function deleteDebitNoteAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  try {
    const n = await getDebitNote(text(id, 80));
    if (!n || !(await deleteDebitNote(n.id))) return { ok: false, problem: "That note wasn't found." };
    refresh(n.partyId);
    return { ok: true };
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't delete the note." };
  }
}
