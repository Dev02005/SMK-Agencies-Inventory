import { NextResponse, type NextRequest } from "next/server";
import { exportBackupFromDatabase } from "@/lib/data";

function istFileStamp(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${pick("year")}-${pick("month")}-${pick("day")}-${pick("hour")}${pick("minute")}`;
}

/** Downloads a full database backup (.json) from the live database or an existing saved snapshot (`?id=...`). */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id")?.trim() || undefined;
  const result = await exportBackupFromDatabase(id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.status === 403 ? "Only the owner can download database backups." : "Saved backup not found." },
      { status: result.status },
    );
  }
  const suffix = id ? id.replace(/[^a-z0-9-]/gi, "") : `live-${istFileStamp()}`;
  const filename = `ska-backup-${suffix}.json`;
  return new NextResponse(`${JSON.stringify(result.payload, null, 2)}\n`, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
