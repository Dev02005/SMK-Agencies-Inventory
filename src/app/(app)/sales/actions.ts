"use server";

import { revalidatePath } from "next/cache";
import { addSale, approveSale, deleteSale, getCurrentUser, rejectSale, type AddSaleInput, type ApproveSaleInput } from "@/lib/data";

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
