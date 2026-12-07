import { createHmac, timingSafeEqual } from "node:crypto";
import { keyFor } from "./keys";

/**
 * Customer portal session: a signed, httpOnly cookie of its own, apart from the staff session, so a customer's
 * sign-in can never open a staff page and the other way round. It names the party (customer, sub-dealer, contractor
 * or builder) and lasts 30 days, so customers are not asked to sign in every day.
 */
export const CUSTOMER_COOKIE = "ska-customer";
const DAYS = 30;

const secret = () => keyFor("customer") ?? "ska-sample-mode-customer-key";
const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("hex");
const encode = (text: string) => Buffer.from(text, "utf8").toString("base64url");
const decode = (text: string) => Buffer.from(text, "base64url").toString("utf8");

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function newCustomerSession(partyId: string, now = Date.now()) {
  const until = now + DAYS * 24 * 60 * 60 * 1000;
  const payload = `${encode(partyId)}.${now}.${until}`;
  return { value: `${payload}.${sign(payload)}`, expires: new Date(until) };
}

/** The signed-in party, or null if there is no session, it was tampered with, or it has run out. */
export function readCustomerSession(token: string | undefined, now = Date.now()) {
  const [party, since, until, mac, extra] = token?.split(".") ?? [];
  if (!party || !since || !until || !mac || extra !== undefined || !same(mac, sign(`${party}.${since}.${until}`))) return null;
  return Number(until) > now ? { partyId: decode(party), since: Number(since), until: Number(until) } : null;
}
