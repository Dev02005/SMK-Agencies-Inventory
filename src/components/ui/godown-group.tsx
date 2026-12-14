"use client";

import { ChevronDown, Warehouse, type LucideIcon } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/cn";

const OPEN_EVENT = "ska:group-open";

/**
 * One godown's heading that opens and closes its table, as on Godown sales: the name with its top items beside it,
 * a line under it, an optional warning tag, and a figure on the right.
 */
export function GodownGroup({
  name,
  top = [],
  line,
  warning,
  value,
  valueLabel,
  defaultOpen = false,
  icon: Icon = Warehouse,
  children,
}: {
  name: string;
  /** The heading's icon: a warehouse for godowns, a person for staff (Leads). */
  icon?: LucideIcon;
  /** Up to three "PPC: 120 bags" items, shown beside the name. */
  top?: { label: string; qty: string }[];
  line: ReactNode;
  warning?: string;
  value: string;
  valueLabel: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  // One group open at a time on the page: opening one tells the others to close.
  useEffect(() => {
    const onOpen = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) setOpen(false);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [id]);
  const toggle = () => {
    if (!open) window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
    setOpen(!open);
  };
  return (
    <section aria-label={name} className="space-y-2">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="surface flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-card-subtle md:px-6"
      >
        <ChevronDown size={18} strokeWidth={2} className={cn("shrink-0 text-ink-secondary transition-transform", !open && "-rotate-90")} aria-hidden />
        <Icon size={18} strokeWidth={1.9} className="shrink-0 text-accent" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="min-w-0 truncate text-[16px] font-semibold text-ink">{name}</span>
            {top.length > 0 && (
              <span className="text-[13px] font-medium tabular-nums text-ink-secondary">
                {top.map((t, i) => (
                  <span key={`${t.label}-${i}`}>
                    {i > 0 && <span className="px-1.5 text-ink-tertiary">|</span>}
                    {t.label}: <span className="text-ink">{t.qty}</span>
                  </span>
                ))}
              </span>
            )}
          </span>
          <span className="block text-[13px] text-ink-secondary">{line}</span>
          {warning && (
            <span className="mt-1.5 block md:hidden">
              <Chip tone="warning">{warning}</Chip>
            </span>
          )}
        </span>
        {warning && (
          <span className="hidden md:block">
            <Chip tone="warning">{warning}</Chip>
          </span>
        )}
        <span className="shrink-0 text-right text-[12px] leading-tight text-ink-secondary">
          <span className="block text-[15px] font-semibold tabular-nums text-ink">{value}</span>
          {valueLabel}
        </span>
      </button>
      {/* Rendered either way (just hidden by CSS when closed) so Download/Share, which reads the page's tables, always
          has every group's rows, not only the one a visitor happens to have open. */}
      <div className={open ? undefined : "hidden"}>{children}</div>
    </section>
  );
}
