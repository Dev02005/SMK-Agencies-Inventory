import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { readRecord, syncRecords, writeRecord } from "./store";

/**
 * The app's own name (Settings › App name), apart from the firm's: it heads the sign-in page and the sidebar and
 * names the browser tab, the installed app and the share preview. Bills, quotations, statements and messages keep
 * the firm's name, and renaming the firm never renames the app. Until one is saved the app keeps its own default name.
 */
const FILE = "app-name.json";
export const APP_NAME_TAG = "app-name";

export type AppName = {
  /** The full name: "Sri Kameswari Agencies". */
  name: string;
  /** The short one, after page titles and under the installed icon: "SKA". */
  shortName: string;
  /** What is saved, empty where nothing is (then the defaults below are used). */
  saved: { name: string; shortName: string };
};

export const DEFAULT_APP_NAME = "Sri Kameswari Agencies";
export const DEFAULT_SHORT_NAME = "SKA";

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The saved names, as stored; empty strings where none is saved. Call inside saving() before writing. */
export function readAppNameFile() {
  const data = readRecord(FILE) as { name?: unknown; shortName?: unknown } | undefined;
  return { name: text(data?.name), shortName: text(data?.shortName) };
}

/** Call it only inside saving() (store.ts). */
export function writeAppNameFile(names: { name: string; shortName: string }) {
  writeRecord(FILE, { about: "The app's own name, saved from Settings > App name. Bills and statements keep the firm's name.", ...names });
}

/** Cached (the sign-in page, icon and share image are built ahead); a save refreshes it at once. */
export async function loadAppName(): Promise<AppName> {
  "use cache";
  cacheLife("hours");
  cacheTag(APP_NAME_TAG);
  await syncRecords();
  const saved = readAppNameFile();
  return { name: saved.name || DEFAULT_APP_NAME, shortName: saved.shortName || DEFAULT_SHORT_NAME, saved };
}
