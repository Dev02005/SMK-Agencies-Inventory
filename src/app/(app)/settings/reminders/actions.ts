"use server";

import { revalidatePath } from "next/cache";
import { resetReminderSetup, saveReminderSetup, type ReminderRules, type ReminderTemplate } from "@/lib/data";

export async function saveReminderSetupAction(rules: ReminderRules, templates: ReminderTemplate[]) {
  const res = await saveReminderSetup(rules, templates);
  if (res.ok) revalidatePath("/settings/reminders");
  return res;
}

export async function resetReminderSetupAction() {
  const res = await resetReminderSetup();
  if (res.ok) revalidatePath("/settings/reminders");
  return res;
}
