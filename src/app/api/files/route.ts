import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/data";
import { FILE_TYPES, MAX_FILE_BYTES, putFile } from "@/lib/data/files";
import { isPersonalUnlocked } from "@/lib/personal-lock";

/**
 * POST /api/files: uploads one file (form field "file") for Personal (documents, and papers on insurance, warranties
 * and chits). The owner only, while Personal is unlocked. Answers with what the record keeps: { id, name, type, size }.
 * A route, not a server action: server actions take at most 1 MB.
 */
export async function POST(request: NextRequest) {
  if ((await getCurrentUser()).role !== "owner") return NextResponse.json({ ok: false, problem: "Only the owner can add documents." }, { status: 403 });
  if (!(await isPersonalUnlocked())) return NextResponse.json({ ok: false, problem: "Personal is locked. Enter the PIN again." }, { status: 403 });
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ ok: false, problem: "Choose a file smaller than 4 MB." }, { status: 413 });
  }
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ ok: false, problem: "Choose a file." }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ ok: false, problem: "Choose a file smaller than 4 MB." }, { status: 413 });
  const type = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "");
  if (!FILE_TYPES.includes(type)) return NextResponse.json({ ok: false, problem: "Choose a PDF or a photo." }, { status: 415 });
  try {
    const meta = await putFile(file.name, type, Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ ok: true, file: meta });
  } catch (err) {
    return NextResponse.json({ ok: false, problem: err instanceof Error ? err.message : "Couldn't save the file." }, { status: 500 });
  }
}
