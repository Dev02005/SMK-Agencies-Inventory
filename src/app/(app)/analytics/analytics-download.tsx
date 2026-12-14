"use client";

import { Download, FileImage, FileSpreadsheet, FileText, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useToast } from "@/components/ui/toast";
import { asFile, downloadFile, type FileKind } from "@/lib/export/save";
import type { TableData } from "@/lib/export/table";

/**
 * Download the Analytics page as it is shown: a PDF or a picture of the board (cards and charts, in the views
 * picked), or an Excel file with the same figures as sheets.
 */
export function AnalyticsDownload({
  target,
  subtitle,
  tables,
}: {
  target: RefObject<HTMLElement | null>;
  /** The period shown, e.g. "Dec 2026". */
  subtitle: string;
  tables: () => TableData[];
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<FileKind | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);

  async function make(kind: FileKind) {
    if (!target.current) return;
    // The firm's name, as the app's other downloads take it (set on the page's <main>).
    const firmName = document.getElementById("main")?.dataset.firm || "SKA";
    const title = `${firmName} · Analytics`;
    const name = `${firmName} Analytics ${subtitle}`.replace(/[\\/:*?"<>|]+/g, " ").trim();
    setBusy(kind);
    try {
      let blob: Blob;
      if (kind === "xlsx") {
        const { excelFile } = await import("@/lib/export/excel");
        blob = await excelFile({ firmName, shortName: firmName, title: "Analytics", subtitle, tables: tables() });
      } else {
        const snap = await import("@/lib/export/snapshot");
        blob = kind === "pdf" ? await snap.snapshotPdf(target.current, title, subtitle) : await snap.snapshotPicture(target.current, title, subtitle);
      }
      const file = asFile(blob, name, kind);
      downloadFile(file);
      toast(`${file.name} downloaded`);
      setOpen(false);
    } catch {
      toast("Could not make the file. Try again.", "error");
    } finally {
      setBusy(null);
    }
  }

  const options: { kind: FileKind; label: string; hint: string; Icon: typeof FileText }[] = [
    { kind: "pdf", label: "PDF", hint: "The page as shown, on A4 pages", Icon: FileText },
    { kind: "jpg", label: "Picture (JPG)", hint: "The page as shown, one picture", Icon: FileImage },
    { kind: "xlsx", label: "Excel", hint: "The same figures as sheets", Icon: FileSpreadsheet },
  ];

  return (
    <div ref={box} className="relative" data-export-skip>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={busy !== null}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-divider bg-card px-3.5 text-[14px] font-medium text-ink transition-colors hover:border-ink-tertiary disabled:opacity-60"
      >
        {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <Download size={16} strokeWidth={2} aria-hidden />}
        {busy ? "Making…" : "Download"}
      </button>
      {open && (
        <div role="menu" aria-label="Download Analytics" className="absolute right-0 top-11 z-40 w-64 rounded-2xl border border-hairline bg-card p-1.5 shadow-raised">
          {options.map(({ kind, label, hint, Icon }) => (
            <button
              key={kind}
              type="button"
              role="menuitem"
              onClick={() => void make(kind)}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-card-subtle"
            >
              <Icon size={18} strokeWidth={1.9} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              <span>
                <span className="block text-[15px] text-ink">{label}</span>
                <span className="block text-[12.5px] text-ink-secondary">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
