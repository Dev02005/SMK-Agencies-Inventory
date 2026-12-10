"use server";

import { revalidatePath } from "next/cache";
import { addVehicleLoad, deleteVehicleLoad, getProducts, getStockBalances, type AddVehicleLoadInput } from "@/lib/data";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

function refresh() {
  revalidatePath("/");
  revalidatePath("/sales/suspense");
  revalidatePath("/sales/new");
  revalidatePath("/stock");
}

/** Sales › Suspense loads › New: checks what came from the form, then loads it (the data layer checks it's the owner). */
export async function createLoadAction(input: AddVehicleLoadInput): Promise<{ ok: true; id: string } | { ok: false; problem: string }> {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input?.date ?? "") ? input.date : "";
  const vehicleNo = text(input?.vehicleNo, 40);
  // The same item twice becomes one line with both quantities.
  const lines: { productId: string; qty: number }[] = [];
  for (const raw of Array.isArray(input?.lines) ? input.lines : []) {
    const productId = text(raw?.productId, 80);
    const qty = Number(raw?.qty);
    if (!productId || !Number.isFinite(qty) || qty <= 0) continue;
    const same = lines.find((l) => l.productId === productId);
    if (same) same.qty += qty;
    else lines.push({ productId, qty });
  }
  if (!date) return { ok: false, problem: "Choose the date." };
  if (!text(input?.godownId, 80)) return { ok: false, problem: "Choose the godown it's loaded from." };
  if (!vehicleNo) return { ok: false, problem: "Choose the vehicle." };
  if (lines.length === 0) return { ok: false, problem: "Add at least one item with a quantity." };
  // Never more than the godown holds.
  const [balances, products] = await Promise.all([getStockBalances(), getProducts()]);
  for (const l of lines) {
    const has = balances.find((b) => b.godownId === input.godownId && b.productId === l.productId)?.qty ?? 0;
    if (l.qty > has) {
      const name = products.find((p) => p.id === l.productId)?.name ?? "an item";
      return { ok: false, problem: `The godown has only ${has} of ${name}.` };
    }
  }
  const driverName = text(input?.driver?.name, 60);
  try {
    const load = await addVehicleLoad({
      date,
      godownId: text(input.godownId, 80),
      vehicleId: text(input.vehicleId, 80) || undefined,
      vehicleNo,
      rented: Boolean(input.rented),
      driver: driverName ? { name: driverName, mobile: text(input.driver?.mobile, 15) || undefined } : undefined,
      lines,
      note: text(input.note, 300) || undefined,
    });
    refresh();
    return { ok: true, id: load.id };
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't save the load." };
  }
}

export async function deleteLoadAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  try {
    const deleted = await deleteVehicleLoad(text(id, 80));
    if (!deleted) return { ok: false, problem: "That suspense load wasn't found." };
    refresh();
    return { ok: true };
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't delete the load." };
  }
}
