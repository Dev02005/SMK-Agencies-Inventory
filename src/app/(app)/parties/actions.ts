"use server";

import { addArea, addRegion, deleteArea, deleteRegion, getRegions, addParties, addParty, addPartyType, deleteParty, deletePartyType, getCurrentUser, getParties, getPartyTypes, getProfiles, updateParty } from "@/lib/data";
import type { Party } from "@/lib/data/types";
import { isBuyer } from "@/lib/party-kinds";

export type PartyInput = {
  /** A party type from the saved list, "company" (supplier) or "lorry_owner". */
  kind: string;
  name: string;
  place: string;
  /** A saved region's name, or "" for none. */
  region?: string;
  mobile: string;
  email: string;
  gstin: string;
  creditLimit: number | null;
  openingBalance: number;
  assignedTo: string;
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
// State code, PAN (5 letters, 4 digits, a letter), entity number, Z, check character: 37ABCDE1234F1Z5.
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** Checks a party from the form; `editing` is the party being changed (its own name and number don't clash). */
async function checkParty(input: PartyInput, role: string, editing?: Party): Promise<Omit<Party, "id" | "original"> | string> {
  const buyerKinds = (await getPartyTypes()).map((t) => t.value);
  // A party keeps the type it has even if that type has since left the list.
  const kinds = [...buyerKinds, ...(role === "field" ? [] : ["company"]), ...(editing && editing.kind !== "cash" ? [editing.kind] : [])];
  const kind = typeof input?.kind === "string" && kinds.includes(input.kind) ? input.kind : null;
  if (!kind) return "Choose what kind of party this is.";
  const name = text(input.name, 80);
  if (name.length < 2) return "Enter the party name.";
  const mobile = text(input.mobile, 20).replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  if (mobile && mobile.length !== 10) return "Enter a 10-digit mobile number, or leave it empty.";
  const email = text(input.email, 80).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "That email doesn't look right.";
  const gstin = text(input.gstin, 15).toUpperCase();
  if (gstin && !GSTIN.test(gstin)) return "That GSTIN doesn't look right.";
  const sellsToThem = isBuyer(kind);
  const creditLimit = sellsToThem ? Number(input.creditLimit) : null;
  if (sellsToThem && !(Number.isFinite(creditLimit) && (creditLimit ?? -1) >= 0)) return "Set a credit limit (0 for cash only).";
  const openingBalance = Number(input.openingBalance);
  if (!Number.isFinite(openingBalance) || Math.abs(openingBalance) > 100_000_000) return "Enter the opening balance in rupees.";
  const staff = (await getProfiles()).find((p) => p.id === input.assignedTo && p.role === "field");

  const others = (await getParties()).filter((p) => p.id !== editing?.id);
  if (others.some((p) => p.name.toLowerCase() === name.toLowerCase())) return "There is already a party with that name.";
  if (mobile && others.some((p) => p.mobile === mobile)) return "Another party already has this mobile number.";

  // A region from the saved list (or none); its area is the party's place.
  const region = (await getRegions()).find((r) => r.name === input.region)?.name;
  return {
    name,
    kind,
    region,
    place: text(input.place, 60) || undefined,
    mobile: mobile || undefined,
    email: email || undefined,
    gstin: gstin || undefined,
    creditLimit: sellsToThem ? Math.round((creditLimit ?? 0) * 100) / 100 : null,
    openingBalance: Math.round(openingBalance * 100) / 100,
    assignedTo: sellsToThem ? staff?.id : undefined,
    ...(editing?.brands ? { brands: editing.brands } : {}),
  };
}

/** Parties › New party: saves the party so it can be used straight away; field staff add only parties we sell to. */
export async function createParty(input: PartyInput): Promise<{ ok: true; id: string } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office" && user.role !== "field") return { ok: false, problem: "Only the owner, office and sales staff can add parties." };
  const party = await checkParty(input, user.role);
  if (typeof party === "string") return { ok: false, problem: party };
  return { ok: true, id: (await addParty(party)).id };
}

/** Parties › Edit: the owner and the office change a party's details (a supplier keeps its kind). */
export async function editParty(id: string, input: PartyInput): Promise<{ ok: true; id: string } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can change parties." };
  const old = (await getParties()).find((p) => p.id === String(id));
  if (!old) return { ok: false, problem: "This party is no longer there. Reload the page." };
  if (old.kind === "company" && input.kind !== "company") return { ok: false, problem: "A supplier stays a supplier." };
  const party = await checkParty(input, user.role, old);
  if (typeof party === "string") return { ok: false, problem: party };
  if (!(await updateParty(old.id, party))) return { ok: false, problem: "This party can't be changed here." };
  return { ok: true, id: old.id };
}

