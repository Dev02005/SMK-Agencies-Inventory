"use server";

import { revalidatePath } from "next/cache";
import { deleteOffer, saveOffer, setOfferShown, type OfferInput } from "@/lib/data";
import type { OfferKind } from "@/lib/data/types";

const kinds: OfferKind[] = ["percent", "amount", "free_item", "points", "custom"];
const line = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const block = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\n{3,}/g, "\n\n").slice(0, max) : "");
const positive = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 100_000_000 ? v : undefined);
const whole = (v: unknown) => {
  const n = positive(v);
  return n !== undefined && Number.isInteger(n) ? n : undefined;
};
const idList = (v: unknown) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length < 120))].slice(0, 300) : [];
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Checks everything the offer form sends; returns the offer to save or what to fix. */
function clean(raw: unknown): { ok: true; offer: OfferInput } | { ok: false; problem: string } {
  const x = (raw ?? {}) as Record<string, unknown>;
  const title = line(x.title, 80);
  if (!title) return { ok: false, problem: "Give the offer a name." };
  const kind = kinds.find((k) => k === x.kind);
  if (!kind) return { ok: false, problem: "Choose what the offer gives." };
  const value = positive(x.value);
  if (kind === "percent" && !(value && value <= 100)) return { ok: false, problem: "Enter the percent off (1 to 100)." };
  if (kind === "amount" && !value) return { ok: false, problem: "Enter the rupees off." };
  if (kind === "points" && !whole(x.value)) return { ok: false, problem: "Enter the extra points as a whole number." };
  const freeItem = line(x.freeItem, 80);
  if (kind === "free_item" && !freeItem) return { ok: false, problem: "Say what is given free." };
  const details = block(x.details, 500);
  if (kind === "custom" && !details) return { ok: false, problem: "Write what the customer gets." };
  if (!isDate(x.from) || !isDate(x.to)) return { ok: false, problem: "Choose the first and last day of the offer." };
  if (x.to < x.from) return { ok: false, problem: "The last day is before the first day." };
  const productIds = idList(x.productIds);
  const partyIds = idList(x.partyIds);
  const partyKinds = idList(x.kinds);
  return {
    ok: true,
    offer: {
      title,
      ...(details ? { details } : {}),
      kind,
      ...(kind === "percent" || kind === "amount" || kind === "points" ? { value: kind === "points" ? whole(x.value) : value } : {}),
      ...(kind === "free_item" ? { freeItem } : {}),
      ...(positive(x.minQty) ? { minQty: positive(x.minQty) } : {}),
      ...(positive(x.minValue) ? { minValue: positive(x.minValue) } : {}),
      ...(productIds.length ? { productIds } : {}),
      from: x.from,
      to: x.to,
      ...(partyIds.length ? { partyIds } : partyKinds.length ? { kinds: partyKinds } : {}),
      ...(whole(x.maxUses) ? { maxUses: whole(x.maxUses) } : {}),
      ...(whole(x.perCustomer) ? { perCustomer: whole(x.perCustomer) } : {}),
      shown: x.shown !== false,
    },
  };
}

const done = () => {
  revalidatePath("/customer-app", "layout");
  revalidatePath("/portal");
};

export async function saveOfferAction(input: unknown, id?: string) {
  const checked = clean(input);
  if (!checked.ok) return checked;
  const result = await saveOffer(checked.offer, typeof id === "string" ? id : undefined);
  if (result.ok) done();
  return result;
}

export async function setOfferShownAction(id: string, shown: boolean) {
  const result = await setOfferShown(String(id), shown === true);
  if (result.ok) done();
  return result;
}

export async function deleteOfferAction(id: string) {
  const result = await deleteOffer(String(id));
  if (result.ok) done();
  return result;
}
