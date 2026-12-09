import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  ALL_STAFF_ACCESS_ROLES,
  DEFAULT_APP_NAME,
  DEFAULT_CUSTOMER_ACCESS,
  DEFAULT_CUSTOMER_PUBLIC,
  DEFAULT_EMPLOYEE_ACCESS,
  DEFAULT_EMPLOYEE_PUBLIC,
  DEFAULT_SHORT_NAME,
  DEFAULT_TAGLINE,
  type AppNameSaved,
  type CustomerAccessConfig,
  type CustomerPublicCopy,
  type EmployeeAccessConfig,
  type EmployeePublicCopy,
  type PublicCardCopy,
  type StaffAccessRole,
} from "@/lib/app-name-defaults";
import { readRecord, syncRecords, writeRecord } from "./store";

export {
  ALL_STAFF_ACCESS_ROLES,
  DEFAULT_APP_NAME,
  DEFAULT_CUSTOMER_ACCESS,
  DEFAULT_CUSTOMER_PUBLIC,
  DEFAULT_EMPLOYEE_ACCESS,
  DEFAULT_EMPLOYEE_PUBLIC,
  DEFAULT_SHORT_NAME,
  DEFAULT_TAGLINE,
  type AppNameSaved,
  type CustomerAccessConfig,
  type CustomerPublicCopy,
  type EmployeeAccessConfig,
  type EmployeePublicCopy,
  type PublicCardCopy,
  type StaffAccessRole,
};

/**
 * The app's own branding, public showcase copy, and dynamic sign-in access rules (Settings › App & sign-in pages).
 * Copyright (© 2026 D2W) and firm billing details remain separate.
 */
const FILE = "app-name.json";
export const APP_NAME_TAG = "app-name";

export type AppName = {
  name: string;
  shortName: string;
  tagline: string;
  proprietor: string;
  employee: EmployeePublicCopy;
  customer: CustomerPublicCopy;
  saved: AppNameSaved;
};

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const stringArray = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : []);

function readCards(raw: unknown): [PublicCardCopy, PublicCardCopy, PublicCardCopy] {
  const list = Array.isArray(raw) ? raw : [];
  const card = (i: number): PublicCardCopy => {
    const item = list[i] as { title?: unknown; text?: unknown } | undefined;
    return { title: text(item?.title), text: text(item?.text) };
  };
  return [card(0), card(1), card(2)];
}

function resolveCards(saved: [PublicCardCopy, PublicCardCopy, PublicCardCopy], defaults: [PublicCardCopy, PublicCardCopy, PublicCardCopy]): [PublicCardCopy, PublicCardCopy, PublicCardCopy] {
  return [
    { title: saved[0].title || defaults[0].title, text: saved[0].text || defaults[0].text },
    { title: saved[1].title || defaults[1].title, text: saved[1].text || defaults[1].text },
    { title: saved[2].title || defaults[2].title, text: saved[2].text || defaults[2].text },
  ];
}

function readEmployeeAccess(raw: unknown): EmployeeAccessConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  const roles = Array.isArray(r.allowedRoles)
    ? r.allowedRoles.filter((x): x is StaffAccessRole => x === "office" || x === "field" || x === "godown")
    : [...ALL_STAFF_ACCESS_ROLES];
  return {
    allowDirectory: typeof r.allowDirectory === "boolean" ? r.allowDirectory : DEFAULT_EMPLOYEE_ACCESS.allowDirectory,
    allowedRoles: roles,
    blockedStaffIds: stringArray(r.blockedStaffIds),
  };
}

function readCustomerAccess(raw: unknown, legacyRequirePinChange?: unknown): CustomerAccessConfig {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : DEFAULT_CUSTOMER_ACCESS.enabled,
    blockedKinds: stringArray(r.blockedKinds),
    blockedPartyIds: stringArray(r.blockedPartyIds),
    requirePinChange:
      typeof r.requirePinChange === "boolean"
        ? r.requirePinChange
        : typeof legacyRequirePinChange === "boolean"
          ? legacyRequirePinChange
          : DEFAULT_CUSTOMER_ACCESS.requirePinChange,
  };
}

function readEmployee(raw: unknown): EmployeePublicCopy {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    headline: text(r.headline),
    subtitle: text(r.subtitle),
    cards: readCards(r.cards),
    access: readEmployeeAccess(r.access),
  };
}

function readCustomer(raw: unknown): CustomerPublicCopy {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    headline: text(r.headline),
    subtitle: text(r.subtitle),
    cards: readCards(r.cards),
    access: readCustomerAccess(r.access, r.requirePinChange),
  };
}

/** The saved settings, as stored; empty strings mean the built-in default applies. Call inside saving() before writing. */
export function readAppNameFile(): AppNameSaved {
  const data = (readRecord(FILE) ?? {}) as Record<string, unknown>;
  return {
    name: text(data.name),
    shortName: text(data.shortName),
    tagline: text(data.tagline),
    proprietor: text(data.proprietor),
    employee: readEmployee(data.employee),
    customer: readCustomer(data.customer),
  };
}

/** Call it only inside saving() (store.ts). */
export function writeAppNameFile(saved: AppNameSaved) {
  writeRecord(FILE, {
    about: "The app's own name, showcase copy and sign-in access rules, saved from Settings > App name. Bills and statements keep the firm's name.",
    ...saved,
  });
}

/** Cached (sign-in pages, icon and share image are built ahead); a save refreshes it at once. */
export async function loadAppName(): Promise<AppName> {
  "use cache";
  cacheLife("hours");
  cacheTag(APP_NAME_TAG);
  await syncRecords();
  const saved = readAppNameFile();
  const dEmp = DEFAULT_EMPLOYEE_PUBLIC;
  const dCust = DEFAULT_CUSTOMER_PUBLIC;
  const sEmp = saved.employee;
  const sCust = saved.customer;

  return {
    name: saved.name || DEFAULT_APP_NAME,
    shortName: saved.shortName || DEFAULT_SHORT_NAME,
    tagline: saved.tagline || DEFAULT_TAGLINE,
    proprietor: saved.proprietor,
    employee: {
      headline: sEmp.headline || dEmp.headline,
      subtitle: sEmp.subtitle || dEmp.subtitle,
      cards: resolveCards(sEmp.cards, dEmp.cards),
      access: sEmp.access,
    },
    customer: {
      headline: sCust.headline || dCust.headline,
      subtitle: sCust.subtitle || dCust.subtitle,
      cards: resolveCards(sCust.cards, dCust.cards),
      access: sCust.access,
    },
    saved,
  };
}
