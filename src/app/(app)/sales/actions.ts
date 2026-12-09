"use server";

import { revalidatePath } from "next/cache";
import { addSale, approveSale, deleteSale, getCurrentUser, getGodowns, getParties, getProducts, getSale, getStockBalances, rejectSale, updateSale, type AddSaleInput, type ApproveSaleInput, type UpdateSaleInput } from "@/lib/data";

/** Only the owner prices, approves or rejects a staff sale. */
const notOwner = async () => (await getCurrentUser()).role !== "owner";

export async function createSaleAction(input: AddSaleInput) {
  try {
    const sale = await addSale(input);
    revalidatePath("/sales");
    revalidatePath("/sales/new");
    revalidatePath("/sales/suspense");
    revalidatePath("/sales", "layout");
    revalidatePath("/stock");
    revalidatePath("/dashboard");
    return { ok: true as const, sale };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to save sale",
    };
  }
}

export async function approveSaleAction(input: ApproveSaleInput) {
  if (await notOwner()) return { ok: false as const, error: "Only the owner can approve sales." };
  try {
    const sale = await approveSale(input);
    revalidatePath("/sales");
    revalidatePath(`/sales/${input.saleId}`);
    revalidatePath("/sales/new");
    revalidatePath("/sales", "layout");
    revalidatePath("/stock");
    revalidatePath("/dashboard");
    return { ok: true as const, sale };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to approve sale",
    };
  }
}

export async function rejectSaleAction(saleId: string, reason?: string) {
  if (await notOwner()) return { ok: false as const, error: "Only the owner can reject sales." };
  try {
    const sale = await rejectSale(saleId, reason);
    revalidatePath("/sales");
    revalidatePath(`/sales/${saleId}`);
    revalidatePath("/sales/new");
    revalidatePath("/sales", "layout");
    revalidatePath("/stock");
    revalidatePath("/dashboard");
    return { ok: true as const, sale };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to reject sale",
    };
  }
}

export async function deleteSaleAction(saleId: string) {
  try {
    const success = await deleteSale(saleId);
    if (!success) {
      return { ok: false as const, error: "Sale not found" };
    }
    revalidatePath("/sales");
    revalidatePath(`/sales/${saleId}`);
    revalidatePath("/sales/new");
    revalidatePath("/sales", "layout");
    revalidatePath("/stock");
    revalidatePath("/reports");
    revalidatePath("/dashboard");
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to delete sale",
    };
  }
}

const amount = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : NaN);

/**
 * Saves changes to a sale. The owner changes any bill (items, rates, charges, bill no.); the office changes a sale
 * still waiting for approval (party, date, godown, items, destination, remarks), its prices left to the owner.
 * Never more than the godown holds, counting back what this sale already took.
 */
export async function updateSaleAction(saleId: string, input: UpdateSaleInput) {
  try {
    const user = await getCurrentUser();
    const old = await getSale(saleId);
    if (!old) return { ok: false as const, error: "This sale is no longer there. Reload the page." };
    const owner = user.role === "owner";
    if (!owner && !(user.role === "office" && old.status === "pending_approval")) {
      return { ok: false as const, error: "Only the owner can change a bill; the office can change a sale waiting for approval." };
    }
    if (old.status === "cancelled") return { ok: false as const, error: "A cancelled bill can't be changed." };

    const [parties, products, godowns, balances] = await Promise.all([getParties(), getProducts(), getGodowns(), getStockBalances()]);
    if (!parties.some((p) => p.id === input.partyId)) return { ok: false as const, error: "Choose the party." };
    if (!input.godownId || !godowns.some((g) => g.id === input.godownId)) return { ok: false as const, error: "Choose the godown." };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.billDate)) return { ok: false as const, error: "Choose the bill date." };
    const lines = (input.lines ?? []).filter((l) => l && products.some((p) => p.id === l.productId) && Number(l.qty) > 0);
    if (!lines.length) return { ok: false as const, error: "Enter the quantity for at least one item." };
    for (const l of lines) if (!Number.isFinite(l.qty) || !(amount(l.rate ?? 0) >= 0)) return { ok: false as const, error: "Check the quantities and rates." };

    // What the godown holds for each item, with this sale's own items (from its old godown) counted back.
    const held = (productId: string) =>
      (balances.find((b) => b.godownId === input.godownId && b.productId === productId)?.qty ?? 0) +
      (old.godownId === input.godownId ? old.lines.filter((l) => l.productId === productId).reduce((s, l) => s + Math.abs(l.qty), 0) : 0);
    for (const productId of new Set(lines.map((l) => l.productId))) {
      const want = lines.filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0);
      if (want > held(productId)) {
        const name = products.find((p) => p.id === productId)?.name ?? "An item";
        return { ok: false as const, error: `${name}: only ${held(productId)} at that godown.` };
      }
    }

    const oldRate = (productId: string) => old.lines.find((l) => l.productId === productId)?.rate ?? 0;
    const words = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || undefined : undefined);
    const transportMode = (["FOR", "EX", "RENT"] as const).find((m) => m === input.transportMode) ?? old.transportMode;
    // Only these fields are taken from the form; everything else on the sale (status, who entered it…) stays.
    const base = {
      partyId: input.partyId,
      billDate: input.billDate,
      godownId: input.godownId,
      transportMode,
      destination: words(input.destination, 80),
      remarks: words(input.remarks, 500),
      // The trip: vehicle and driver (checked against Fleet and staff in the data layer).
      vehicleId: typeof input.vehicleId === "string" && input.vehicleId ? input.vehicleId : undefined,
      driverId: typeof input.driverId === "string" && input.driverId ? input.driverId : undefined,
    };
    const change: UpdateSaleInput = owner
      ? {
          ...base,
          firmId: typeof input.firmId === "string" && input.firmId ? input.firmId : old.firmId,
          billNo: Number.isInteger(input.billNo) ? input.billNo : old.billNo,
          lines: lines.map((l) => ({ productId: l.productId, qty: l.qty, rate: amount(l.rate ?? 0) || 0 })),
          transportCharge: transportMode === "EX" ? 0 : amount(input.transportCharge) || 0,
          otherCharge: amount(input.otherCharge) || 0,
          // Named charges (cleaned in the data layer, which totals them into otherCharge).
          ...(input.charges !== undefined ? { charges: input.charges } : {}),
          discountAmount: amount(input.discountAmount) || 0,
          freightPerBag: amount(input.freightPerBag ?? 0) || undefined,
          vehicleCosts: Array.isArray(input.vehicleCosts) ? input.vehicleCosts : old.vehicleCosts,
        }
      : {
          // The office: prices, charges and the bill no. stay as they were.
          ...base,
          lines: lines.map((l) => ({ productId: l.productId, qty: l.qty, rate: oldRate(l.productId) })),
          transportCharge: old.transportCharge,
          otherCharge: old.otherCharge,
          discountAmount: old.discountAmount,
          billNo: old.billNo,
          firmId: old.firmId,
          freightPerBag: old.freightPerBag,
          vehicleCosts: old.vehicleCosts,
        };
    if (old.status === "saved" && owner && !(Number.isInteger(change.billNo) && (change.billNo ?? 0) > 0)) return { ok: false as const, error: "Enter the bill no." };
    if (old.status === "saved" && change.lines.some((l) => !(l.rate > 0))) return { ok: false as const, error: "Enter the rate for every item." };

    const sale = await updateSale(saleId, change);
    revalidatePath("/sales", "layout");
    revalidatePath("/stock");
    revalidatePath("/reports");
    revalidatePath("/parties", "layout");
    return { ok: true as const, sale };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes" };
  }
}
