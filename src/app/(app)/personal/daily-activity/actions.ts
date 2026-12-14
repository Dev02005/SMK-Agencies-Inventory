"use server";

import { revalidatePath } from "next/cache";
import { addDailyTask, getCurrentUser, removeDailyTask, setMyDailyTaskDone } from "@/lib/data";

/** The owner adds one of their own tasks for today. */
export async function addMyDailyTaskAction(text: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  const result = await addDailyTask(me.id, text);
  if (result.ok) revalidatePath("/personal/daily-activity");
  return result;
}

export async function setMyDailyTaskDoneAction(id: string, done: boolean): Promise<{ ok: true } | { ok: false; problem: string }> {
  const ok = await setMyDailyTaskDone(id, done);
  if (ok) revalidatePath("/personal/daily-activity");
  return ok ? { ok: true } : { ok: false, problem: "That task is no longer there." };
}

export async function removeMyDailyTaskAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const ok = await removeDailyTask(id);
  if (ok) revalidatePath("/personal/daily-activity");
  return ok ? { ok: true } : { ok: false, problem: "That task is no longer there." };
}
