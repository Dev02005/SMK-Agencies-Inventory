"use server";

import { revalidatePath } from "next/cache";
import { addCashHandover, deleteCashHandover, updateCashHandover } from "@/lib/data";

type HandoverInput = { date: string; from: string; to: string; amount: number; note?: string };

/** Who may record which movement, and that nobody is left short, is checked in the data layer (lib/data). */
function refresh() {
  revalidatePath("/money", "layout");
  revalidatePath("/people", "layout");
  revalidatePath("/analytics", "layout");
}

export async function addCashHandoverAction(input: HandoverInput) {
  try {
    const handover = await addCashHandover(input);
    refresh();
    return { ok: true as const, handover };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save it." };
  }
}

export async function updateCashHandoverAction(id: string, input: HandoverInput) {
  try {
    const handover = await updateCashHandover(id, input);
    refresh();
    return { ok: true as const, handover };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes." };
  }
}

export async function deleteCashHandoverAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  try {
    if (!(await deleteCashHandover(id))) return { ok: false, problem: "It was already deleted." };
    refresh();
    return { ok: true };
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't delete it." };
  }
}
