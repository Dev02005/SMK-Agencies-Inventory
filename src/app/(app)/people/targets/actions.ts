"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, getEmployees, setTarget } from "@/lib/data";

/** People › Targets: sets a staff member's sales & collections target for the current month. */
export async function setTargetAction(profileId: string, sales: number, collections: number): Promise<{ ok: true } | { ok: false; problem: string }> {
  const role = (await getCurrentUser()).role;
  if (role !== "owner" && role !== "office") return { ok: false, problem: "Only the owner and the office can set targets." };
  if (!(Number.isFinite(sales) && sales >= 0) || !(Number.isFinite(collections) && collections >= 0)) {
    return { ok: false, problem: "Enter the targets in rupees (0 or more)." };
  }
  const personRole = (await getEmployees()).find((e) => e.id === profileId)?.role;
  if (personRole === "driver" || personRole === "labour") return { ok: false, problem: "Drivers and labour don't have targets." };
  try {
    await setTarget(profileId, Math.round(sales), Math.round(collections));
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't save the target." };
  }
  revalidatePath("/people", "layout");
  return { ok: true };
}
