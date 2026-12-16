"use server";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ALL_STAFF_ACCESS_ROLES,
  type AppNameSaved,
  type CustomerAccessConfig,
  type EmployeeAccessConfig,
  type StaffAccessRole,
} from "@/lib/app-name-defaults";
import { requireSysAdmin } from "@/lib/auth";
import { resetCustomerPin } from "@/lib/customer-pins";
import { APP_NAME_TAG, readAppNameFile, writeAppNameFile } from "@/lib/data/app-name";
import { saving } from "@/lib/data/store";
import { resetEmployeeCode } from "@/lib/passwords";
import { PERSONAL_COOKIE } from "@/lib/personal-lock";
import { SESSION_COOKIE } from "@/lib/session";
import { updateSysAdminCredentials, verifySysAdminLogin } from "@/lib/sysadmin-auth";
import { newSysAdminSession, SYSADMIN_COOKIE } from "@/lib/sysadmin-session";

// Rate-limit failed Sys Admin login attempts per username key.
const attempts = new Map<string, number[]>();
const ATTEMPT_LIMIT = 8;
const ATTEMPT_WINDOW = 15 * 60_000;
const slow = () => new Promise((resolve) => setTimeout(resolve, 600));

export type SysAdminActionResult = { ok: true } | { ok: false; problem: string };

/** Signs into the hidden System Admin session (`/sysadmin/login`). */
export async function sysAdminSignIn(usernameInput: string, pinInput: string): Promise<SysAdminActionResult> {
  const username = typeof usernameInput === "string" ? usernameInput.trim() : "";
  const pin = typeof pinInput === "string" ? pinInput.replace(/\D/g, "").slice(0, 6) : "";
  if (!username) return { ok: false, problem: "Enter your Sys Admin ID." };
  if (pin.length !== 6) return { ok: false, problem: "Enter your 6-digit PIN." };

  const key = username.toLowerCase();
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((at) => now - at < ATTEMPT_WINDOW);
  if (recent.length >= ATTEMPT_LIMIT) {
    return { ok: false, problem: "Too many wrong attempts. Please wait 15 minutes." };
  }

  const verified = await verifySysAdminLogin(username, pin);
  if (!verified) {
    attempts.set(key, [...recent, now]);
    await slow();
    return { ok: false, problem: "Invalid Sys Admin ID or 6-digit PIN." };
  }
  attempts.delete(key);

  const session = newSysAdminSession(verified.username);
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.set(SYSADMIN_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expires,
  });
  return { ok: true };
}

/** Signs out of the System Admin session only, back to `/sysadmin/login`. */
export async function sysAdminSignOut(reason?: "midnight") {
  const store = await cookies();
  store.delete(SYSADMIN_COOKIE);
  store.delete({ name: PERSONAL_COOKIE, path: "/personal" });
  redirect(reason === "midnight" ? "/sysadmin/login?reason=midnight" : "/sysadmin/login");
}

const cleanIds = (value: unknown) =>
  Array.isArray(value) ? [...new Set(value.filter((x): x is string => typeof x === "string" && x.trim().length > 0))] : [];

/** Updates employee `/login` and customer `/portal/login` sign-in access rules from `/sysadmin`. */
export async function saveSysAdminAccessAction(input: {
  employeeAccess: EmployeeAccessConfig;
  customerAccess: CustomerAccessConfig;
}): Promise<SysAdminActionResult> {
  await requireSysAdmin();
  const empRaw = (input?.employeeAccess ?? {}) as Partial<EmployeeAccessConfig>;
  const roles = Array.isArray(empRaw.allowedRoles)
    ? empRaw.allowedRoles.filter((x): x is StaffAccessRole => ALL_STAFF_ACCESS_ROLES.includes(x as StaffAccessRole))
    : [...ALL_STAFF_ACCESS_ROLES];

  const custRaw = (input?.customerAccess ?? {}) as Partial<CustomerAccessConfig>;

  await saving(() => {
    const current = readAppNameFile();
    const next: AppNameSaved = {
      ...current,
      employee: {
        ...current.employee,
        access: {
          allowDirectory: Boolean(empRaw.allowDirectory ?? true),
          allowedRoles: [...new Set(roles)],
          blockedStaffIds: cleanIds(empRaw.blockedStaffIds),
        },
      },
      customer: {
        ...current.customer,
        access: {
          enabled: Boolean(custRaw.enabled ?? true),
          blockedKinds: cleanIds(custRaw.blockedKinds),
          blockedPartyIds: cleanIds(custRaw.blockedPartyIds),
          requirePinChange: Boolean(custRaw.requirePinChange ?? false),
        },
      },
    };
    writeAppNameFile(next);
  });

  updateTag(APP_NAME_TAG);
  revalidatePath("/login");
  revalidatePath("/portal/login");
  revalidatePath("/portal");
  revalidatePath("/sysadmin");
  return { ok: true };
}

/** Resets a staff member's 6-digit code back to `000000`. */
export async function resetStaffCodeBySysAdminAction(userId: string): Promise<SysAdminActionResult> {
  await requireSysAdmin();
  if (!userId || typeof userId !== "string") return { ok: false, problem: "Choose a staff member first." };
  const changed = await resetEmployeeCode(userId);
  if (!changed) return { ok: false, problem: "This staff member is already using the default 000000 code." };
  revalidatePath("/sysadmin");
  return { ok: true };
}

/** Resets a customer's portal PIN back to their 10-digit mobile number. */
export async function resetCustomerPinBySysAdminAction(partyId: string): Promise<SysAdminActionResult> {
  await requireSysAdmin();
  if (!partyId || typeof partyId !== "string") return { ok: false, problem: "Choose a customer first." };
  const changed = await resetCustomerPin(partyId);
  if (!changed) return { ok: false, problem: "That customer is already using their phone number as their PIN." };
  revalidatePath("/sysadmin");
  revalidatePath("/portal");
  return { ok: true };
}

/** Changes Sys Admin login ID and/or 6-digit PIN from `/sysadmin`. */
export async function updateSysAdminCredentialsAction(input: {
  currentPin: string;
  username?: string;
  newPin?: string;
  confirmPin?: string;
}): Promise<{ ok: true; username: string; usingDefaultPin: boolean } | { ok: false; problem: string }> {
  await requireSysAdmin();
  const newPin = input.newPin?.trim() ?? "";
  if (newPin && newPin !== (input.confirmPin?.trim() ?? "")) {
    return { ok: false, problem: "New PIN and confirmation PIN do not match." };
  }
  const res = await updateSysAdminCredentials({
    currentPin: input.currentPin?.trim() ?? "",
    username: input.username,
    newPin: newPin || undefined,
  });
  if (!res.ok) return res;

  // Refresh session cookie if the Sys Admin ID was renamed.
  const session = newSysAdminSession(res.username);
  (await cookies()).set(SYSADMIN_COOKIE, session.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expires,
  });
  revalidatePath("/sysadmin");
  return res;
}
