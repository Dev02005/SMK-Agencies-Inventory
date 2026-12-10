"use server";

import { revalidatePath } from "next/cache";
import { deleteDestination, deleteRentDriver, getCurrentUser } from "@/lib/data";

type Result = { ok: true } | { ok: false; problem: string };

const canEdit = async () => {
  const user = await getCurrentUser();
  return user.role === "owner" || user.role === "office";
};

export async function removeDestination(name: string): Promise<Result> {
  if (!(await canEdit())) return { ok: false, problem: "Only the owner and the office can delete destinations." };
  const ok = await deleteDestination(String(name));
  if (ok) {
    revalidatePath("/settings/lists");
    revalidatePath("/sales/new");
  }
  return ok ? { ok: true } : { ok: false, problem: "That destination is no longer in the list." };
}

export async function removeRentDriver(name: string): Promise<Result> {
  if (!(await canEdit())) return { ok: false, problem: "Only the owner and the office can delete rent drivers." };
  const ok = await deleteRentDriver(String(name));
  if (ok) {
    revalidatePath("/settings/lists");
    revalidatePath("/fleet/drivers");
    revalidatePath("/people");
  }
  return ok ? { ok: true } : { ok: false, problem: "That driver is no longer in the list." };
}
