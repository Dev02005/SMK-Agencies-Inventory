import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** The SKA mark cut from the firm's logo: on white (public/logo-mark.png) and see-through (public/logo-mark-clear.png). */
const [whiteData, clearData] = await Promise.all([
  readFile(join(process.cwd(), "public/logo-mark.png"), "base64"),
  readFile(join(process.cwd(), "public/logo-mark-clear.png"), "base64"),
]);

/**
 * The SKA logo's mark drawn for next/og. `clear` is the browser tab and desktop icon: only the logo, no background,
 * like favicon.ico. Otherwise the mark sits on a white square, for phones, which fill a see-through icon with black.
 */
export function AppIconArt({ size, clear }: { size: number; clear: boolean }) {
  // The phone (maskable) icon keeps the mark inside the safe circle.
  const width = Math.round(size * (clear ? 1 : 0.8));
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: clear ? "transparent" : "#ffffff" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not the page */}
      <img src={`data:image/png;base64,${clear ? clearData : whiteData}`} width={width} height={width} alt="" />
    </div>
  );
}
