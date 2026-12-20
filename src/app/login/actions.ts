"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { markAttendanceOnSignIn } from "@/lib/data";
import type { Role } from "@/lib/data/types";
import { findLogin, findPerson, loginAccount } from "@/lib/login";
import { PERSONAL_COOKIE } from "@/lib/personal-lock";
import { newSession, SESSION_COOKIE } from "@/lib/session";
import { clearFailures, LOCK_MINUTES, lockedMessage, minutesLocked, noteFailure } from "@/lib/sign-in-limit";

/** Only paths inside this app, so a crafted link can't send someone to another site after signing in. */
const safeNext = (next: string | undefined) => (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/");

async function startSession(userId: string, role: Role) {
  const session = newSession(userId, role);
  (await cookies()).set(SESSION_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expires,
  });
}

// Name look-ups per address in the last 6 minutes, so the staff list can't be read off number by number.
const lookups = new Map<string, number[]>();
const LOOKUP_LIMIT = 20;
const LOOKUP_WINDOW = LOCK_MINUTES * 60_000;

export type LookUpResult = { ok: true; name: string; initials: string; designation: string } | { ok: false; reason: "unknown" | "too-many" };

/** Sign-in step 1: the name saved for this mobile number (or email), shown before asking for the password. */
export async function lookUpLogin(loginId: string): Promise<LookUpResult> {
  const from = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (lookups.get(from) ?? []).filter((at) => now - at < LOOKUP_WINDOW);
  if (from !== "local" && process.env.NODE_ENV === "production" && recent.length >= LOOKUP_LIMIT) return { ok: false, reason: "too-many" };
  lookups.set(from, [...recent, now]);

  const person = typeof loginId === "string" && loginId.length <= 100 ? await findPerson(loginId) : null;
  if (!person) {
    // The same short wait as a wrong password, so guessing numbers is slow.
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { ok: false, reason: "unknown" };
  }
  return { ok: true, ...person };
}

export type SignInResult = { ok: false; problem?: string } | { ok: true; user: { id: string; role: Role; accessPaths?: string[] }; next: string };

/**
 * Mobile number or email, and password. The browser then opens `next` with the person's own screens. After 5 wrong
 * codes for the same account, sign-in for it stops for 6 minutes (lib/sign-in-limit.ts).
 */
export async function signIn(loginId: string, password: string, next?: string): Promise<SignInResult> {
  // Counted per account (the person the login resolves to), not per address: the staff at the shop share one
  // internet address, so one person's wrong tries must never stop everyone else signing in.
  // The same text both counts the try and is checked: anything odd (not text, or too long) is refused outright.
  if (typeof loginId !== "string" || typeof password !== "string" || loginId.length > 100) return { ok: false };
  const account = `staff:${await loginAccount(loginId)}`;
  const wait = minutesLocked(account);
  if (wait) return { ok: false, problem: lockedMessage(wait) };
  // The try is counted before the code is checked (and taken back if it is right), so tries sent all at once can't
  // slip past the limit.
  const left = noteFailure(account);

  const user = typeof loginId === "string" && typeof password === "string" ? await findLogin(loginId, password) : null;
  if (!user) {
    // A short wait on every wrong attempt makes guessing slow.
    await new Promise((resolve) => setTimeout(resolve, 600));
    if (left === 0) return { ok: false, problem: lockedMessage(LOCK_MINUTES) };
    return { ok: false, problem: left <= 2 ? `That code is wrong. ${left} ${left === 1 ? "try" : "tries"} left before sign-in stops for ${LOCK_MINUTES} minutes.` : undefined };
  }
  clearFailures(account);
  await startSession(user.id, user.role as Role);
  // Staff signing in marks today's attendance (waiting for an admin to authorise it); it never stops the sign-in.
  if (user.role !== "owner") await markAttendanceOnSignIn(user.id);
  return { ok: true, user: { id: user.id, role: user.role as Role, ...(user.accessPaths ? { accessPaths: user.accessPaths } : {}) }, next: safeNext(next) };
}

/** Signs out (also re-locks Personal). "midnight" tells the sign-in page why. */
export async function signOut(reason?: "midnight") {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete({ name: PERSONAL_COOKIE, path: "/personal" });
  redirect(reason === "midnight" ? "/login?reason=midnight" : "/login");
}
