"use server";

import { revalidatePath } from "next/cache";
import { addDailyTask, editChecklist, getCurrentUser, removeDailyTask, setChecklistDone, setMyDailyTaskDone, type Cadence } from "@/lib/data";

/**
 * The owner's checklist (daily, monthly, quarterly). Owner only, checked in the data layer. Not behind the Personal PIN,
 * so it can be ticked from the dashboard's side button too.
 */
type Result = { ok: true } | { ok: false; problem: string };

const done = (r: Result) => {
  if (r.ok) {
    revalidatePath("/personal/activities");
    revalidatePath("/");
  }
  return r;
};

const clean = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 80) : "");
const isCadence = (v: unknown): v is Cadence => v === "daily" || v === "monthly" || v === "quarterly";

export async function setActivityDoneAction(itemId: string, isDone: boolean): Promise<Result> {
  return done(await setChecklistDone(String(itemId), Boolean(isDone)));
}

export async function addActivityAction(cadence: Cadence, text: string): Promise<Result> {
  if (!isCadence(cadence)) return { ok: false, problem: "Pick daily, monthly or quarterly." };
  const t = clean(text);
  if (!t) return { ok: false, problem: "Write the activity." };
  return done(await editChecklist({ add: { cadence, text: t } }));
}

export async function renameActivityAction(id: string, text: string): Promise<Result> {
  const t = clean(text);
  if (!t) return { ok: false, problem: "Write the activity." };
  return done(await editChecklist({ rename: { id: String(id), text: t } }));
}

export async function removeActivityAction(id: string): Promise<Result> {
  return done(await editChecklist({ remove: String(id) }));
}

export async function moveActivityAction(id: string, by: -1 | 1): Promise<Result> {
  return done(await editChecklist({ move: { id: String(id), by: by === -1 ? -1 : 1 } }));
}

/*
 * Tasks: the owner's own one-off jobs for a day (once "Daily activity"), the Tasks tab beside Daily, Monthly and
 * Quarterly. Like the checklist they are not behind the Personal PIN, so they tick off from the dashboard too; adding
 * and removing are owner only, and ticking reaches only the signed-in person's own tasks (both in the data layer).
 */
export async function addTaskAction(text: string): Promise<Result> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: "Only the owner keeps a task list." };
  const t = typeof text === "string" ? text.trim().replace(/\s+/g, " ").slice(0, 200) : "";
  if (!t) return { ok: false, problem: "Write the task first." };
  return done(await addDailyTask(me.id, t));
}

export async function setTaskDoneAction(id: string, isDone: boolean): Promise<Result> {
  const ok = await setMyDailyTaskDone(String(id), Boolean(isDone));
  return done(ok ? { ok: true } : { ok: false, problem: "That task is no longer there." });
}

export async function removeTaskAction(id: string): Promise<Result> {
  const ok = await removeDailyTask(String(id));
  return done(ok ? { ok: true } : { ok: false, problem: "That task is no longer there." });
}
