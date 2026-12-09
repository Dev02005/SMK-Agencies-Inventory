"use server";

import { revalidatePath } from "next/cache";
import { createExpenseHead, deleteExpenseHead, renameExpenseHead } from "@/lib/data";

function refresh() {
  revalidatePath("/settings/expense-heads");
  revalidatePath("/money/expenses");
  revalidatePath("/money/expenses/new");
  revalidatePath("/money");
  revalidatePath("/reports");
}

export async function createExpenseHeadAction(label: string) {
  const res = await createExpenseHead(label);
  if (res.ok) refresh();
  return res;
}

export async function renameExpenseHeadAction(value: string, label: string) {
  const res = await renameExpenseHead(value, label);
  if (res.ok) refresh();
  return res;
}

export async function deleteExpenseHeadAction(value: string) {
  const res = await deleteExpenseHead(value);
  if (res.ok) refresh();
  return res;
}
