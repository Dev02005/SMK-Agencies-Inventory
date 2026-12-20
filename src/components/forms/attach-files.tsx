"use client";

import { FileText, ImageIcon, Paperclip, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Attachment } from "@/lib/data/types";
import { fileHref } from "@/lib/file-links";
import { confirmRemove } from "@/lib/confirm";

const MAX_BYTES = 4 * 1024 * 1024;
/** Photos bigger than this are shrunk before upload (a phone photo is often 3 to 8 MB). */
const SHRINK_OVER = 1.5 * 1024 * 1024;


const sizeText = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** A big photo redrawn at most 2000 px on its long side, as JPEG; anything else as it is. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= SHRINK_OVER || file.type === "image/heic" || file.type === "image/heif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/** Uploads one file to /api/files; the attachment to keep, or a problem to show. */
async function upload(file: File): Promise<{ ok: true; file: Attachment } | { ok: false; problem: string }> {
  const small = await shrink(file);
  if (small.size > MAX_BYTES) return { ok: false, problem: `${file.name} is over 4 MB. Choose a smaller file.` };
  const body = new FormData();
  body.append("file", small);
  try {
    const response = await fetch("/api/files", { method: "POST", body });
    const result = (await response.json().catch(() => null)) as { ok: boolean; file?: Attachment; problem?: string } | null;
    if (result?.ok && result.file) return { ok: true, file: result.file };
    return { ok: false, problem: result?.problem ?? "Couldn't upload the file." };
  } catch {
    return { ok: false, problem: "Couldn't upload the file. Check the connection." };
  }
}

/**
 * Optional documents on a form (insurance, warranty, chit, or a Documents entry): a PDF or photo each, opened with a
 * tap, taken off with ×. Files go up as soon as they are chosen; the form saves the list with the record.
 */
export function AttachFiles({
  label = "Documents",
  hint = "Optional: a PDF or photo, up to 4 MB each",
  value,
  onChange,
  max = 10,
}: {
  label?: string;
  hint?: string;
  value: Attachment[];
  onChange: (files: Attachment[]) => void;
  max?: number;
}) {
  const id = useId();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);

  async function add(list: FileList | null) {
    const chosen = [...(list ?? [])].slice(0, Math.max(0, max - value.length));
    if (input.current) input.current.value = "";
    if (chosen.length === 0) return;
    setBusy((n) => n + chosen.length);
    let next = value;
    for (const f of chosen) {
      const result = await upload(f);
      setBusy((n) => n - 1);
      if (!result.ok) {
        toast(result.problem, "error");
        continue;
      }
      next = max === 1 ? [result.file] : [...next, result.file];
      onChange(next);
    }
  }

  return (
    <div>
      <p className="text-[15px] font-medium text-ink">{label}</p>
      {hint && <p className="mt-0.5 text-[13px] text-ink-secondary">{hint}</p>}
      {value.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {value.map((f) => {
            const Icon = f.type.startsWith("image/") ? ImageIcon : FileText;
            return (
              <li key={f.id} className="flex items-center gap-2 rounded-xl border border-hairline bg-card px-3 py-2">
                <Icon size={16} strokeWidth={1.8} className="shrink-0 text-ink-tertiary" aria-hidden />
                <a href={fileHref(f.id)} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-[14px] text-link hover:underline">
                  {f.name}
                </a>
                <span className="shrink-0 text-[12px] text-ink-tertiary">{sizeText(f.size)}</span>
                <button
                  type="button"
                  aria-label={`Take off ${f.name}`}
                  onClick={() => confirmRemove(f.name) && onChange(value.filter((x) => x.id !== f.id))}
                  className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-ink-secondary hover:bg-hairline"
                >
                  <X size={15} strokeWidth={2} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {value.length < max && (
        <label
          htmlFor={`${id}-file`}
          className={cn(
            "mt-2 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-dashed border-hairline px-4 text-[14px] font-medium text-accent hover:bg-accent-soft",
            busy > 0 && "pointer-events-none opacity-60",
          )}
        >
          <Paperclip size={16} strokeWidth={2} aria-hidden />
          {busy > 0 ? "Uploading…" : max === 1 && value.length === 0 ? "Choose file" : "Add document"}
          <input
            ref={input}
            id={`${id}-file`}
            type="file"
            accept="application/pdf,image/*"
            multiple={max > 1}
            className="sr-only"
            onChange={(e) => void add(e.target.files)}
          />
        </label>
      )}
    </div>
  );
}

/** Small links to a record's files, for lists and cards. */
export function FileLinks({ files }: { files?: Attachment[] }) {
  if (!files?.length) return null;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {files.map((f) => (
        <a key={f.id} href={fileHref(f.id)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex max-w-[220px] items-center gap-1 text-[13px] text-link hover:underline">
          <Paperclip size={13} strokeWidth={2} className="shrink-0" aria-hidden />
          <span className="truncate">{f.name}</span>
        </a>
      ))}
    </span>
  );
}
