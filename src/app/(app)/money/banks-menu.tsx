"use client";

import { ChevronDown, Landmark, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

type Bank = { id: string; bank: string; name: string; accountNo: string; firmName?: string };

const item = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14.5px] text-ink transition-colors hover:bg-card-subtle";

/**
 * Banks, beside the + on Receipts & payments: the business bank accounts; pick one to open it and upload its
 * statement (its entries then wait in that bank's group on the Bank list), or add a bank.
 */
export function BanksMenu({ banks }: { banks: Bank[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-1.5 rounded-full border border-hairline bg-card px-3.5 text-[14px] font-medium text-ink transition-colors hover:bg-card-subtle"
      >
        <Landmark size={16} strokeWidth={1.9} className="text-accent" aria-hidden />
        Banks
        <ChevronDown size={15} className={cn("text-ink-tertiary transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="menu" aria-label="Banks" className="surface animate-pop-in absolute right-0 top-12 z-40 w-72 p-1.5 shadow-raised">
          <p className="px-3 pb-1 pt-1.5 text-[12px] text-ink-secondary">Pick a bank to upload its statement</p>
          {banks.map((b) => (
            <Link key={b.id} href={`/money/banks/${b.id}`} role="menuitem" className={item} onClick={() => setOpen(false)}>
              <Landmark size={16} strokeWidth={1.9} className="shrink-0 text-accent" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{b.name || b.bank}</span>
                <span className="block truncate text-[12px] text-ink-secondary">{[b.accountNo && `••${b.accountNo.slice(-4)}`, b.firmName].filter(Boolean).join(" · ")}</span>
              </span>
            </Link>
          ))}
          {banks.length === 0 && <p className="px-3 py-2 text-[13.5px] text-ink-secondary">No bank added yet.</p>}
          <div className="my-1 border-t border-hairline" />
          <Link href="/money/banks/add" role="menuitem" className={item} onClick={() => setOpen(false)}>
            <Plus size={16} className="shrink-0 text-ink-secondary" aria-hidden /> Add bank
          </Link>
        </div>
      )}
    </div>
  );
}
