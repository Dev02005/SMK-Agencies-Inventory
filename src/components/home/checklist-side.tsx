"use client";

import { ListChecks, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import type { ChecklistView, DailyTask } from "@/lib/data";
import { cn } from "@/lib/cn";
import { ChecklistBoard } from "./checklist-board";
import { taskCount } from "./tasks-panel";

const STORAGE_KEY = "ska-home-activity-tab-y";
const DEFAULT_TOP = "0.38";
const listeners = new Set<() => void>();
const emptySubscribe = () => () => {};

function readTop(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? DEFAULT_TOP;
  } catch {
    return DEFAULT_TOP;
  }
}

function saveTop(fraction: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY, Math.min(0.92, Math.max(0.08, fraction)).toFixed(3));
  } catch {
    // Not persisted on this device; position still updates in memory if needed.
  }
  listeners.forEach((l) => l());
}

function subscribeTop(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function parseTop(raw: string): number {
  const n = parseFloat(raw);
  return Number.isFinite(n) ? Math.min(0.92, Math.max(0.08, n)) : 0.38;
}

function clampDragTop(top: number, height: number): number {
  const minTop = 64;
  const maxTop = Math.max(minTop, window.innerHeight - height - 72);
  return Math.min(maxTop, Math.max(minTop, top));
}

/**
 * A small tab attached to the right edge of the owner's home dashboard screen: today's personal activities done out of
 * how many, today's tasks counted in. Portals to document.body so it stays docked to the viewport edge and can be dragged vertically anywhere on
 * the right side of the screen.
 */
export function ChecklistSide({ lists, tasks, today }: { lists: ChecklistView[]; tasks: DailyTask[]; today: string }) {
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [open, setOpen] = useState(false);
  const topFraction = parseTop(useSyncExternalStore(subscribeTop, readTop, () => DEFAULT_TOP));
  const [dragTop, setDragTop] = useState<number | null>(null);
  const dragRef = useRef<{ pointerY: number; startTop: number; height: number; moved: boolean; slop: number } | null>(null);

  const daily = lists.find((l) => l.cadence === "daily");
  const todays = taskCount(tasks, today);
  const done = (daily?.items.filter((i) => i.done).length ?? 0) + todays.done;
  const total = (daily?.items.length ?? 0) + todays.total;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    // A finger wobbles more than a mouse: a touch only becomes a drag past 12px, so a tap always opens the list.
    dragRef.current = { pointerY: e.clientY, startTop: rect.top, height: rect.height, moved: false, slop: e.pointerType === "mouse" ? 6 : 12 };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    if (!state) return;
    const dy = e.clientY - state.pointerY;
    if (!state.moved && Math.abs(dy) < state.slop) return;
    state.moved = true;
    setDragTop(clampDragTop(state.startTop + dy, state.height));
  }

  function onPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const state = dragRef.current;
    dragRef.current = null;
    if (!state) return;
    if (!state.moved) {
      setOpen(true);
      return;
    }
    const finalTop = clampDragTop(state.startTop + (e.clientY - state.pointerY), state.height);
    saveTop((finalTop + state.height / 2) / window.innerHeight);
    setDragTop(null);
  }

  function onPointerCancel() {
    dragRef.current = null;
    setDragTop(null);
  }

  if (!isClient) return null;

  return createPortal(
    <>
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClick={(e) => {
          if (e.detail === 0) setOpen(true);
        }}
        aria-label={`My activities: ${done} of ${total} done today. Drag up or down along the right edge to reposition.`}
        title="My activities (drag up or down)"
        className={cn(
          "fixed right-0 z-30 flex touch-none select-none flex-col items-center gap-1 rounded-l-2xl border border-r-0 border-hairline bg-card px-2 py-2.5 shadow-md transition-colors active:bg-card-subtle md:hover:bg-card-subtle print:hidden",
          dragTop !== null ? "cursor-grabbing scale-[1.03] shadow-lg" : "cursor-grab",
          open && "hidden",
          done === total && total > 0 ? "text-good" : "text-accent",
        )}
        style={{
          top:
            dragTop !== null
              ? `${dragTop}px`
              : `clamp(64px, calc(${topFraction * 100}dvh - 30px), calc(100dvh - 136px))`,
        }}
      >
        <span aria-hidden className="mb-0.5 h-1 w-4 rounded-full bg-divider/90" />
        <ListChecks size={20} strokeWidth={2} aria-hidden />
        <span className="text-[11px] font-semibold tabular-nums">
          {done}/{total}
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-ink/25" onClick={() => setOpen(false)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="checklist-title"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[420px] flex-col bg-page shadow-2xl animate-panel-in"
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
              <ChecklistBoard lists={lists} tasks={tasks} today={today} compact />
            </div>
          </aside>
        </div>
      )}
    </>,
    document.body,
  );
}
