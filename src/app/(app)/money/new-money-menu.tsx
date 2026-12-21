"use client";

import { ArrowDownCircle, ArrowUpCircle, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const item = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] text-ink transition-colors hover:bg-card-subtle";

/**
 * One + button in place of separate New payment / New receipt buttons; opens a small menu with both, of the kind the
 * list shows: cash receipts and payments on the Cash list, bank ones on the Bank list.
 */
export function NewMoneyMenu({ cashOnly = false, payments = true }: { cashOnly?: boolean; payments?: boolean }) {
  return (
    <Suspense fallback={<Menu mode="cash" payments={payments} />}>
      <MenuForList cashOnly={cashOnly} payments={payments} />
    </Suspense>
  );
}

function MenuForList({ cashOnly, payments }: { cashOnly: boolean; payments: boolean }) {
  const bank = useSearchParams().get("view") === "bank" && !cashOnly;
  return <Menu mode={bank ? "bank" : "cash"} payments={payments} />;
}

function Menu({ mode, payments }: { mode: "cash" | "bank"; payments: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <IconButton
        label={`New ${mode} payment or receipt`}
        variant="primary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          setAlignRight(e.currentTarget.getBoundingClientRect().left + 200 > window.innerWidth);
          setOpen((o) => !o);
        }}
      >
        <Plus size={20} strokeWidth={2} aria-hidden />
      </IconButton>
      {open && (
        <div
          role="menu"
          aria-label="New"
          className={cn("surface animate-pop-in absolute top-12 z-40 w-48 p-1.5 shadow-raised", alignRight ? "right-0" : "left-0")}
        >
          <Link href={`/money/receipts/new?mode=${mode}`} role="menuitem" className={item} onClick={() => setOpen(false)}>
            <ArrowDownCircle size={17} strokeWidth={1.9} className="text-good" aria-hidden />
            New {mode} receipt
          </Link>
          {payments && (
            <Link href={`/money/payments/new?mode=${mode}`} role="menuitem" className={item} onClick={() => setOpen(false)}>
              <ArrowUpCircle size={17} strokeWidth={1.9} className="text-warning" aria-hidden />
              New {mode} payment
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
