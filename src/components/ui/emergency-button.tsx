"use client";

import { Siren } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The Emergency button beside Filter & sort (Godown sales, Purchases, Orders): only the siren icon and how many
 * wait for approval, glowing red while any do. Tapping it shows every waiting one, from any date; tapping it again
 * goes back to the list as it was.
 */
export function EmergencyButton({ count, active, onClick, what }: { count: number; active: boolean; onClick: () => void; what: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? `Back to the list (showing ${count} ${what} waiting for approval)` : `Emergency: ${count} ${what} waiting for approval, from any date`}
      title={active ? "Back to the list" : `${count} ${what} waiting for approval`}
      className={cn(
        "relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-semibold transition-colors",
        active
          ? "border-danger bg-danger text-white hover:opacity-90"
          : count > 0
            ? "emergency-glow border-danger bg-danger text-white"
            : "border-divider bg-card text-ink-tertiary hover:border-ink-tertiary hover:text-ink",
      )}
    >
      <Siren size={17} strokeWidth={2.1} aria-hidden />
      {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[12px] font-semibold tabular-nums text-danger">{count}</span>}
    </button>
  );
}
