"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/data";
import { ABOUT_TAG, writeAboutUsFile } from "@/lib/data/faq-about";
import { saving } from "@/lib/data/store";
import { DEFAULT_ABOUT_US, type AboutUsContent } from "@/lib/faq-about-types";

export type AboutActionResult = { ok: true; content: AboutUsContent } | { ok: false; problem: string };

const cleanLine = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";

const cleanMulti = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

export async function saveAboutUsAction(input: AboutUsContent): Promise<AboutActionResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false, problem: "Only the owner and office can update About us." };
  }

  const headline = cleanLine(input?.headline, 140);
  const summary = cleanMulti(input?.summary, 400);
  if (!headline || !summary) {
    return { ok: false, problem: "Please enter both a headline and a short summary." };
  }

  const highlights = Array.isArray(input?.highlights)
    ? input.highlights
        .map((h) => cleanLine(h, 120))
        .filter((h) => h.length > 0)
        .slice(0, 12)
    : [];

  const content: AboutUsContent = {
    headline,
    summary,
    story: cleanMulti(input?.story, 1600) || DEFAULT_ABOUT_US.story,
    mission: cleanMulti(input?.mission, 600) || DEFAULT_ABOUT_US.mission,
    established: cleanLine(input?.established, 120) || DEFAULT_ABOUT_US.established,
    serviceArea: cleanLine(input?.serviceArea, 180) || DEFAULT_ABOUT_US.serviceArea,
    supportHours: cleanLine(input?.supportHours, 120) || DEFAULT_ABOUT_US.supportHours,
    highlights,
  };

  await saving(() => {
    writeAboutUsFile(content);
  });

  updateTag(ABOUT_TAG);
  revalidatePath("/settings/about");
  revalidatePath("/portal");
  revalidatePath("/customer-app/preview");
  return { ok: true, content };
}

export async function resetAboutUsAction(): Promise<AboutActionResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false, problem: "Only the owner and office can reset About us." };
  }

  await saving(() => {
    writeAboutUsFile(DEFAULT_ABOUT_US);
  });

  updateTag(ABOUT_TAG);
  revalidatePath("/settings/about");
  revalidatePath("/portal");
  revalidatePath("/customer-app/preview");
  return { ok: true, content: DEFAULT_ABOUT_US };
}
