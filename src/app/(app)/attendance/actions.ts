"use server";

import { revalidatePath } from "next/cache";
import { clearAttendance, markMyAttendance, setAttendance, verifyAttendance, verifyAttendanceDay, type AttendanceStatus } from "@/lib/data";

type Result = { ok: true } | { ok: false; problem: string };
const done = <T extends { ok: boolean }>(r: T) => {
  if (r.ok) revalidatePath("/attendance");
  return r;
};

export async function markAttendanceAction(): Promise<Result> {
  return done(await markMyAttendance());
}

/** Admin: authorises one person's day. */
export async function verifyAttendanceAction(id: string): Promise<Result> {
  return done(await verifyAttendance(String(id)));
}

/** Admin: authorises everyone still waiting on one day. */
export async function verifyAttendanceDayAction(date: string): Promise<{ ok: true; count: number } | { ok: false; problem: string }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { ok: false, problem: "Pick a day." };
  return done(await verifyAttendanceDay(String(date)));
}

const statuses: AttendanceStatus[] = ["present", "half", "leave", "absent"];

/** Admin: sets one person's day to present, half day, leave or absent (authorised at once). */
export async function setAttendanceAction(profileId: string, date: string, status: AttendanceStatus, note?: string): Promise<Result> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return { ok: false, problem: "Pick a day." };
  if (!statuses.includes(status)) return { ok: false, problem: "Pick present, half day, leave or absent." };
  const clean = typeof note === "string" ? note.trim().replace(/\s+/g, " ").slice(0, 120) : undefined;
  return done(await setAttendance({ profileId: String(profileId), date: String(date), status, note: clean }));
}

/** Admin: clears one person's day. */
export async function clearAttendanceAction(id: string): Promise<Result> {
  return done(await clearAttendance(String(id)));
}
