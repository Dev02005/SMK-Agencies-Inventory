import { NextResponse, type NextRequest } from "next/server";
import { loadFirms, readFirmLogo } from "@/lib/data/firms";
import { syncRecords } from "@/lib/data/store";

/**
 * A firm's uploaded logo, or the app's own logo file when it has none. Public: logos are on the sign-in page, the
 * customer page and every bill and quotation. "primary" is the primary firm's. A ?v= link never changes, so it is kept.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const firms = await loadFirms();
  const firm = id === "primary" ? (firms.find((f) => f.primary) ?? firms[0]) : firms.find((f) => f.id === id);
  await syncRecords();
  const logo = firm?.logoVersion ? readFirmLogo(firm.id) : undefined;
  if (!logo) return NextResponse.redirect(new URL("/logo.png", request.url), 302);
  const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(logo);
  if (!match) return NextResponse.redirect(new URL("/logo.png", request.url), 302);
  const versioned = request.nextUrl.searchParams.has("v");
  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
