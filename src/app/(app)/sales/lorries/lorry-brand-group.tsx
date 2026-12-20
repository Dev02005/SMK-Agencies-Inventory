"use client";

import { ChevronDown, Truck } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatINR, formatNumber } from "@/lib/format";

/**
 * One company brand's lorries, collapsed into a single header (like a godown in Godown sales): its top items sold,
 * how many bills and for how much, and the tonnes out. Tap to open the lorries underneath. Closed until tapped,
 * like each godown there.
 */
export function LorryBrandGroup({
  name,
  bills,
  amount,
  tonnesOut,
  outSuffix,
  topItems,
  children,
}: {
  name: string;
  bills: number;
  amount: number;
  tonnesOut: number;
  outSuffix: string;
  topItems: { id: string; label: string; qty: string }[];
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label={name} className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="surface flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-card-subtle md:px-6"
      >
        <ChevronDown size={18} strokeWidth={2} className={cn("shrink-0 text-ink-secondary transition-transform", !open && "-rotate-90")} aria-hidden />
        <Truck size={18} strokeWidth={1.9} className="shrink-0 text-accent" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="min-w-0 truncate text-[16px] font-semibold text-ink">{name}</span>
            {topItems.length > 0 && (
              <span className="text-[13px] font-medium tabular-nums text-ink-secondary">
                {topItems.map((t, i) => (
                  <span key={t.id}>
                    {i > 0 && <span className="px-1.5 text-ink-tertiary">|</span>}
                    {t.label}: <span className="text-ink">{t.qty}</span>
                  </span>
                ))}
              </span>
            )}
          </span>
          <span className="block text-[13px] text-ink-secondary">
            {bills} {bills === 1 ? "bill" : "bills"}
            {amount > 0 && ` · ${formatINR(amount)}`}
          </span>
        </span>
        <span className="shrink-0 text-right text-[12px] leading-tight text-ink-secondary">
          <span className="block text-[15px] font-semibold tabular-nums text-ink">{formatNumber(tonnesOut)} MT</span>
          {outSuffix}
        </span>
      </button>
      {/* Rendered either way (hidden by CSS when closed) so each lorry stays mounted. */}
      <div className={open ? "space-y-4" : "hidden"}>{children}</div>
    </section>
  );
}
