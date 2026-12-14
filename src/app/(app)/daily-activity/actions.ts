"use server";

import { revalidatePath } from "next/cache";
import { addDailyTask, removeDailyTask, setMyDailyTaskDone } from "@/lib/data";

export async function addDailyTaskAction(profileId: string, text: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const result = await addDailyTask(profileId, text);
  if (result.ok) revalidatePath("/daily-activity");
  return result;
}

export async function setDailyTaskDoneAction(id: string, done: boolean): Promise<{ ok: true } | { ok: false; problem: string }> {
  const ok = await setMyDailyTaskDone(id, done);
  if (ok) revalidatePath("/daily-activity");
  return ok ? { ok: true } : { ok: false, problem: "That task is no longer there." };
}

export async function removeDailyTaskAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const ok = await removeDailyTask(id);
  if (ok) revalidatePath("/daily-activity");
  return ok ? { ok: true } : { ok: false, problem: "Only the owner can remove a task." };
}
