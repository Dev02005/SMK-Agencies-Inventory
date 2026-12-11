"use client";

import { useEffect } from "react";

/**
 * Only shown if the root layout itself fails (very rare): must draw its own html/body, with no shared styles or
 * fonts, since it replaces everything else on the page.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en-IN">
      <body style={{ display: "grid", minHeight: "100dvh", placeItems: "center", padding: "24px", textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ maxWidth: 360 }}>
          <h1 style={{ fontSize: 22, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ fontSize: 15, color: "#6b7280", margin: "0 0 20px" }}>The app couldn&apos;t load. Please try again.</p>
          <button
            onClick={() => retry()}
            style={{ height: 44, padding: "0 24px", borderRadius: 999, background: "#2952cc", color: "#fff", border: "none", fontSize: 16, fontWeight: 500, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
