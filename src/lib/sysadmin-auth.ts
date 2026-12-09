import "server-only";
import { readRecord, saving, syncRecords, writeRecord } from "@/lib/data/store";
import { DEFAULT_CODE, isCode } from "@/lib/password-rules";
import { hashMatches, hashSecret } from "@/lib/passwords";

/**
 * System Admin credentials stored in `sysadmin.json` (`ska_records` online or `local-data/` offline).
 * Starts with username `sysadmin` and 6-digit PIN `000000`; once changed inside `/sysadmin`, only the
 * salted scrypt hash works. Completely separate from staff and owner accounts.
 */
const FILE = "sysadmin.json";
export const DEFAULT_SYSADMIN_ID = "sysadmin";

type SysAdminDoc = {
  username?: unknown;
  pinHash?: unknown;
  updatedAt?: unknown;
};

function readSysAdminDoc(): { username: string; pinHash?: string; updatedAt?: string } {
  const raw = (readRecord(FILE) ?? {}) as SysAdminDoc;
  const username = typeof raw.username === "string" && raw.username.trim().length >= 3 ? raw.username.trim() : DEFAULT_SYSADMIN_ID;
  const pinHash = typeof raw.pinHash === "string" && raw.pinHash.includes(":") ? raw.pinHash : undefined;
  const updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : undefined;
  return { username, pinHash, updatedAt };
}

export async function getSysAdminMeta(): Promise<{ username: string; usingDefaultPin: boolean; updatedAt?: string }> {
  await syncRecords();
  const doc = readSysAdminDoc();
  return {
    username: doc.username,
    usingDefaultPin: doc.pinHash === undefined,
    updatedAt: doc.updatedAt,
  };
}

function pinMatchesDoc(doc: { pinHash?: string }, pin: string): boolean {
  if (!isCode(pin)) return false;
  if (doc.pinHash) return hashMatches(pin, doc.pinHash);
  return pin === DEFAULT_CODE;
}

/** Verifies Sys Admin ID and 6-digit PIN (`000000` until changed). */
export async function verifySysAdminLogin(usernameInput: string, pinInput: string): Promise<{ username: string } | null> {
  await syncRecords();
  const doc = readSysAdminDoc();
  const cleanUser = typeof usernameInput === "string" ? usernameInput.trim().toLowerCase() : "";
  if (!cleanUser || cleanUser !== doc.username.toLowerCase()) return null;
  return pinMatchesDoc(doc, pinInput) ? { username: doc.username } : null;
}

/** Updates Sys Admin ID and/or 6-digit PIN after verifying the current 6-digit PIN. */
export async function updateSysAdminCredentials(input: {
  currentPin: string;
  username?: string;
  newPin?: string;
}): Promise<{ ok: true; username: string; usingDefaultPin: boolean } | { ok: false; problem: string }> {
  return saving(() => {
    const doc = readSysAdminDoc();
    if (!pinMatchesDoc(doc, input.currentPin)) {
      return { ok: false as const, problem: "Current 6-digit PIN does not match." };
    }

    const nextUsername = typeof input.username === "string" ? input.username.trim().replace(/\s+/g, "") : doc.username;
    if (nextUsername.length < 3 || nextUsername.length > 32 || !/^[a-z0-9._-]+$/i.test(nextUsername)) {
      return { ok: false as const, problem: "Use 3 to 32 letters, digits, dots, underscores, or hyphens for the Sys Admin ID." };
    }

    let nextPinHash = doc.pinHash;
    if (input.newPin !== undefined && input.newPin !== "") {
      if (!isCode(input.newPin)) {
        return { ok: false as const, problem: "New PIN must be exactly 6 digits." };
      }
      if (input.newPin === DEFAULT_CODE) {
        return { ok: false as const, problem: "Choose a unique 6-digit PIN other than 000000." };
      }
      nextPinHash = hashSecret(input.newPin);
    }

    writeRecord(FILE, {
      about: "Hidden System Admin login ID and salted scrypt hash of their 6-digit PIN. Delete this record to reset PIN to 000000.",
      username: nextUsername,
      ...(nextPinHash ? { pinHash: nextPinHash } : {}),
      updatedAt: new Date().toISOString(),
    });
    return { ok: true as const, username: nextUsername, usingDefaultPin: nextPinHash === undefined };
  });
}
