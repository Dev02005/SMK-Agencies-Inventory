import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/data";
import { getFile } from "@/lib/data/files";
import { isPersonalUnlocked } from "@/lib/personal-lock";

/** GET /api/files/<id>: opens an uploaded file in the browser (?download=1 saves it). The owner only, while Personal is unlocked. */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/files/[id]">) {
  if ((await getCurrentUser()).role !== "owner" || !(await isPersonalUnlocked())) return new NextResponse("Not allowed", { status: 403 });
  const file = await getFile((await params).id);
  if (!file) return new NextResponse("Not found", { status: 404 });
  const download = request.nextUrl.searchParams.get("download") === "1";
  const safeName = file.name.replace(/[^\w.\- ()]/g, "_");
  return new NextResponse(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "Content-Length": String(file.bytes.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
