"use server";

import { updateTag } from "next/cache";
import { getBankAccounts, getCurrentUser } from "@/lib/data";
import { FIRMS_TAG, readFirmsFile, writeFirmsFile } from "@/lib/data/firms";
import { saving } from "@/lib/data/store";

/** `logo`: a new picture (image data URL), null to take it off, undefined to keep it. */
export type FirmInput = { id?: string; name: string; gstin: string; phone: string; address: string; primary: boolean; quoteBankId?: string; logo?: string | null };
export type SaveFirmResult = { ok: true } | { ok: false; problem: string };

// State code, PAN (5 letters, 4 digits, a letter), entity number, Z, check character: 37ABCDE1234F1Z5.
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** A logo shrunk in the browser: a PNG, JPEG or WebP data URL whose bytes really are one, under about 900 KB. */
function checkLogo(value: string): string | undefined {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!m || value.length > 1_200_000) return undefined;
  const b = Buffer.from(m[2], "base64");
  const ok =
    (m[1] === "png" && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) ||
    (m[1] === "jpeg" && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ||
    (m[1] === "webp" && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP");
  return ok ? value : undefined;
}

/**
 * Saves a firm (a new one when there is no id). Ticking Primary makes it the firm sales are billed from and unticks
 * the others; the primary firm stays primary until another firm is ticked, so there is always exactly one.
 */
export async function saveFirm(input: FirmInput): Promise<SaveFirmResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can change firm details." };

  const name = text(input?.name);
  const gstin = text(input?.gstin).toUpperCase();
  const phone = text(input?.phone).replace(/\D/g, "");
  const address = text(input?.address);
  if (!name) return { ok: false, problem: "Enter the firm name." };
  if (name.length > 120 || address.length > 300) return { ok: false, problem: "That is too long for a firm name or address." };
  if (gstin && !GSTIN.test(gstin)) return { ok: false, problem: "That GSTIN doesn't look right. It has 15 letters and numbers, like 37ABCDE1234F1Z5." };
  if (phone && phone.length !== 10) return { ok: false, problem: "Enter a 10-digit phone number." };

  const businessBankIds = new Set((await getBankAccounts("business")).map((a) => a.id));
  const checkedLogo = typeof input?.logo === "string" ? checkLogo(input.logo) : undefined;
  if (typeof input?.logo === "string" && !checkedLogo) return { ok: false, problem: "Choose a smaller logo picture (PNG, JPG or WebP)." };
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "firm";
  const result = await saving((): SaveFirmResult => {
    const firms = readFirmsFile();
    const existing = input.id ? firms.find((f) => f.id === input.id) : undefined;
    if (input.id && !existing) return { ok: false, problem: "That firm is no longer there. Reload the page." };
    if (firms.some((f) => f.id !== existing?.id && f.name.toLowerCase() === name.toLowerCase())) return { ok: false, problem: "There is already a firm with that name." };

    let id = existing?.id ?? `firm-${slug}`;
    for (let n = 2; !existing && firms.some((f) => f.id === id); n++) id = `firm-${slug}-${n}`;

    // The bank printed on this firm's quotations: one of the business accounts (never a personal one), or none.
    const quoteBankId = typeof input?.quoteBankId === "string" && input.quoteBankId.trim() ? input.quoteBankId.trim() : undefined;
    if (quoteBankId && !businessBankIds.has(quoteBankId)) return { ok: false, problem: "Pick one of the business bank accounts for quotations." };
    // The logo: kept unless a new one comes (or null takes it off); a new one gets a new version so every page shows it.
    const logo = input?.logo === null ? undefined : checkedLogo;
    const logoVersion = input?.logo === null ? undefined : logo ? Date.now().toString(36) : existing?.logoVersion;
    const firm = {
      id, name, gstin, phone, address,
      primary: Boolean(input.primary) || Boolean(existing?.primary),
      ...(quoteBankId ? { quoteBankId } : {}),
      ...(logo ? { logo } : {}),
      ...(logoVersion ? { logoVersion } : {}),
    };
    let next = existing ? firms.map((f) => (f.id === id ? firm : f)) : [...firms, firm];
    if (firm.primary) next = next.map((f) => ({ ...f, primary: f.id === id }));

    writeFirmsFile(next);
    return { ok: true };
  });
  if (result.ok) updateTag(FIRMS_TAG);
  return result;
}

/** Deletes a firm; the primary firm (sales are billed from it) can't be, so make another firm primary first. */
export async function removeFirm(id: string): Promise<SaveFirmResult> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can delete firms." };
  const result = await saving((): SaveFirmResult => {
    const firms = readFirmsFile();
    const firm = firms.find((f) => f.id === id);
    if (!firm) return { ok: false, problem: "That firm is no longer there. Reload the page." };
    if (firm.primary) return { ok: false, problem: "This is the primary firm. Tick another firm as primary first." };
    writeFirmsFile(firms.filter((f) => f.id !== id));
    return { ok: true };
  });
  if (result.ok) updateTag(FIRMS_TAG);
  return result;
}
