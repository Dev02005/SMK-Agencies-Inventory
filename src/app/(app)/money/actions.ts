"use server";

import { revalidatePath } from "next/cache";
import { addExpense, addPayment, addReceipt, decideExpense, deleteExpense, deletePayment, deleteReceipt, getCurrentUser, updateExpense, updatePayment, updateReceipt, type Expense, type Payment, type Receipt } from "@/lib/data";

export async function createExpenseAction(input: Omit<Expense, "id" | "expenseNo">) {
  try {
    const expense = await addExpense(input);
    revalidatePath("/money", "layout");
    revalidatePath("/fleet", "layout");
    revalidatePath("/people", "layout");
    revalidatePath("/dashboard");
    return { ok: true as const, expense };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to record expense" };
  }
}

export async function createReceiptAction(input: Omit<Receipt, "id" | "receiptNo">) {
  try {
    const receipt = await addReceipt(input);
    revalidatePath("/money", "layout");
    revalidatePath("/parties", "layout");
    revalidatePath("/dashboard");
    return { ok: true as const, receipt };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to record receipt" };
  }
}

export async function createPaymentAction(input: Omit<Payment, "id" | "paymentNo">) {
  try {
    const payment = await addPayment(input);
    revalidatePath("/money", "layout");
    revalidatePath("/parties", "layout");
    revalidatePath("/fleet/drivers");
    revalidatePath("/dashboard");
    return { ok: true as const, payment };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Failed to record payment" };
  }
}

/** The admin approves or rejects an expense a manager recorded from staff cash (checked in the data layer). */
export async function decideExpenseAction(id: string, decision: "approved" | "rejected", reason?: string) {
  try {
    await decideExpense(id, decision, reason);
    revalidatePath("/money", "layout");
    revalidatePath("/fleet", "layout");
    revalidatePath("/people", "layout");
    revalidatePath("/dashboard");
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save it." };
  }
}

/** Receipts, payments and expenses are changed by the owner and the office. */
const cannotEdit = async () => {
  const role = (await getCurrentUser()).role;
  return role !== "owner" && role !== "office";
};

const moneyProblem = (input: { amount: number; date: string }) =>
  !(Number.isFinite(input.amount) && input.amount > 0) ? "Enter the amount." : !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ? "Choose the date." : null;

export async function updateReceiptAction(id: string, input: Omit<Receipt, "id" | "receiptNo">) {
  if (await cannotEdit()) return { ok: false as const, error: "Only the owner and the office can change a receipt." };
  const problem = moneyProblem(input);
  if (problem) return { ok: false as const, error: problem };
  try {
    const receipt = await updateReceipt(id, input);
    revalidatePath("/money", "layout");
    revalidatePath("/parties", "layout");
    return { ok: true as const, receipt };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes" };
  }
}

export async function updatePaymentAction(id: string, input: Omit<Payment, "id" | "paymentNo">) {
  if (await cannotEdit()) return { ok: false as const, error: "Only the owner and the office can change a payment." };
  const problem = moneyProblem(input);
  if (problem) return { ok: false as const, error: problem };
  try {
    const payment = await updatePayment(id, input);
    revalidatePath("/money", "layout");
    revalidatePath("/parties", "layout");
    revalidatePath("/fleet/drivers");
    return { ok: true as const, payment };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes" };
  }
}

export async function updateExpenseAction(id: string, input: Omit<Expense, "id" | "expenseNo">) {
  if (await cannotEdit()) return { ok: false as const, error: "Only the owner and the office can change an expense." };
  const problem = moneyProblem(input) ?? (!input.description?.trim() ? "Say what it was for." : null);
  if (problem) return { ok: false as const, error: problem };
  try {
    const expense = await updateExpense(id, input);
    revalidatePath("/money", "layout");
    revalidatePath("/fleet", "layout");
    revalidatePath("/people", "layout");
    return { ok: true as const, expense };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Couldn't save the changes" };
  }
}

/** Deletes a receipt, payment or expense (owner only, checked in the data layer); ledgers, cash books and reports follow. */
export async function deleteMoneyRecordAction(type: "receipt" | "payment" | "expense", id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  try {
    const done = type === "receipt" ? await deleteReceipt(id) : type === "payment" ? await deletePayment(id) : await deleteExpense(id);
    if (!done) return { ok: false, problem: "It was already deleted." };
    revalidatePath("/money", "layout");
    revalidatePath("/parties", "layout");
    revalidatePath("/fleet", "layout");
    revalidatePath("/people", "layout");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return { ok: false, problem: err instanceof Error ? err.message : "Couldn't delete it." };
  }
}
