import "server-only";
import { readRecord, recordsOnline, snapshotRecords, writeRecord } from "./store";

const FILE = "backups.json";
const MAX_SAVED_BACKUPS = 5;

export type BackupRecordEntry = { version: number; data: unknown };

export type BackupCounts = {
  parties: number;
  sales: number;
  purchases: number;
  lorries: number;
  orders: number;
  receipts: number;
  payments: number;
  products: number;
  staff: number;
};

export type BackupSummary = {
  id: string;
  createdAt: string;
  createdBy: string;
  source: "supabase" | "local";
  note?: string;
  recordCount: number;
  sizeBytes: number;
  counts: BackupCounts;
};

type StoredBackup = BackupSummary & {
  records: Record<string, BackupRecordEntry>;
};

export type BackupPayload = {
  format: "ska-database-backup-v1";
  exportedAt: string;
  exportedBy: string;
  source: "supabase" | "local";
  backupId?: string;
  note?: string;
  recordCount: number;
  counts: BackupCounts;
  records: Record<string, BackupRecordEntry>;
};

export type BackupOverview = {
  source: "supabase" | "local";
  live: {
    recordCount: number;
    sizeBytes: number;
    counts: BackupCounts;
  };
  saved: BackupSummary[];
};

const listCount = (snapshot: Record<string, BackupRecordEntry>, file: string, key: string): number => {
  const doc = snapshot[file]?.data as Record<string, unknown> | undefined;
  return Array.isArray(doc?.[key]) ? doc[key].length : 0;
};

function computeCounts(snapshot: Record<string, BackupRecordEntry>): BackupCounts {
  return {
    parties: listCount(snapshot, "customers.json", "customers"),
    sales: listCount(snapshot, "sales.json", "sales"),
    purchases: listCount(snapshot, "purchases.json", "purchases"),
    lorries: listCount(snapshot, "lorries.json", "lorries"),
    orders: listCount(snapshot, "orders.json", "orders"),
    receipts: listCount(snapshot, "receipts.json", "receipts"),
    payments: listCount(snapshot, "payments.json", "payments"),
    products: listCount(snapshot, "products.json", "products"),
    staff: listCount(snapshot, "staff.json", "staff"),
  };
}

function measureBytes(records: Record<string, BackupRecordEntry>): number {
  return Buffer.byteLength(JSON.stringify(records), "utf8");
}

function isStoredBackup(v: unknown): v is StoredBackup {
  const x = v as Partial<StoredBackup> | null;
  return Boolean(
    x &&
      typeof x.id === "string" &&
      x.id &&
      typeof x.createdAt === "string" &&
      typeof x.createdBy === "string" &&
      x.records &&
      typeof x.records === "object",
  );
}

function readStoredBackups(): StoredBackup[] {
  const doc = readRecord(FILE) as { backups?: unknown[] } | undefined;
  return Array.isArray(doc?.backups) ? doc.backups.filter(isStoredBackup) : [];
}

function toSummary(b: StoredBackup): BackupSummary {
  const counts = b.counts ?? computeCounts(b.records);
  return {
    id: b.id,
    createdAt: b.createdAt,
    createdBy: b.createdBy,
    source: b.source === "supabase" ? "supabase" : "local",
    note: b.note,
    recordCount: typeof b.recordCount === "number" ? b.recordCount : Object.keys(b.records).length,
    sizeBytes: typeof b.sizeBytes === "number" ? b.sizeBytes : measureBytes(b.records),
    counts,
  };
}

/** Overview of the live database snapshot and the backups already stored in `backups.json`. */
export function readBackupOverview(): BackupOverview {
  const records = snapshotRecords();
  const saved = readStoredBackups()
    .map(toSummary)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    source: recordsOnline ? "supabase" : "local",
    live: {
      recordCount: Object.keys(records).length,
      sizeBytes: measureBytes(records),
      counts: computeCounts(records),
    },
    saved,
  };
}

/**
 * Captures every live record right now and stores it in `backups.json` (up to `MAX_SAVED_BACKUPS` most recent).
 * Call only inside `saving()`.
 */
export function saveBackupSnapshot(createdBy: string, note?: string): BackupSummary {
  const records = snapshotRecords();
  const cleanNote = note?.trim().slice(0, 80) || undefined;
  const now = new Date().toISOString();
  const entry: StoredBackup = {
    id: `bkp-${Date.now().toString(36)}`,
    createdAt: now,
    createdBy,
    source: recordsOnline ? "supabase" : "local",
    ...(cleanNote ? { note: cleanNote } : {}),
    recordCount: Object.keys(records).length,
    sizeBytes: measureBytes(records),
    counts: computeCounts(records),
    records,
  };
  const next = [entry, ...readStoredBackups()].slice(0, MAX_SAVED_BACKUPS);
  writeRecord(FILE, {
    about: "Database backup snapshots taken from Settings > Backups (keeps the latest 5 snapshots).",
    backups: next,
  });
  return toSummary(entry);
}

/** Builds a downloadable JSON backup from either a saved database snapshot (`id`) or the live database. */
export function buildBackupPayload(exportedBy: string, savedId?: string): BackupPayload | null {
  const exportedAt = new Date().toISOString();
  if (savedId) {
    const match = readStoredBackups().find((b) => b.id === savedId);
    if (!match) return null;
    const summary = toSummary(match);
    return {
      format: "ska-database-backup-v1",
      exportedAt,
      exportedBy,
      source: summary.source,
      backupId: summary.id,
      ...(summary.note ? { note: summary.note } : {}),
      recordCount: summary.recordCount,
      counts: summary.counts,
      records: match.records,
    };
  }
  const records = snapshotRecords();
  return {
    format: "ska-database-backup-v1",
    exportedAt,
    exportedBy,
    source: recordsOnline ? "supabase" : "local",
    recordCount: Object.keys(records).length,
    counts: computeCounts(records),
    records,
  };
}
