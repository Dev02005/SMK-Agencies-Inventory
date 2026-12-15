"use client";

import { useState, type ReactNode } from "react";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";

/** The customer's page at a phone's width or a computer's, framed so it reads as their screen and not this one. */
export function PreviewFrame({ children }: { children: ReactNode }) {
  const [size, setSize] = useState<"phone" | "computer">("phone");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-secondary">What a customer sees after signing in, with your changes as they are now. Nothing here can be ordered.</p>
        <Segmented
          label="Preview size"
          className="w-56"
          value={size}
          onChange={setSize}
          options={[
            { value: "phone", label: "Phone" },
            { value: "computer", label: "Computer" },
          ]}
        />
      </div>
      <div className="rounded-[28px] bg-hairline/70 p-3 md:p-6">
        <div
          className={cn(
            // A screen's size, scrolled inside, so the page around it stays short: a phone's height, or most of this window.
            "pointer-events-auto mx-auto overflow-y-auto overscroll-contain bg-[#fafafc] shadow-md transition-[max-width] duration-300",
            size === "phone" ? "h-[min(720px,75dvh)] max-w-[390px] rounded-[26px] border-[6px] border-ink/85" : "h-[min(760px,75dvh)] max-w-[960px] rounded-2xl border border-hairline",
          )}
          // Read-only: links inside the preview don't leave this page.
          onClickCapture={(e) => {
            if ((e.target as HTMLElement).closest("a")) e.preventDefault();
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
