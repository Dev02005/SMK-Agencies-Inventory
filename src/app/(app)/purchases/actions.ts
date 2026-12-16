"use server";

import { revalidatePath } from "next/cache";
import { addPurchase, approvePurchase, backdatedProblem, deletePurchase, getCurrentUser, getProducts, getPurchase, updatePurchase, type AddPurchaseInput } from "@/lib/data";
import { checkDamaged } from "@/lib/damaged-bags";

async function checkedDamaged(input: AddPurchaseInput) {
  const products = await getProducts();
  return checkDamaged(
    input.damaged,
    input.lines,
    (id) => products.find((p) => p.id === id)?.unit === "bag",
    (id) => products.find((p) => p.id === id)?.name ?? "That item",
  );
}

/**
 * Saves a godown purchase. An admin's goes into stock at once; anyone else's (office, godown staff) waits as
 * "Waiting approval" until an admin approves it, like a sale.
 */
export async function createPurchaseAction(input: AddPurchaseInput) {
  try {
    const user = await getCurrentUser();
    if (user.role !== "owner" && user.role !== "office" && user.role !== "godown") return { ok: false as const, error: "You can't record purchases." };
    const backdated = await backdatedProblem(input?.invoiceDate, "purchase");
    if (backdated) return { ok: false as const, error: backdated };
    const damaged = await checkedDamaged(input);
    if (typeof damaged === "string") return { ok: false as const, error: damaged };
    const purchase = await addPurchase({ ...input, damaged }, { pending: user.role !== "owner", createdBy: user.id });
    revalidatePath("/purchases");
    revalidatePath("/purchases/new");
    revalidatePath("/purchases", "layout");
    revalidatePath("/stock");
    revalidatePath("/dashboard");
    return { ok: true as const, purchase };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to save purchase",
    };
  }
}

export async function deletePurchaseAction(purchaseId: string) {
  try {
    const user = await getCurrentUser();
    if (user.role !== "owner" && user.role !== "office") return { ok: false as const, error: "Only the owner and the office can delete a purchase." };
    // The office can delete a purchase only while it waits; an approved one (its stock is in) only an admin deletes.
    if (user.role !== "owner" && (await getPurchase(purchaseId))?.status !== "pending_approval") {
      return { ok: false as const, error: "This purchase is approved; only an admin can delete it now." };
    }
    const success = await deletePurchase(purchaseId);
    if (!success) {
      return { ok: false as const, error: "Purchase not found" };
    }
    revalidatePath("/purchases");
    revalidatePath(`/purchases/${purchaseId}`);
    revalidatePath("/purchases/new");
    revalidatePath("/purchases", "layout");
    revalidatePath("/stock");
    revalidatePath("/reports");
    revalidatePath("/dashboard");
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to delete purchase",
    };
  }
}

/** An admin approves a purchase staff saved: its stock comes in and it counts in the company's account. */
export async function approvePurchaseAction(purchaseId: string) {
  const result = await approvePurchase(purchaseId);
  if (result.ok) {
    revalidatePath("/purchases", "layout");
    revalidatePath("/stock");
    revalidatePath("/");
  }
  return result.ok ? { ok: true as const } : { ok: false as const, error: result.problem };
}

/** Saves changes to a godown purchase (owner and office); its stock is redone to match. */
export async function updatePurchaseAction(purchaseId: string, input: AddPurchaseInput) {
  try {
    const user = await getCurrentUser();
    if (user?.role !== "owner" && user?.role !== "office") return { ok: false as const, error: "Only the owner and the office can change a purchase." };
    if (!input.invoiceNo.trim() || !input.lines.length || !(input.total > 0)) return { ok: false as const, error: "Fill in the invoice no., items and total." };
    const damaged = await checkedDamaged(input);
    if (typeof damaged === "string") return { ok: false as const, error: damaged };
    // The office can fix a purchase only while it waits for approval; an approved one only an admin can change.
    const purchase = await updatePurchase(purchaseId, { ...input, damaged }, { admin: user.role === "owner" });
    revalidatePath("/purchases", "layout");
    revalidatePath("/stock");
    revalidatePath("/reports");
    return { ok: true as const, purchase };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes" };
  }
}