export type ImportPartyInput = { name: string; place: string; mobile: string; kind: string; region?: string };

/**
 * Parties › Import from Excel: adds the rows picked on the preview, owner and office only. Each gets no credit limit
 * (set it later) and a zero opening balance; rows with a name or number already saved are left out.
 */
export async function importParties(rows: ImportPartyInput[]): Promise<{ ok: true; added: number; skipped: string[] } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can import parties." };
  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, problem: "Pick at least one row to import." };
  if (rows.length > 2000) return { ok: false, problem: "Import at most 2,000 parties at a time." };
  const kinds = (await getPartyTypes()).map((t) => t.value);
  const list: Omit<Party, "id" | "original">[] = [];
  for (const [i, r] of rows.entries()) {
    const name = text(r?.name, 80);
    if (name.length < 2) return { ok: false, problem: `Row ${i + 1}: enter the party name.` };
    if (!kinds.includes(r?.kind)) return { ok: false, problem: `${name}: choose a party type from the list.` };
    const mobile = text(r?.mobile, 20).replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (mobile && mobile.length !== 10) return { ok: false, problem: `${name}: the mobile number must be 10 digits, or empty.` };
    list.push({ name, kind: r.kind, region: text(r?.region, 40) || undefined, place: text(r?.place, 60) || undefined, mobile: mobile || undefined, creditLimit: null, openingBalance: 0 });
  }
  return { ok: true, ...(await addParties(list)) };
}

/** Deletes a party you added (or a supplier). */
export async function removeParty(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can delete parties." };
  if (!(await deleteParty(String(id)))) return { ok: false, problem: "Only parties you added can be deleted." };
  return { ok: true };
}

// ── Party types (Parties › New party › New type, Settings › Lists) ─────────────────────────────────────────────────

const typeName = (v: unknown) => text(v, 30).replace(/[^\p{L}\p{N} .&()/-]/gu, "").trim();

/** Adds a type of party we sell to (Mason, Plumber…); the owner and the office only. */
export async function createPartyType(input: string): Promise<{ ok: true; name: string; added: boolean } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can add party types." };
  const name = typeName(input);
  if (name.length < 2) return { ok: false, problem: "Enter the type's name, like Mason." };
  return { ok: true, ...(await addPartyType(name)) };
}

// ── Regions and areas (Settings › Lists, Parties › New party) ──────────────────────────────────────────────────────

const placeName = (v: unknown) => text(v, 40).replace(/[^\p{L}\p{N} .&()/,'-]/gu, "").trim();
const canManage = async () => {
  const role = (await getCurrentUser()).role;
  return role === "owner" || role === "office";
};

/** Adds a region (like Gara or Rajam); the owner and the office only. */
export async function createRegion(input: string): Promise<{ ok: true; name: string; added: boolean } | { ok: false; problem: string }> {
  if (!(await canManage())) return { ok: false, problem: "Only the owner and the office can add regions." };
  const name = placeName(input);
  if (name.length < 2) return { ok: false, problem: "Enter the region's name, like Gara." };
  return { ok: true, ...(await addRegion(name)) };
}

/** Deletes a region no party is in. */
export async function removeRegion(name: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  if (!(await canManage())) return { ok: false, problem: "Only the owner and the office can delete regions." };
  return deleteRegion(String(name));
}

/** Adds an area (village or town) to a region. */
export async function createArea(region: string, input: string): Promise<{ ok: true; name: string; added: boolean } | { ok: false; problem: string }> {
  if (!(await canManage())) return { ok: false, problem: "Only the owner and the office can add areas." };
  const name = placeName(input);
  if (name.length < 2) return { ok: false, problem: "Enter the area's name, like a village or town." };
  return addArea(String(region), name);
}

/** Deletes an area no party in that region is in. */
export async function removeArea(region: string, name: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  if (!(await canManage())) return { ok: false, problem: "Only the owner and the office can delete areas." };
  return deleteArea(String(region), String(name));
}

/** Deletes a party type no party uses; the owner and the office only. */
export async function removePartyType(name: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can delete party types." };
  return deletePartyType(String(name));
}
