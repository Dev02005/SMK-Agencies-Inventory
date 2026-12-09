"use server";

import { revalidatePath } from "next/cache";
import { createDatabaseBackup, type BackupSummary } from "@/lib/data";

/** Saves a full-database snapshot inside the database (`backups.json`). Owner only. */
export async function createBackupAction(
  note?: string,
): Promise<{ ok: true; backup: BackupSummary } | { ok: false; problem: string }> {
  const result = await createDatabaseBackup(note);
  if (!result.ok) return result;
  revalidatePath("/settings/backups");
  return result;
}
