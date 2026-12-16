import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { CUSTOMER_COOKIE, readCustomerSession } from "./customer-session";
import { readSession, SESSION_COOKIE } from "./session";
import { readSysAdminSession, SYSADMIN_COOKIE, SYSADMIN_USER_ID } from "./sysadmin-session";

/** The current session (staff/owner or hidden Sys Admin), or a trip to the sign-in page. */
export async function requireSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  // The check compares the session's end with the clock, so it waits for the actual request (never a prefetch).
  await connection();
  const session = readSession(token);
  if (session) return { ...session, isSysAdmin: false as const };
  const sysadmin = readSysAdminSession(store.get(SYSADMIN_COOKIE)?.value);
  if (sysadmin) {
    return {
      userId: SYSADMIN_USER_ID,
      role: "owner" as const,
      since: sysadmin.since,
      until: sysadmin.until,
      isSysAdmin: true as const,
      username: sysadmin.username,
    };
  }
  redirect("/login");
}

/** The active Sys Admin session, or null when not signed in via `/sysadmin/login`. */
async function readActiveSysAdmin() {
  const token = (await cookies()).get(SYSADMIN_COOKIE)?.value;
  await connection();
  return readSysAdminSession(token);
}

/** Requires a valid Sys Admin session (`ska-sysadmin`), else redirects to `/sysadmin/login`. */
export async function requireSysAdmin() {
  const session = await readActiveSysAdmin();
  if (!session) redirect("/sysadmin/login");
  return session;
}

/** Returns the signed-in portal customer's party id if present, else null (never redirects). */
export async function getOptionalCustomerSession() {
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  await connection();
  return readCustomerSession(token);
}

/** The signed-in portal customer's party id, or a trip to the customer sign-in page. proxy.ts checks this first. */
export async function requireCustomer() {
  const session = await getOptionalCustomerSession();
  if (!session) redirect("/portal/login");
  return session;
}
