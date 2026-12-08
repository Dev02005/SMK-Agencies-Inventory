"use server";

import { updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/data";
import { APP_NAME_TAG, writeAppNameFile } from "@/lib/data/app-name";
import { saving } from "@/lib/data/store";

export type AppNameResult = { ok: true } | { ok: false; problem: string };

const text = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

/** Saves the app's name and short name. Left empty, each goes back to its default (Sri Kameswari Agencies, SKA). */
export async function saveAppName(input: { name: string; shortName: string }): Promise<AppNameResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can change the app name." };
  const name = text(input?.name);
  const shortName = text(input?.shortName);
  if (name.length > 60) return { ok: false, problem: "Keep the app name to 60 letters or fewer." };
  if (shortName.length > 12) return { ok: false, problem: "Keep the short name to 12 letters or fewer, so it fits under the app icon." };
  await saving(() => writeAppNameFile({ name, shortName }));
  updateTag(APP_NAME_TAG);
  return { ok: true };
}
