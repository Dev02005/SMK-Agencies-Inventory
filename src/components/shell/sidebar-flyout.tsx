"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { toneText, type Section } from "@/lib/sections";

/**
 * The narrowed sidebar: one icon for a group (Sales, Money, Records) and, beside it, a small list of the group's
 * pages. It opens on hover, on a tap, or with Enter/Space, and closes when the pointer leaves, on a tap outside,
 * on Escape, or once a page is picked. The icon is marked when the open page is in the group.
 */
export function SidebarFlyout({ label, icon: Icon, items, active }: { label: string; icon: LucideIcon; items: Section[]; active?: string }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const open = pos !== null;
  const containsActive = items.some((s) => s.href === active);

  function show() {
    window.clearTimeout(closeTimer.current);
    const r = buttonRef.current?.getBoundingClientRect();
    if (!r) return;
    // Beside the icon, kept on screen when the group is near the bottom.
    const height = 44 + items.length * 38;
    setPos({ top: Math.max(8, Math.min(r.top - 6, window.innerHeight - height - 8)), left: r.right + 10 });
  }
  function hide(returnFocus = false) {
    window.clearTimeout(closeTimer.current);
    setPos(null);
    if (returnFocus) buttonRef.current?.focus();
  }
  // A short pause before closing, so the pointer can cross the gap from the icon to the list.
  const hideSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setPos(null), 160);
  };

  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) hide();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") hide(true);
    }
    const onMove = () => hide();
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => (open ? hide() : show())}
        // Hover opens it only for a mouse: a tap would fire this and then the click, closing it again.
        onPointerEnter={(e) => e.pointerType === "mouse" && show()}
        onPointerLeave={(e) => e.pointerType === "mouse" && hideSoon()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            show();
            requestAnimationFrame(() => panelRef.current?.querySelector("a")?.focus());
          }
        }}
        className={cn(
          "relative flex h-9 w-full cursor-pointer items-center justify-center rounded-lg transition-colors duration-150",
          containsActive ? "bg-accent-soft text-accent" : "text-ink-secondary hover:bg-black/[0.05] hover:text-ink",
          open && !containsActive && "bg-black/[0.05] text-ink",
        )}
      >
        {containsActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-brand" aria-hidden="true" />}
        <Icon size={18} strokeWidth={containsActive ? 2.2 : 1.8} className={items[0] ? toneText[items[0].tone] : undefined} aria-hidden />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="group"
            aria-label={label}
            onMouseEnter={() => window.clearTimeout(closeTimer.current)}
            onMouseLeave={hideSoon}
            style={{ top: pos.top, left: pos.left }}
            className="animate-pop-in fixed z-50 w-56 rounded-2xl border border-hairline bg-card p-1.5 shadow-raised print:hidden"
          >
            <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-semibold text-ink-secondary">{label}</p>
            {items.map((s) => {
              const ItemIcon = s.icon;
              const isActive = s.href === active;
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  prefetch={false}
                  onClick={() => hide()}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-3 rounded-lg px-2.5 text-[14px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40",
                    isActive ? "bg-accent-soft font-semibold text-accent" : "font-medium text-ink-secondary hover:bg-black/[0.05] hover:text-ink",
                  )}
                >
                  <ItemIcon size={17} strokeWidth={isActive ? 2.2 : 1.8} className="shrink-0" aria-hidden />
                  <span className="truncate">{s.title}</span>
                </Link>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
