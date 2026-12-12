"use server";

import { revalidatePath } from "next/cache";
import {
  addQuotation,
  deleteQuotation,
  getCurrentUser,
  markQuotationSentOnWhatsApp,
  setQuotationInPortal,
  updateQuotation,
  type QuotationInput,
} from "@/lib/data";

/** Quotations are for the owner, the office and sales staff (the same people who can open the screen). */
async function allowed() {
  const user = await getCurrentUser();
  return user.role === "owner" || user.role === "office" || user.role === "field";
}

const failed = (err: unknown, fallback: string) => ({ ok: false as const, error: err instanceof Error ? err.message : fallback });

function refresh(id?: string) {
  revalidatePath("/quotations");
  if (id) revalidatePath(`/quotations/${id}`);
  revalidatePath("/portal");
}

/** Deletes a quotation; the owner and the office only. */
export async function deleteQuotationAction(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can delete quotations." };
  const problem = await deleteQuotation(String(id));
  if (problem) return { ok: false, problem };
  refresh();
  return { ok: true };
}

export async function createQuotationAction(input: QuotationInput) {
  if (!(await allowed())) return { ok: false as const, error: "Only the owner, office and sales staff can write quotations." };
  try {
    const quotation = await addQuotation(input);
    refresh();
    return { ok: true as const, quotation };
  } catch (err) {
    return failed(err, "Failed to save quotation");
  }
}

export async function updateQuotationAction(id: string, input: QuotationInput) {
  if (!(await allowed())) return { ok: false as const, error: "Only the owner, office and sales staff can change quotations." };
  try {
    const quotation = await updateQuotation(id, input);
    refresh(id);
    return { ok: true as const, quotation };
  } catch (err) {
    return failed(err, "Failed to save quotation");
  }
}

/** Called once the PDF has gone to WhatsApp (or been handed to the share sheet). Sending is the owner's call alone. */
export async function quotationSentOnWhatsAppAction(id: string) {
  const user = await getCurrentUser();
  if (user.role !== "owner") return { ok: false as const, error: "Only the owner can send a quotation. Others can save it as a draft for the owner to send." };
  try {
    await markQuotationSentOnWhatsApp(id);
    refresh(id);
    return { ok: true as const };
  } catch (err) {
    return failed(err, "Couldn't mark it as sent");
  }
}

/** Putting it in the client's portal account is also sending it to them; the owner's call alone. */
export async function quotationInPortalAction(id: string, show: boolean) {
  const user = await getCurrentUser();
  if (user.role !== "owner") return { ok: false as const, error: "Only the owner can share a quotation with the client." };
  try {
    await setQuotationInPortal(id, show);
    refresh(id);
    return { ok: true as const };
  } catch (err) {
    return failed(err, "Couldn't change it");
  }
}
