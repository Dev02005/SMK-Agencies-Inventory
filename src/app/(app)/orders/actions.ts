"use server";

import { revalidatePath } from "next/cache";
import { cleanCharges } from "@/lib/sales";
import { addOrder, backdatedProblem, deleteOrder, getCurrentUser, updateOrder, updateOrderStatus, type Order, type OrderStatus } from "@/lib/data";

/**
 * New order: placed by the person signed in, whose name the order shows. The owner's own orders are approved at
 * once; anyone else's wait for the owner's approval.
 */
export async function createOrderAction(input: Omit<Order, "id" | "orderNo">) {
  const me = await getCurrentUser();
  if (me.role === "driver") return { ok: false as const, error: "You can't place orders." };
  const backdated = await backdatedProblem(input?.date, "order");
  if (backdated) return { ok: false as const, error: backdated };
  try {
    const order = await addOrder({ ...input, charges: cleanCharges(input.charges), source: "staff", takenBy: me.id, status: me.role === "owner" ? "confirmed" : "new", saleIds: [] });
    revalidatePath("/orders");
    revalidatePath("/");
    return { ok: true as const, order };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to save order" };
  }
}

export async function updateOrderStatusAction(orderId: string, status: OrderStatus) {
  const me = await getCurrentUser();
  // Approving is the owner's (admins'); cancelling the owner's or the office's.
  if (status === "confirmed" && me.role !== "owner") return { ok: false as const, error: "Only an admin can approve orders." };
  if (status === "cancelled" && me.role !== "owner" && me.role !== "office") return { ok: false as const, error: "Only an admin or the office can cancel orders." };
  if (status !== "confirmed" && status !== "cancelled" && me.role !== "owner") return { ok: false as const, error: "Only an admin can change this." };
  try {
    const order = await updateOrderStatus(orderId, status);
    revalidatePath("/orders");
    revalidatePath(`/orders/${orderId}`);
    revalidatePath("/");
    return { ok: true as const, order };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to update order" };
  }
}

/** Deletes an order (owner only); its bills stay. */
export async function deleteOrderAction(id: string) {
  const result = await deleteOrder(id);
  if (result.ok) {
    revalidatePath("/orders", "layout");
    revalidatePath("/");
  }
  return result;
}

/** Changes an order's party, godown, items, delivery date, destination and remarks (not the driver: drivers don't take orders). */
export async function updateOrderAction(id: string, input: Omit<Order, "id" | "orderNo" | "status">) {
  const me = await getCurrentUser();
  if (me.role === "driver") return { ok: false as const, error: "You can't change orders." };
  if (!input.partyId || !input.lines?.length) return { ok: false as const, error: "Choose the party and enter a quantity." };
  try {
    // Staff can change an order only while it waits for approval; an admin can change it any time.
    const order = await updateOrder(id, { ...input, charges: cleanCharges(input.charges) }, { admin: me.role === "owner" });
    revalidatePath("/orders", "layout");
    revalidatePath("/");
    return { ok: true as const, order };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes" };
  }
}
