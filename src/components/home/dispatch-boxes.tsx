"use client";

import { Repeat2 } from "lucide-react";
import { useEffect, useState } from "react";
import { StatCard } from "@/components/ui/blocks";
import type { DispatchCategory, DispatchQty } from "@/lib/data";
import { formatNumber, formatShortDate } from "@/lib/format";
import { unitLabel } from "@/lib/sales";

const SAVED = "ska_dispatch_category";

/** "93.7 MT", or "120 pieces" for goods not counted in tonnes; anything else goes in the hint. */
function show(q: DispatchQty) {
  const others = Object.entries(q.other)
    .filter(([, n]) => n > 0)
    .map(([unit, n]) => `${formatNumber(n)} ${unitLabel[unit] ?? unit}`);
  if (q.mt > 0 || others.length === 0) return { value: `${formatNumber(q.mt, 1)} MT`, extra: others.join(", ") };
  return { value: others[0], extra: others.slice(1).join(", ") };
}

/**
 * Dispatched today, yesterday and this month for one category at a time; the button on the left steps through the
 * categories (Cement, Steel, then any category products are added under later). The choice is remembered here.
 */
export function DispatchBoxes({ categories, today, yesterday, monthFrom }: { categories: DispatchCategory[]; today: string; yesterday: string; monthFrom: string }) {
  const [key, setKey] = useState(categories[0]?.key);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED);
      if (saved && categories.some((c) => c.key === saved)) queueMicrotask(() => setKey(saved));
    } catch {}
  }, [categories]);

  if (categories.length === 0) return null;
  const index = Math.max(0, categories.findIndex((c) => c.key === key));
  const cat = categories[index];
  const next = categories[(index + 1) % categories.length];

  function step() {
    setKey(next.key);
    try {
      localStorage.setItem(SAVED, next.key);
    } catch {}
  }

  const boxes = [
    { label: "Today", q: cat.today, when: formatShortDate(today) },
    { label: "Yesterday", q: cat.yesterday, when: formatShortDate(yesterday) },
    { label: "This month", q: cat.month, when: `Since ${formatShortDate(monthFrom)}` },
  ];

  return (
    <section aria-label={`${cat.label} dispatched`} className="flex flex-col gap-3 md:flex-row md:items-stretch md:gap-4">
      <button
        type="button"
        onClick={step}
        disabled={categories.length < 2}
        aria-label={`Showing ${cat.label}. Tap for ${next.label}`}
        title={categories.length > 1 ? `Tap for ${next.label}` : cat.label}
        className="surface flex h-11 w-fit shrink-0 cursor-pointer items-center gap-2 self-start px-4 text-[14px] font-semibold text-accent transition-colors hover:bg-accent-soft disabled:cursor-default md:h-auto md:w-28 md:flex-col md:justify-center md:self-stretch md:px-3 md:text-center"
      >
        <Repeat2 size={18} strokeWidth={2} aria-hidden />
        <span className="leading-tight">
          <span className="block text-[11.5px] font-medium text-ink-secondary">Dispatched</span>
          {cat.label}
        </span>
        {categories.length > 1 && (
          <span className="text-[11.5px] font-medium tabular-nums text-ink-tertiary">
            {index + 1} of {categories.length}
          </span>
        )}
      </button>
      <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 md:gap-4" aria-live="polite">
        {boxes.map((b) => {
          const { value, extra } = show(b.q);
          return <StatCard key={b.label} label={b.label} value={value} hint={extra || b.when} className="max-md:px-3" />;
        })}
      </div>
    </section>
  );
}
