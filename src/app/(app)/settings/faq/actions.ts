"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/data";
import { FAQ_TAG, writeFaqFile } from "@/lib/data/faq-about";
import { saving } from "@/lib/data/store";
import { DEFAULT_FAQ_ITEMS, type FaqItem } from "@/lib/faq-about-types";

export type FaqActionResult = { ok: true; items: FaqItem[] } | { ok: false; problem: string };

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";

export async function saveFaqsAction(rawItems: FaqItem[]): Promise<FaqActionResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false, problem: "Only the owner and office can update FAQs." };
  }

  const normalized: FaqItem[] = [];
  for (let i = 0; i < (rawItems?.length ?? 0); i++) {
    const item = rawItems[i];
    const question = clean(item?.question, 220);
    const answer = typeof item?.answer === "string" ? item.answer.trim().slice(0, 1500) : "";
    if (!question || !answer) {
      return { ok: false, problem: `Question #${i + 1} needs both a question and an answer.` };
    }
    normalized.push({
      id: clean(item?.id, 60) || `faq-${Date.now()}-${i + 1}`,
      question,
      answer,
      category: clean(item?.category, 60) || "Orders & Pricing",
      shownInPortal: Boolean(item?.shownInPortal ?? true),
    });
  }

  await saving(() => {
    writeFaqFile(normalized);
  });

  updateTag(FAQ_TAG);
  revalidatePath("/settings/faq");
  revalidatePath("/portal");
  revalidatePath("/customer-app/preview");
  return { ok: true, items: normalized };
}

export async function resetFaqsAction(): Promise<FaqActionResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false, problem: "Only the owner and office can reset FAQs." };
  }
  await saving(() => {
    writeFaqFile(DEFAULT_FAQ_ITEMS);
  });
  updateTag(FAQ_TAG);
  revalidatePath("/settings/faq");
  revalidatePath("/portal");
  revalidatePath("/customer-app/preview");
  return { ok: true, items: DEFAULT_FAQ_ITEMS };
}
