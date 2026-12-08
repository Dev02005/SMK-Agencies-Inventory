"use server";

import { addParty, deleteParty, getCurrentUser, getParties, getProfiles, updateParty } from "@/lib/data";
import type { Party } from "@/lib/data/types";
import { buyerKinds, isBuyer, type BuyerKind } from "@/lib/party-kinds";

export type PartyInput = {
  kind: BuyerKind | "company" | "lorry_owner";
  name: string;
  place: string;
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
  const kinds: PartyInput["kind"][] = role === "field" ? [...buyerKinds] : [...buyerKinds, "company", ...(editing?.kind === "lorry_owner" ? (["lorry_owner"] as const) : [])];
  const kind = kinds.includes(input?.kind) ? input.kind : null;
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

  return {
    name,
    kind,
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

/** Deletes a party you added (or a supplier). */
export async function removeParty(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can delete parties." };
  if (!(await deleteParty(String(id)))) return { ok: false, problem: "Only parties you added can be deleted." };
  return { ok: true };
}
