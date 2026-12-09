"use client";

import { DatabaseBackup, Download, HardDriveDownload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { BackupCounts, BackupOverview, BackupSummary } from "@/lib/data";
import { downloadFile } from "@/lib/export/save";
import { createBackupAction } from "./actions";

const countChips: { key: keyof BackupCounts; label: string }[] = [
  { key: "parties", label: "parties" },
  { key: "sales", label: "sales" },
  { key: "purchases", label: "purchases" },
  { key: "lorries", label: "lorries" },
  { key: "orders", label: "orders" },
  { key: "receipts", label: "receipts" },
  { key: "payments", label: "payments" },
  { key: "products", label: "products" },
  { key: "staff", label: "staff" },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTimeIST(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function parseFilename(header: string | null, fallback: string): string {
  const match = header?.match(/filename="([^"]+)"/);
  return match?.[1] ?? fallback;
}

/** Two-option database backup panel: save a snapshot in the database, or download from the database. */
export function BackupPanel({ initial }: { initial: BackupOverview }) {
  const noteId = useId();
  const router = useRouter();
  const toast = useToast();

  const [saved, setSaved] = useState<BackupSummary[]>(initial.saved);
  const [note, setNote] = useState("");
  const [creating, startCreate] = useTransition();
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const sourceLabel = initial.source === "supabase" ? "Supabase database" : "Local store";
  const latestSaved = saved[0];

  function handleCreateBackup() {
    startCreate(async () => {
      const res = await createBackupAction(note);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setSaved((prev) => [res.backup, ...prev.filter((b) => b.id !== res.backup.id)].slice(0, 5));
      setNote("");
      toast("Backup saved in the database");
      router.refresh();
    });
  }

  async function handleDownload(savedId?: string) {
    const key = savedId ?? "live";
    setDownloadingKey(key);
    try {
      const url = savedId
        ? `/api/settings/backups/download?id=${encodeURIComponent(savedId)}`
        : "/api/settings/backups/download";
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        toast(body?.error ?? "Could not download backup from database.", "error");
        return;
      }
      const blob = await response.blob();
      const filename = parseFilename(response.headers.get("content-disposition"), `ska-backup-${key}.json`);
      downloadFile(new File([blob], filename, { type: "application/json" }));
      toast(savedId ? "Saved backup downloaded" : "Live database backup downloaded");
    } catch {
      toast("Could not reach the server to download the backup.", "error");
    } finally {
      setDownloadingKey(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <SectionCard
          title="Back up to database"
          icon={DatabaseBackup}
          iconTone="sky"
          action={<Chip tone="good">{sourceLabel}</Chip>}
        >
          <p className="text-[14px] leading-relaxed text-ink-secondary">
            Save a snapshot of all current records ({initial.live.recordCount} lists · {formatBytes(initial.live.sizeBytes)}) inside the database so a copy stays stored online.
          </p>
          <div className="mt-4 space-y-3">
            <Field label="Backup note (optional)" htmlFor={noteId}>
              <input
                id={noteId}
                className={inputClass}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={80}
                placeholder="e.g. Monthly closing, before stock update"
              />
            </Field>
            <Button
              type="button"
              icon={DatabaseBackup}
              loading={creating}
              disabled={downloadingKey !== null}
              onClick={handleCreateBackup}
              className="w-full"
            >
              {creating ? "Saving backup…" : "Create backup in database"}
            </Button>
          </div>
        </SectionCard>

        <SectionCard
          title="Download from database"
          icon={HardDriveDownload}
          iconTone="good"
          action={<Chip>.json</Chip>}
        >
          <p className="text-[14px] leading-relaxed text-ink-secondary">
            Download a complete backup file from the database to your computer or phone for safekeeping.
          </p>
          <div className="mt-4 space-y-2.5">
            {latestSaved ? (
              <>
                <Button
                  type="button"
                  icon={Download}
                  loading={downloadingKey === latestSaved.id}
                  disabled={creating || (downloadingKey !== null && downloadingKey !== latestSaved.id)}
                  onClick={() => handleDownload(latestSaved.id)}
                  className="w-full"
                >
                  {downloadingKey === latestSaved.id ? "Downloading…" : "Download existing backup"}
                </Button>
                <p className="text-center text-[12.5px] text-ink-tertiary">
                  Latest saved: {formatDateTimeIST(latestSaved.createdAt)} · {formatBytes(latestSaved.sizeBytes)}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  icon={Download}
                  loading={downloadingKey === "live"}
                  disabled={creating || (downloadingKey !== null && downloadingKey !== "live")}
                  onClick={() => handleDownload()}
                  className="w-full"
                >
                  {downloadingKey === "live" ? "Preparing live export…" : "Download live database now"}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  icon={Download}
                  loading={downloadingKey === "live"}
                  disabled={creating}
                  onClick={() => handleDownload()}
                  className="w-full"
                >
                  {downloadingKey === "live" ? "Downloading from database…" : "Download live database"}
                </Button>
                <p className="text-center text-[12.5px] text-ink-tertiary">
                  Includes {initial.live.recordCount} live records ({formatBytes(initial.live.sizeBytes)}) straight from {sourceLabel}.
                </p>
              </>
            )}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title="Current data in database"
        action={<span className="text-[12.5px] text-ink-tertiary">{initial.live.recordCount} lists · {formatBytes(initial.live.sizeBytes)}</span>}
      >
        <div className="flex flex-wrap gap-2">
          {countChips.map((item) => (
            <Chip key={item.key}>
              {initial.live.counts[item.key]} {item.label}
            </Chip>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Saved backups in database"
        action={<span className="text-[12.5px] text-ink-tertiary">Keeps latest 5 snapshots</span>}
      >
        {saved.length === 0 ? (
          <p className="text-[14px] text-ink-secondary">
            No saved backup snapshots in the database yet. Click <strong>Create backup in database</strong> above to save one, or download the live database directly.
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {saved.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-medium text-ink">
                    <span>{formatDateTimeIST(b.createdAt)}</span>
                    <Chip>{formatBytes(b.sizeBytes)}</Chip>
                    {b.note && <span className="truncate text-[13px] font-normal text-ink-secondary">· {b.note}</span>}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-ink-secondary">
                    Saved by {b.createdBy} · {b.recordCount} lists ({b.counts.parties} parties, {b.counts.sales} sales, {b.counts.purchases} purchases, {b.counts.orders} orders)
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  icon={Download}
                  loading={downloadingKey === b.id}
                  disabled={creating || (downloadingKey !== null && downloadingKey !== b.id)}
                  onClick={() => handleDownload(b.id)}
                >
                  {downloadingKey === b.id ? "Downloading…" : "Download"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
