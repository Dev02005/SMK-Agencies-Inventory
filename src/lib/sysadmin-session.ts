import { createHmac, timingSafeEqual } from "node:crypto";
import { keyFor } from "./keys";
import { nextMidnightIST } from "./midnight";

/**
 * Separate System Admin session cookie (`ska-sysadmin`), isolated from normal staff (`ska-session`) and customer
 * (`ska-customer`) cookies. Expires at midnight IST just like staff sessions.
 */
export const SYSADMIN_COOKIE = "ska-sysadmin";

/** Synthetic hidden id returned to server layouts when signed in as Sys Admin; never stored in staff.json. */
export const SYSADMIN_USER_ID = "u-sysadmin";

const secret = () => keyFor("sysadmin") ?? "ska-sample-mode-sysadmin-key";
const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("hex");
const encode = (text: string) => Buffer.from(text, "utf8").toString("base64url");
const decode = (text: string) => Buffer.from(text, "base64url").toString("utf8");

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function newSysAdminSession(username: string, now = Date.now()) {
  const until = nextMidnightIST(now);
  const payload = `${encode(username)}.${now}.${until}`;
  return { value: `${payload}.${sign(payload)}`, expires: new Date(until) };
}

/** Returns the signed-in Sys Admin username and window, or null when missing/expired/invalid. */
export function readSysAdminSession(token: string | undefined, now = Date.now()) {
  const [user, since, until, mac, extra] = token?.split(".") ?? [];
  if (!user || !since || !until || !mac || extra !== undefined || !same(mac, sign(`${user}.${since}.${until}`))) return null;
  return Number(until) > now ? { username: decode(user), since: Number(since), until: Number(until) } : null;
}
