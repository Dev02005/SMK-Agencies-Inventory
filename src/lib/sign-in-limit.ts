import "server-only";

/**
 * Wrong sign-in tries, kept in this server's memory: after LIMIT wrong tries in a row for the same account the
 * sign-in stops for LOCK_MINUTES, even with the right code, so a code can't be guessed by
 * trying many. A right code clears the count. Used by the staff, customer and Sys Admin sign-ins.
 */
export const LIMIT = 5;
export const LOCK_MINUTES = 6;
const LOCK_MS = LOCK_MINUTES * 60_000;
const failures = new Map<string, number[]>();

const recent = (key: string, now: number) => (failures.get(key) ?? []).filter((at) => now - at < LOCK_MS);

/** Whole minutes left before `key` may try again; 0 when it isn't stopped. */
export function minutesLocked(key: string): number {
  const now = Date.now();
  const list = recent(key, now);
  if (list.length < LIMIT) return 0;
  const until = list[list.length - LIMIT] + LOCK_MS;
  return Math.max(1, Math.ceil((until - now) / 60_000));
}

/** Counts a wrong try; returns how many tries are left before the stop (0 means it has just stopped). */
export function noteFailure(key: string): number {
  const now = Date.now();
  const list = [...recent(key, now), now];
  failures.set(key, list);
  // Keep the map small: forget keys with nothing recent.
  if (failures.size > 5000) for (const [k] of failures) if (recent(k, now).length === 0) failures.delete(k);
  return Math.max(0, LIMIT - list.length);
}

export function clearFailures(key: string) {
  failures.delete(key);
}

/** The message shown while stopped. */
export const lockedMessage = (minutes: number) =>
  `Too many wrong tries. Sign-in is stopped for ${minutes} ${minutes === 1 ? "minute" : "minutes"}; try again after that.`;
