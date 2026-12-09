"use server";

import { revalidatePath } from "next/cache";
import { addOrder, getCurrentUser, updateOrder, updateOrderStatus, type Order, type OrderStatus } from "@/lib/data";

export async function createOrderAction(input: Omit<Order, "id" | "orderNo">) {
  try {
    const order = await addOrder(input);
    revalidatePath("/orders");
    revalidatePath("/");
    return { ok: true as const, order };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to save order" };
  }
}

export async function updateOrderStatusAction(orderId: string, status: OrderStatus) {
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

/** Changes an order's party, godown, items, delivery date, destination and remarks (not the driver: drivers don't take orders). */
export async function updateOrderAction(id: string, input: Omit<Order, "id" | "orderNo" | "status">) {
  if ((await getCurrentUser()).role === "driver") return { ok: false as const, error: "You can't change orders." };
  if (!input.partyId || !input.lines?.length) return { ok: false as const, error: "Choose the party and enter a quantity." };
  try {
    const order = await updateOrder(id, input);
    revalidatePath("/orders", "layout");
    revalidatePath("/");
    return { ok: true as const, order };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes" };
  }
}
