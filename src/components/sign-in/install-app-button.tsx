"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import { useState } from "react";
import { promptInstall, useInstall } from "@/lib/install";

/**
 * "Download app" at the top-right of the sign-in pages. Each page installs its own app: the staff sign-in the staff app
 * (manifest for "/"), the customer sign-in the customer app (/portal's manifest), so they sit on the phone as two
 * separate icons. Where the browser gives us its install prompt, tapping opens it; elsewhere it shows how to add it.
 * Hidden once installed, and inside the installed app.
 */
export function InstallAppButton({ variant }: { variant: "staff" | "customer" }) {
  const install = useInstall();
  const [help, setHelp] = useState(false);
  if (install.kind === "installed") return null;

  const what = variant === "staff" ? "the staff app" : "the customer app";
  const how =
    install.kind === "ios" ? (
      <>
        Tap <Share size={14} strokeWidth={2} className="inline -translate-y-px text-accent" aria-label="Share" /> in Safari, then{" "}
        <span className="whitespace-nowrap">
          <SquarePlus size={14} strokeWidth={2} className="inline -translate-y-px" aria-hidden /> Add to Home Screen
        </span>
        .
      </>
    ) : install.kind === "mac-safari" ? (
      <>In Safari&apos;s menu bar choose File → Add to Dock.</>
    ) : install.kind === "android-menu" ? (
      <>Open the browser menu (⋮) and choose Install.</>
    ) : (
      <>Open this page in Chrome or Edge, then choose Install from the browser menu (⋮) or the install icon in the address bar.</>
    );

  return (
    <div className="fixed right-3 top-[calc(env(safe-area-inset-top)+12px)] z-40 flex flex-col items-end print:hidden">
      <button
        type="button"
        onClick={() => (install.kind === "prompt" ? void promptInstall() : setHelp((h) => !h))}
        aria-expanded={install.kind === "prompt" ? undefined : help}
        className={`flex cursor-pointer items-center gap-2 rounded-full border bg-card/95 px-3.5 py-2 text-[13.5px] font-semibold shadow-xs backdrop-blur transition-colors hover:bg-card ${
          variant === "staff" ? "border-accent/30 text-accent" : "border-teal/30 text-teal"
        }`}
      >
        <Download size={16} strokeWidth={2.2} aria-hidden />
        Download app
      </button>
      {help && (
        <div role="dialog" aria-label={`Install ${what}`} className="mt-2 w-[min(300px,calc(100vw-24px))] rounded-2xl border border-hairline bg-card p-4 text-[13.5px] leading-[20px] text-ink-secondary shadow-raised">
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="font-semibold text-ink">Install {what}</p>
            <button type="button" onClick={() => setHelp(false)} aria-label="Close" className="grid size-7 place-items-center rounded-full text-ink-tertiary hover:bg-card-subtle hover:text-ink">
              <X size={15} aria-hidden />
            </button>
          </div>
          {how}
          <p className="mt-2 text-[12.5px]">It opens full screen from your home screen, separate from {variant === "staff" ? "the customer app" : "the staff app"}.</p>
        </div>
      )}
    </div>
  );
}
