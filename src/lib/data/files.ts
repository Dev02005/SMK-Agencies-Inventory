import "server-only";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Attachment } from "./types";

/**
 * Uploaded files (documents, and papers attached to insurance, warranties and chits), kept apart from the records so
 * they are read only when opened.
 *
 * - On a computer: local-data/files/<id> (the bytes) and <id>.json (name, type, size). local-data/ is never in git.
 * - Online (SKA_DATA_SECRET set): the locked table ska_files in Supabase (supabase/migrations/20261220000000_files.sql),
 *   through its three functions, with the same data key as the records.
 */

export type { Attachment };

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
/** What can be uploaded: photos and PDFs. */
export const FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

const folder = join(process.cwd(), "local-data", "files");
const ID_RE = /^f-[a-z0-9-]{6,60}$/;

const online = (() => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const secret = process.env.SKA_DATA_SECRET?.trim();
  return url && key && secret ? { url, key, secret } : undefined;
})();

async function call(fn: "ska_file_put" | "ska_file_get" | "ska_file_delete", args: Record<string, unknown>): Promise<unknown> {
  const { url, key, secret } = online!;
  const response = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ p_key: secret, ...args }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 200);
    // The table isn't there until the migration is run in Supabase.
    if (response.status === 404 || /ska_file_/.test(body)) throw new Error("File storage isn't set up yet: run supabase/migrations/20261220000000_files.sql in Supabase once.");
    throw new Error(`The files database didn't answer (${response.status}): ${body}`);
  }
  return response.json();
}

export const isFileId = (id: unknown): id is string => typeof id === "string" && ID_RE.test(id);

/** Saves an uploaded file; returns what the record keeps. */
export async function putFile(name: string, type: string, bytes: Buffer): Promise<Attachment> {
  const id = `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const meta: Attachment = { id, name: name.slice(0, 200) || "file", type, size: bytes.length };
  if (online) {
    await call("ska_file_put", { p_id: id, p_name: meta.name, p_type: type, p_size: meta.size, p_data: bytes.toString("base64") });
  } else {
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, id), bytes);
    writeFileSync(join(folder, `${id}.json`), JSON.stringify(meta));
  }
  return meta;
}

/** A stored file with its bytes, or undefined when there is none. */
export async function getFile(id: string): Promise<(Attachment & { bytes: Buffer }) | undefined> {
  if (!isFileId(id)) return undefined;
  if (online) {
    const rows = (await call("ska_file_get", { p_id: id })) as { name: string; type: string; size: number; data: string }[];
    const row = rows[0];
    return row ? { id, name: row.name, type: row.type, size: row.size, bytes: Buffer.from(row.data, "base64") } : undefined;
  }
  try {
    const meta = JSON.parse(readFileSync(join(folder, `${id}.json`), "utf8")) as Attachment;
    return { ...meta, id, bytes: readFileSync(join(folder, id)) };
  } catch {
    return undefined;
  }
}

/** Deletes files no record keeps any more. Never throws: a file left behind only takes space. */
export async function deleteFiles(ids: string[]): Promise<void> {
  const valid = ids.filter(isFileId);
  if (valid.length === 0) return;
  try {
    if (online) await call("ska_file_delete", { p_ids: valid });
    else for (const id of valid) for (const f of [id, `${id}.json`]) rmSync(join(folder, f), { force: true });
  } catch {
    // Left behind; harmless.
  }
}

/** Keeps only well-formed attachments from a form (at most `max`). */
export function cleanAttachments(raw: unknown, max = 10): Attachment[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a): a is Attachment => Boolean(a) && isFileId(a.id) && typeof a.name === "string" && typeof a.type === "string" && typeof a.size === "number")
    .slice(0, max)
    .map((a) => ({ id: a.id, name: a.name.slice(0, 200), type: a.type.slice(0, 100), size: a.size }));
}

/** Files a record had before that it no longer keeps: to delete after the save. */
export function droppedFiles(before: Attachment[] | undefined, after: Attachment[] | undefined): string[] {
  const kept = new Set((after ?? []).map((a) => a.id));
  return (before ?? []).map((a) => a.id).filter((id) => !kept.has(id));
}
