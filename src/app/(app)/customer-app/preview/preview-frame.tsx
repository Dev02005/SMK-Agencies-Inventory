"use client";

import { BatteryFull, Signal, Wifi } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Segmented } from "@/components/ui/segmented";

/** The customer's page at a phone's width or a computer's, framed so it reads as their screen and not this one. */
export function PreviewFrame({ children }: { children: ReactNode }) {
  const [size, setSize] = useState<"phone" | "computer">("phone");

  const blockLinks = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a")) e.preventDefault();
  };

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-[13px] text-ink-secondary">
          What a customer sees after signing in, with your changes as they are now. Nothing here can be ordered.
        </p>
        <Segmented
          label="Preview size"
          className="w-full max-w-[220px] shrink-0"
          value={size}
          onChange={setSize}
          options={[
            { value: "phone", label: "Phone" },
            { value: "computer", label: "Computer" },
          ]}
        />
      </div>

      <div className="overflow-hidden rounded-[24px] bg-hairline/70 px-3 py-5 sm:px-6 sm:py-7">
        {size === "phone" ? (
          /* Realistic tall smartphone mockup (~372 x 760) with clipped inner screen */
          <div className="relative mx-auto flex h-[min(760px,85dvh)] min-h-[620px] w-full max-w-[372px] flex-col rounded-[46px] bg-[#0f172a] p-[11px] shadow-[0_24px_60px_-15px_rgba(15,23,42,0.45)] ring-1 ring-white/15">
            {/* Subtle hardware buttons */}
            <span aria-hidden className="absolute -left-[3px] top-24 h-7 w-[3px] rounded-l-sm bg-[#334155]" />
            <span aria-hidden className="absolute -left-[3px] top-36 h-11 w-[3px] rounded-l-sm bg-[#334155]" />
            <span aria-hidden className="absolute -left-[3px] top-48 h-11 w-[3px] rounded-l-sm bg-[#334155]" />
            <span aria-hidden className="absolute -right-[3px] top-32 h-14 w-[3px] rounded-r-sm bg-[#334155]" />

            {/* Inner clipped screen */}
            <div
              className="pointer-events-auto flex min-h-0 flex-1 flex-col overflow-hidden rounded-[36px] bg-[#f6f7f9]"
              onClickCapture={blockLinks}
            >
              {/* Status bar with Dynamic Island pill */}
              <div
                aria-hidden
                className="flex shrink-0 items-center justify-between bg-white px-5 pb-1.5 pt-2.5 text-[11px] font-semibold tracking-tight text-[#0f172a]"
              >
                <span className="w-10">9:41</span>
                <span className="h-[18px] w-[86px] rounded-full bg-[#0f172a]" />
                <span className="flex w-10 items-center justify-end gap-1 text-[#0f172a]">
                  <Signal size={11} strokeWidth={2.3} />
                  <Wifi size={11} strokeWidth={2.3} />
                  <BatteryFull size={13} strokeWidth={2.2} />
                </span>
              </div>

              {/* Scrollable customer app screen */}
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
                {children}
              </div>

              {/* Home indicator strip */}
              <div aria-hidden className="flex shrink-0 justify-center bg-white pb-2 pt-1.5">
                <span className="h-1 w-28 rounded-full bg-[#0f172a]/20" />
              </div>
            </div>
          </div>
        ) : (
          /* Desktop browser window frame */
          <div
            className="pointer-events-auto mx-auto flex h-[min(720px,78dvh)] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-hairline bg-[#f6f7f9] shadow-lg"
            onClickCapture={blockLinks}
          >
            <div aria-hidden className="flex shrink-0 items-center gap-3 border-b border-[#e5e7eb] bg-white px-4 py-2.5">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#ef4444]/75" />
                <span className="size-2.5 rounded-full bg-[#f59e0b]/75" />
                <span className="size-2.5 rounded-full bg-[#22c55e]/75" />
              </span>
              <span className="mx-auto max-w-xs flex-1 truncate rounded-lg bg-[#f1f5f9] px-3 py-1 text-center text-[11.5px] font-medium text-[#64748b]">
                Customer App · /portal
              </span>
              <span className="w-10" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
              {children}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
