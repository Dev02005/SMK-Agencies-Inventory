"use server";

import { revalidatePath } from "next/cache";
import { addBanner, deleteBanner, setBannerShown, updateBanner } from "@/lib/data";

const MAX_IMAGE = 2_000_000;
const IMAGE_PREFIX = "data:image/jpeg;base64,";

/** A JPEG picture shrunk in the browser: the right prefix, not too big, and real JPEG bytes (FF D8 FF). */
function checkImage(image: unknown): string | null {
  if (typeof image !== "string" || !image.startsWith(IMAGE_PREFIX) || image.length > MAX_IMAGE) return null;
  const bytes = Buffer.from(image.slice(IMAGE_PREFIX.length), "base64");
  if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  return image;
}

/** Only a web address (https://) or one of the app's own pages, so a banner can never run anything. */
function checkLink(link: unknown): string | undefined | null {
  if (link === undefined || link === null || link === "") return undefined;
  if (typeof link !== "string") return null;
  const t = link.trim();
  if (!t) return undefined;
  if (t.length > 300) return null;
  if (/^\/(?!\/)[\w\-./?=&%#]*$/.test(t)) return t;
  try {
    const u = new URL(t);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const done = () => {
  revalidatePath("/customer-app", "layout");
  revalidatePath("/portal");
};

export async function addBannerAction(input: { image: string; title?: string; link?: string }) {
  const image = checkImage(input?.image);
  if (!image) return { ok: false as const, problem: "Choose a picture (JPG or PNG) of a smaller size." };
  const link = checkLink(input?.link);
  if (link === null) return { ok: false as const, problem: "The link must start with https:// (or be a page of this app, like /portal)." };
  const title = typeof input?.title === "string" ? input.title.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  const result = await addBanner({ image, title: title || undefined, link });
  if (result.ok) done();
  return result;
}

/** Changes a banner's title and link, and its picture when a new one is chosen. */
export async function updateBannerAction(id: string, input: { image?: string; title?: string; link?: string }) {
  const image = input?.image === undefined ? undefined : checkImage(input.image);
  if (image === null) return { ok: false as const, problem: "Choose a picture (JPG or PNG) of a smaller size." };
  const link = checkLink(input?.link);
  if (link === null) return { ok: false as const, problem: "The link must start with https:// (or be a page of this app, like /portal)." };
  const title = typeof input?.title === "string" ? input.title.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  const result = await updateBanner(String(id), { image, title: title || undefined, link });
  if (result.ok) done();
  return result;
}

export async function setBannerShownAction(id: string, shown: boolean) {
  const result = await setBannerShown(id, shown);
  if (result.ok) done();
  return result;
}

export async function deleteBannerAction(id: string) {
  const result = await deleteBanner(id);
  if (result.ok) done();
  return result;
}
