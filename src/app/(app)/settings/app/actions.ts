"use server";

import { revalidatePath, updateTag } from "next/cache";
import {
  ALL_STAFF_ACCESS_ROLES,
  type AppNameSaved,
  type CustomerAccessConfig,
  type CustomerPublicCopy,
  type EmployeeAccessConfig,
  type EmployeePublicCopy,
  type PublicCardCopy,
  type StaffAccessRole,
} from "@/lib/app-name-defaults";
import { resetCustomerPin } from "@/lib/customer-pins";
import { getCurrentUser } from "@/lib/data";
import { APP_NAME_TAG, writeAppNameFile } from "@/lib/data/app-name";
import { saving } from "@/lib/data/store";

export type AppNameResult = { ok: true } | { ok: false; problem: string };

const cleanText = (value: unknown, max = 200) =>
  typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";

const cleanIds = (value: unknown) =>
  Array.isArray(value) ? [...new Set(value.filter((x): x is string => typeof x === "string" && x.trim().length > 0))] : [];

function cleanCards(raw: unknown): [PublicCardCopy, PublicCardCopy, PublicCardCopy] {
  const list = Array.isArray(raw) ? raw : [];
  const card = (i: number): PublicCardCopy => {
    const item = (list[i] ?? {}) as { title?: unknown; text?: unknown };
    return { title: cleanText(item.title, 60), text: cleanText(item.text, 160) };
  };
  return [card(0), card(1), card(2)];
}

function cleanEmployeeAccess(raw: unknown): EmployeeAccessConfig {
  const r = (raw ?? {}) as Partial<EmployeeAccessConfig>;
  const roles = Array.isArray(r.allowedRoles)
    ? r.allowedRoles.filter((x): x is StaffAccessRole => ALL_STAFF_ACCESS_ROLES.includes(x as StaffAccessRole))
    : [...ALL_STAFF_ACCESS_ROLES];
  return {
    allowDirectory: Boolean(r.allowDirectory ?? true),
    allowedRoles: [...new Set(roles)],
    blockedStaffIds: cleanIds(r.blockedStaffIds),
  };
}

function cleanCustomerAccess(raw: unknown): CustomerAccessConfig {
  const r = (raw ?? {}) as Partial<CustomerAccessConfig>;
  return {
    enabled: Boolean(r.enabled ?? true),
    blockedKinds: cleanIds(r.blockedKinds),
    blockedPartyIds: cleanIds(r.blockedPartyIds),
    requirePinChange: Boolean(r.requirePinChange ?? true),
  };
}

function cleanEmployee(raw: EmployeePublicCopy): EmployeePublicCopy {
  return {
    headline: cleanText(raw?.headline, 120),
    subtitle: cleanText(raw?.subtitle, 220),
    cards: cleanCards(raw?.cards),
    access: cleanEmployeeAccess(raw?.access),
  };
}

function cleanCustomer(raw: CustomerPublicCopy): CustomerPublicCopy {
  return {
    headline: cleanText(raw?.headline, 120),
    subtitle: cleanText(raw?.subtitle, 220),
    cards: cleanCards(raw?.cards),
    access: cleanCustomerAccess(raw?.access),
  };
}

/** Saves common branding, left-panel showcase copy, and right-side sign-in access rules. */
export async function saveAppName(input: AppNameSaved): Promise<AppNameResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false, problem: "Only the owner and the office can change these settings." };
  }
  const name = cleanText(input?.name, 100);
  const shortName = cleanText(input?.shortName, 40);
  if (name.length > 60) return { ok: false, problem: "Keep the app name to 60 letters or fewer." };
  if (shortName.length > 12) return { ok: false, problem: "Keep the short name to 12 letters or fewer, so it fits under the app icon." };

  const saved: AppNameSaved = {
    name,
    shortName,
    tagline: cleanText(input?.tagline, 100),
    proprietor: cleanText(input?.proprietor, 80),
    employee: cleanEmployee(input?.employee),
    customer: cleanCustomer(input?.customer),
  };

  await saving(() => writeAppNameFile(saved));
  updateTag(APP_NAME_TAG);
  revalidatePath("/login");
  revalidatePath("/portal/login");
  revalidatePath("/portal");
  revalidatePath("/settings/app");
  return { ok: true };
}

/** Resets a customer's portal PIN back to their 10-digit mobile number. */
export async function resetCustomerPinAction(partyId: string): Promise<AppNameResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false, problem: "Only the owner and the office can reset a customer PIN." };
  }
  if (!partyId || typeof partyId !== "string") {
    return { ok: false, problem: "Choose a customer first." };
  }
  const changed = await resetCustomerPin(partyId);
  if (!changed) {
    return { ok: false, problem: "That customer is already using their mobile number as their PIN." };
  }
  revalidatePath("/settings/app");
  revalidatePath("/portal");
  return { ok: true };
}
