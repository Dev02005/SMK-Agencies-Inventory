import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  DEFAULT_ABOUT_US,
  DEFAULT_FAQ_ITEMS,
  type AboutUsContent,
  type FaqItem,
} from "@/lib/faq-about-types";
import { readRecord, syncRecords, writeRecord } from "./store";

const FAQ_FILE = "faq.json";
const ABOUT_FILE = "about-us.json";

export const FAQ_TAG = "settings-faq";
export const ABOUT_TAG = "settings-about";

const cleanStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function normalizeFaqItem(raw: unknown, idx: number): FaqItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const question = cleanStr(r.question);
  const answer = cleanStr(r.answer);
  if (!question || !answer) return null;
  return {
    id: cleanStr(r.id) || `faq-${idx + 1}`,
    question,
    answer,
    category: cleanStr(r.category) || "Orders & Pricing",
    shownInPortal: typeof r.shownInPortal === "boolean" ? r.shownInPortal : true,
  };
}

/** Reads raw FAQs inside `saving()` or cache loaders; falls back to built-in defaults if never saved. */
export function readFaqFile(): FaqItem[] {
  const data = readRecord(FAQ_FILE) as { items?: unknown; customized?: unknown } | undefined;
  if (!data) return DEFAULT_FAQ_ITEMS;
  if (Array.isArray(data.items)) {
    const parsed = data.items.map(normalizeFaqItem).filter((x): x is FaqItem => Boolean(x));
    return data.customized ? parsed : parsed.length > 0 ? parsed : DEFAULT_FAQ_ITEMS;
  }
  return DEFAULT_FAQ_ITEMS;
}

/** Call inside `saving()` only. */
export function writeFaqFile(items: FaqItem[]) {
  writeRecord(FAQ_FILE, {
    about: "Frequently asked questions managed in Settings > FAQ and optionally surfaced on the Customer App.",
    customized: true,
    items,
  });
}

/** Reads raw About Us settings; merges missing fields with defaults. */
export function readAboutUsFile(): AboutUsContent {
  const data = (readRecord(ABOUT_FILE) ?? {}) as Record<string, unknown>;
  const highlights = Array.isArray(data.highlights)
    ? data.highlights.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim())
    : [];
  return {
    headline: cleanStr(data.headline) || DEFAULT_ABOUT_US.headline,
    summary: cleanStr(data.summary) || DEFAULT_ABOUT_US.summary,
    story: cleanStr(data.story) || DEFAULT_ABOUT_US.story,
    mission: cleanStr(data.mission) || DEFAULT_ABOUT_US.mission,
    established: cleanStr(data.established) || DEFAULT_ABOUT_US.established,
    serviceArea: cleanStr(data.serviceArea) || DEFAULT_ABOUT_US.serviceArea,
    supportHours: cleanStr(data.supportHours) || DEFAULT_ABOUT_US.supportHours,
    highlights: typeof data.customized === "boolean" && data.customized ? highlights : DEFAULT_ABOUT_US.highlights,
  };
}

/** Call inside `saving()` only. */
export function writeAboutUsFile(content: AboutUsContent) {
  writeRecord(ABOUT_FILE, {
    about: "Company overview, story, highlights, and service coverage managed in Settings > About us.",
    customized: true,
    ...content,
  });
}

export async function loadFaqs(): Promise<FaqItem[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(FAQ_TAG);
  await syncRecords();
  return readFaqFile();
}

export async function loadAboutUs(): Promise<AboutUsContent> {
  "use cache";
  cacheLife("hours");
  cacheTag(ABOUT_TAG);
  await syncRecords();
  return readAboutUsFile();
}
