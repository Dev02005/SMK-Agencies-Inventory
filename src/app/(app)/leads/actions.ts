"use server";

import { revalidatePath } from "next/cache";
import { canUserOpen } from "@/lib/access";
import { addLead, convertLead, getCurrentUser, getProducts, removeLead, type AddLeadInput } from "@/lib/data";
import type { Party } from "@/lib/data/types";

async function requireLeadsAccess(): Promise<string | undefined> {
  const user = await getCurrentUser();
  if (!canUserOpen(user.role, "/leads", user.accessPaths)) return "You don't have access to Leads.";
  return undefined;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const isLat = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 90;
const isLng = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 180;

// A shrunk JPEG from the browser is a few hundred KB at most; this leaves room without letting large files in.
const MAX_PHOTO = 1_500_000;
const PHOTO_PREFIX = "data:image/jpeg;base64,";

function checkPhoto(photo: unknown): string | undefined | "bad" {
  if (photo === undefined || photo === null || photo === "") return undefined;
  if (typeof photo !== "string" || !photo.startsWith(PHOTO_PREFIX) || photo.length > MAX_PHOTO) return "bad";
  const bytes = Buffer.from(photo.slice(PHOTO_PREFIX.length), "base64");
  // A real JPEG starts with FF D8 FF.
  if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return "bad";
  return photo;
}

/** Leads › New lead: a staff member's find from the field; they punch their location before it can be saved. */
export async function createLeadAction(input: AddLeadInput): Promise<{ ok: true } | { ok: false; problem: string }> {
  const accessProblem = await requireLeadsAccess();
  if (accessProblem) return { ok: false, problem: accessProblem };
  const name = text(input.name, 80);
  if (name.length < 2) return { ok: false, problem: "Enter the lead's name." };
  const mobile = text(input.mobile, 20).replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  if (mobile && mobile.length !== 10) return { ok: false, problem: "Enter a 10-digit mobile number, or leave it empty." };
  if (!isLat(input.lat) || !isLng(input.lng)) return { ok: false, problem: "Punch your location before saving." };
  const photo = checkPhoto(input.photo);
  if (photo === "bad") return { ok: false, problem: "Choose a smaller photo (JPG)." };
  // Only categories products are saved under count.
  const categories = new Set((await getProducts()).map((p) => p.category).filter(Boolean));
  const interests = [...new Set((Array.isArray(input.interests) ? input.interests : []).filter((c): c is string => typeof c === "string" && categories.has(c)))];
  // Items they asked for: products in use, a positive quantity, at most 20 lines.
  const productIds = new Set((await getProducts()).filter((p) => p.active).map((p) => p.id));
  const items = (Array.isArray(input.items) ? input.items : [])
    .map((l) => ({ productId: String(l?.productId ?? ""), qty: Number(l?.qty) }))
    .filter((l) => productIds.has(l.productId) && Number.isFinite(l.qty) && l.qty > 0 && l.qty <= 100000)
    .slice(0, 20);
  await addLead({
    name,
    interests: interests.length > 0 ? interests : undefined,
    items: items.length > 0 ? items : undefined,
    place: text(input.place, 60) || undefined,
    mobile: mobile || undefined,
    kind: text(input.kind, 30) || undefined,
    notes: text(input.notes, 500) || undefined,
    photo,
    lat: input.lat,
    lng: input.lng,
  });
  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true };
}

export type ConvertLeadInput = { kind: string; name: string; place: string; mobile: string; creditLimit: number | null; assignedTo: string };

/** Leads › Convert: the owner's (or office's) review becomes a real party; the lead is marked converted. */
export async function convertLeadAction(id: string, input: ConvertLeadInput): Promise<{ ok: true; partyId: string } | { ok: false; problem: string }> {
  const role = (await getCurrentUser()).role;
  if (role !== "owner" && role !== "office") return { ok: false, problem: "Only the owner and the office can convert a lead to a party." };
  const name = text(input.name, 80);
  if (name.length < 2) return { ok: false, problem: "Enter the party name." };
  const mobile = text(input.mobile, 20).replace(/\D/g, "");
  if (mobile && mobile.length !== 10) return { ok: false, problem: "Enter a 10-digit mobile number, or leave it empty." };
  const party: Omit<Party, "id" | "original"> = {
    kind: input.kind,
    name,
    place: text(input.place, 60) || undefined,
    mobile: mobile || undefined,
    creditLimit: input.creditLimit,
    openingBalance: 0,
    assignedTo: input.assignedTo || undefined,
  };
  const result = await convertLead(String(id), party);
  if (!result.ok) return result;
  revalidatePath("/leads");
  revalidatePath("/parties");
  revalidatePath("/");
  return result;
}

/** Leads › Delete: drops a lead that went nowhere. */
export async function deleteLeadAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const role = (await getCurrentUser()).role;
  if (role !== "owner" && role !== "office") return { ok: false, problem: "Only the owner and the office can delete leads." };
  if (!(await removeLead(String(id)))) return { ok: false, problem: "This lead is no longer there." };
  revalidatePath("/leads");
  return { ok: true };
}
