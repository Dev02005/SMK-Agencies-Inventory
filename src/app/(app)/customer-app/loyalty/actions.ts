"use server";

import { revalidatePath } from "next/cache";
import { addLoyaltyPoints, deleteLoyaltyEntry, saveLoyaltySettings } from "@/lib/data";

const count = (v: unknown, min: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v < 100_000_000 ? v : undefined);

const done = () => {
  revalidatePath("/customer-app", "layout");
  revalidatePath("/portal");
  revalidatePath("/parties", "layout");
};

/** How customers earn points and what a point is worth. */
export async function saveLoyaltySettingsAction(input: unknown) {
  const x = (input ?? {}) as Record<string, unknown>;
  const pointsPerOrder = count(x.pointsPerOrder, 0);
  if (pointsPerOrder === undefined || !Number.isInteger(pointsPerOrder)) return { ok: false as const, problem: "Enter the points for each order as a whole number (0 for none)." };
  const per = (x.perAmount ?? null) as { points?: unknown; every?: unknown } | null;
  const perPoints = count(per?.points, 1);
  const every = count(per?.every, 1);
  if (per && (perPoints === undefined || every === undefined || !Number.isInteger(perPoints))) return { ok: false as const, problem: "For points by order value, enter whole points and the rupees for them." };
  const note = typeof x.note === "string" ? x.note.trim().replace(/\s+/g, " ").slice(0, 200) : "";
  const result = await saveLoyaltySettings({
    enabled: x.enabled !== false,
    pointsPerOrder,
    ...(per && perPoints && every ? { perAmount: { points: perPoints, every } } : {}),
    ...(count(x.pointValue, 0.01) ? { pointValue: count(x.pointValue, 0.01) } : {}),
    ...(count(x.minRedeem, 1) ? { minRedeem: Math.round(count(x.minRedeem, 1) ?? 0) } : {}),
    ...(note ? { note } : {}),
  });
  if (result.ok) done();
  return result;
}

/** Gives a customer points (or takes them away when `points` is below zero), with the reason. */
export async function addLoyaltyPointsAction(partyId: string, points: number, reason: string) {
  const why = typeof reason === "string" ? reason.trim().replace(/\s+/g, " ").slice(0, 120) : "";
  if (!why) return { ok: false as const, problem: "Say why (e.g. Diwali gift, used for ₹500 off)." };
  const result = await addLoyaltyPoints(String(partyId), Number(points), why);
  if (result.ok) done();
  return result;
}

export async function deleteLoyaltyEntryAction(id: string) {
  const result = await deleteLoyaltyEntry(String(id));
  if (result.ok) done();
  return result;
}
