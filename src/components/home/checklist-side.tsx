"use client";

import { ListChecks, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ChecklistView } from "@/lib/data";
import { cn } from "@/lib/cn";
import { ChecklistBoard } from "./checklist-board";

/**
 * A small tab on the right edge of the owner's dashboard: today's activities done out of how many. It opens the
 * checklist in a panel from the right, to tick off without leaving the dashboard.
 */
export function ChecklistSide({ lists }: { lists: ChecklistView[] }) {
  const [open, setOpen] = useState(false);
  const daily = lists.find((l) => l.cadence === "daily");
  const done = daily?.items.filter((i) => i.done).length ?? 0;
  const total = daily?.items.length ?? 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`My activities: ${done} of ${total} done today`}
        title="My activities"
        className={cn(
          "fixed right-0 top-[38%] z-30 flex flex-col items-center gap-1 rounded-l-2xl border border-r-0 border-hairline bg-card px-2 py-3 shadow-md transition-colors hover:bg-card-subtle print:hidden",
          done === total && total > 0 ? "text-good" : "text-accent",
        )}
      >
        <ListChecks size={20} strokeWidth={2} aria-hidden />
        <span className="text-[11px] font-semibold tabular-nums">
          {done}/{total}
        </span>
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex justify-end bg-ink/25 backdrop-blur-[1px]" onClick={() => setOpen(false)}>
            <aside
              role="dialog"
              aria-modal="true"
              aria-labelledby="checklist-title"
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-[420px] flex-col bg-page shadow-2xl animate-slide-in"
            >
              <header className="flex items-center justify-between gap-3 border-b border-hairline bg-card px-5 py-4">
                <div>
                  <h2 id="checklist-title" className="text-[17px] font-semibold text-ink">
                    My activities
                  </h2>
                  <Link href="/personal/activities" className="text-[12.5px] text-link hover:underline" onClick={() => setOpen(false)}>
                    Open the full page
                  </Link>
                </div>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-9 place-items-center rounded-full text-ink-secondary hover:bg-hairline hover:text-ink">
                  <X size={18} aria-hidden />
                </button>
              </header>
              <div className="flex-1 overflow-y-auto p-4">
                <ChecklistBoard lists={lists} compact />
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}
