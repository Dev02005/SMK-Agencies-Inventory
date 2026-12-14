"use server";

import { revalidatePath } from "next/cache";
import { markMyAttendance, verifyAttendance } from "@/lib/data";

export async function markAttendanceAction(): Promise<{ ok: true } | { ok: false; problem: string }> {
  const result = await markMyAttendance();
  if (result.ok) revalidatePath("/attendance");
  return result;
}

export async function verifyAttendanceAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const result = await verifyAttendance(id);
  if (result.ok) revalidatePath("/attendance");
  return result;
}
