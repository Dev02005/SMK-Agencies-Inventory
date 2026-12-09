"use server";

import { revalidatePath } from "next/cache";
import { addMyQuickNote, getMyQuickNotes, removeMyQuickNote, setMyQuickNoteDone, type QuickNote } from "@/lib/data";

const MAX_LENGTH = 1000;
const MAX_NOTES = 200;
const YEAR_MS = 366 * 86_400_000;

/** The signed-in person's quick notes, newest first. */
export async function listQuickNotes(): Promise<QuickNote[]> {
  return getMyQuickNotes();
}

/** Saves a note, with a reminder time (ISO) when one is picked: later than now and within a year. */
export async function saveQuickNote(text: string, remindAt?: string): Promise<{ ok: true; note: QuickNote } | { ok: false; problem: string }> {
  const clean = typeof text === "string" ? text.trim() : "";
  if (!clean) return { ok: false, problem: "Write something first." };
  if (clean.length > MAX_LENGTH) return { ok: false, problem: `Keep a note under ${MAX_LENGTH} letters.` };
  let when: string | undefined;
  if (remindAt) {
    const ms = Date.parse(remindAt);
    if (!Number.isFinite(ms)) return { ok: false, problem: "Pick the date and time for the reminder." };
    if (ms < Date.now() - 60_000) return { ok: false, problem: "Pick a reminder time later than now." };
    if (ms > Date.now() + YEAR_MS) return { ok: false, problem: "Pick a reminder time within a year." };
    when = new Date(ms).toISOString();
  }
  if ((await getMyQuickNotes()).length >= MAX_NOTES) return { ok: false, problem: "You have a lot of notes; delete some old ones first." };
  const note = await addMyQuickNote(clean, when);
  revalidatePath("/");
  return { ok: true, note };
}

export async function deleteQuickNote(id: string): Promise<boolean> {
  const ok = typeof id === "string" && (await removeMyQuickNote(id));
  if (ok) revalidatePath("/");
  return ok;
}

/** Ticks a note off, or back on. */
export async function markQuickNoteDone(id: string, done: boolean): Promise<boolean> {
  const ok = typeof id === "string" && (await setMyQuickNoteDone(id, Boolean(done)));
  if (ok) revalidatePath("/");
  return ok;
}
