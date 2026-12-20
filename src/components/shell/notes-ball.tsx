"use client";

import { Bell, BellRing, Calculator, Check, Delete, Home, NotebookPen, Package, Trash2, Truck, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { deleteQuickNote, listQuickNotes, markQuickNoteDone, saveQuickNote } from "@/app/(app)/quick-note-actions";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { calculate, cleanSum, sumProblem } from "@/lib/calculate";
import { cn } from "@/lib/cn";
import type { QuickNote } from "@/lib/data";
import type { Role } from "@/lib/data/types";
import { formatNumber } from "@/lib/format";
import { NOTES_CHANGE_EVENT, notifyNotesChanged } from "@/lib/notes-events";
import { quickAddItems, toneClasses, type Tone } from "@/lib/sections";
import { DatePicker } from "@/components/ui/date-picker";
import { TimeSelect } from "@/components/ui/time-select";

const SIZE = 52;
const KEY = "ska-notes-ball";

// ── Where the ball sits: a screen side and how far down, remembered on this device ───────────────────────────────

type Spot = { side: "left" | "right"; top: number };
const DEFAULT_SPOT = "right:0.7";
const spotListeners = new Set<() => void>();

const readSpot = () => {
  try {
    return window.localStorage.getItem(KEY) ?? DEFAULT_SPOT;
  } catch {
    return DEFAULT_SPOT;
  }
};

function saveSpot(spot: Spot) {
  try {
    window.localStorage.setItem(KEY, `${spot.side}:${spot.top.toFixed(3)}`);
  } catch {
    // Not remembered this time; the ball still moves.
  }
  spotListeners.forEach((listener) => listener());
}

const subscribeSpot = (callback: () => void) => {
  spotListeners.add(callback);
  return () => spotListeners.delete(callback);
};

function parseSpot(raw: string): Spot {
  const [side, top] = raw.split(":");
  const fraction = parseFloat(top);
  return { side: side === "left" ? "left" : "right", top: Number.isFinite(fraction) ? Math.min(0.9, Math.max(0.1, fraction)) : 0.7 };
}

// ── Shortcuts: the Quick add list for the role, plus a few places people go often ────────────────────────────────

type Shortcut = { label: string; href: string; icon: LucideIcon; tone: Tone; roles: Role[] };
const places: Shortcut[] = [
  { label: "Home", href: "/", icon: Home, tone: "grey", roles: ["owner", "office", "godown", "field"] },
  { label: "Godown stock", href: "/stock", icon: Package, tone: "amber", roles: ["owner", "office", "godown"] },
  { label: "Lorry purchase", href: "/purchases/lorries/new", icon: Truck, tone: "purple", roles: ["owner"] },
  { label: "Lorry sales", href: "/sales/lorries", icon: Truck, tone: "purple", roles: ["owner"] },
  { label: "Notifications", href: "/notifications", icon: Bell, tone: "teal", roles: ["owner", "office", "godown", "field"] },
];

type Tab = "notes" | "shortcuts" | "calculator";

/**
 * A small floating ball on every screen, like the assistive ball on a phone: drag it to either side, tap it for quick
 * notes (saved for the signed-in person, on every device), shortcuts for their role and a calculator.
 */
export function NotesBall({ role }: { role: Role }) {
  const spot = parseSpot(useSyncExternalStore(subscribeSpot, readSpot, () => DEFAULT_SPOT));
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("notes");
  const [notes, setNotes] = useState<QuickNote[] | null>(null);
  const [, startLoading] = useTransition();
  useReminderToasts(notes, setNotes);

  function updateNotes(next: QuickNote[]) {
    setNotes(next);
    notifyNotesChanged(next);
  }

  useEffect(() => {
    const onExternal = (e: Event) => {
      const detail = (e as CustomEvent<QuickNote[]>).detail;
      if (Array.isArray(detail)) setNotes(detail);
    };
    window.addEventListener(NOTES_CHANGE_EVENT, onExternal);
    return () => window.removeEventListener(NOTES_CHANGE_EVENT, onExternal);
  }, []);

  function show() {
    setOpen(true);
    startLoading(async () => setNotes(await listQuickNotes()));
  }

  function onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current;
    if (!s) return;
    if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
    s.moved = true;
    setDrag({ x: e.clientX - SIZE / 2, y: e.clientY - SIZE / 2 });
  }
  function onPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) {
      show();
      return;
    }
    // Let go: it settles on the nearer side, where it was dropped.
    saveSpot({ side: e.clientX < window.innerWidth / 2 ? "left" : "right", top: Math.min(0.9, Math.max(0.1, e.clientY / window.innerHeight)) });
    setDrag(null);
  }

  return (
    <>
      <button
        type="button"
        aria-label="Notes and shortcuts"
        title="Notes and shortcuts (drag to move)"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          start.current = null;
          setDrag(null);
        }}
        // Pointer taps open it above; this is for the keyboard (Enter or Space).
        onClick={(e) => {
          if (e.detail === 0) show();
        }}
        className={cn(
          "fixed z-40 grid touch-none select-none place-items-center rounded-full bg-ink/75 text-white shadow-raised ring-4 ring-white/40 backdrop-blur transition-[opacity,transform] print:hidden",
          drag ? "scale-110 opacity-100" : "opacity-70 hover:opacity-100",
          open && "hidden",
        )}
        style={
          drag
            ? { left: drag.x, top: drag.y, width: SIZE, height: SIZE }
            : { [spot.side]: 8, top: `clamp(72px, calc(${spot.top * 100}dvh - ${SIZE / 2}px), calc(100dvh - 140px))`, width: SIZE, height: SIZE }
        }
      >
        <span className="grid size-8 place-items-center rounded-full bg-white/20">
          <NotebookPen size={18} strokeWidth={2} aria-hidden />
        </span>
      </button>
      {open && <Panel role={role} tab={tab} onTab={setTab} notes={notes} onNotes={updateNotes} onClose={() => setOpen(false)} />}
    </>
  );
}

// ── Reminders: a toast when one comes due while the app is open; the bell lists every due one ─────────────────────

const ANNOUNCED_KEY = "ska-reminders-announced";
const DAY_MS = 86_400_000;

function readAnnounced(): string[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(ANNOUNCED_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function markAnnounced(id: string) {
  try {
    window.localStorage.setItem(ANNOUNCED_KEY, JSON.stringify([...readAnnounced().filter((x) => x !== id), id].slice(-100)));
  } catch {
    // Not remembered; at worst the same reminder shows once more.
  }
}

/** Loads the notes once, then toasts each reminder as it comes due (or at once, if it came due in the last day unseen). */
function useReminderToasts(notes: QuickNote[] | null, setNotes: (notes: QuickNote[]) => void) {
  const toast = useToast();

  useEffect(() => {
    let live = true;
    void listQuickNotes().then((list) => {
      if (live) setNotes(list);
    });
    return () => {
      live = false;
    };
  }, [setNotes]);

  useEffect(() => {
    if (!notes) return;
    const announced = new Set(readAnnounced());
    const now = Date.now();
    const timers: number[] = [];
    const due = (n: QuickNote) => {
      markAnnounced(`${n.id}@${n.remindAt}`);
      toast(`Reminder: ${n.text.length > 120 ? `${n.text.slice(0, 120)}…` : n.text}`);
    };
    let delay = 0;
    for (const n of notes) {
      if (!n.remindAt || n.done || announced.has(`${n.id}@${n.remindAt}`)) continue;
      const at = Date.parse(n.remindAt);
      if (at <= now && now - at < DAY_MS) {
        // Missed while away: shown one after another, a few seconds apart, so each can be read.
        timers.push(window.setTimeout(() => due(n), delay));
        delay += 5500;
      } else if (at > now && at - now < DAY_MS) {
        timers.push(window.setTimeout(() => due(n), at - now));
      }
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [notes, toast]);
}

/** "2026-12-08T17:30" for a datetime-local input, in this device's time. */
function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Quick picks for a reminder: in an hour, this evening (while it's still ahead), tomorrow morning. */
function reminderPicks(now: Date): { label: string; at: Date }[] {
  const inHour = new Date(now.getTime() + 3_600_000);
  inHour.setSeconds(0, 0);
  const evening = new Date(now);
  evening.setHours(18, 0, 0, 0);
  const morning = new Date(now);
  morning.setDate(morning.getDate() + 1);
  morning.setHours(9, 0, 0, 0);
  return [
    { label: "In 1 hour", at: inHour },
    ...(evening.getTime() - now.getTime() > 3_600_000 ? [{ label: "This evening, 6 pm", at: evening }] : []),
    { label: "Tomorrow, 9 am", at: morning },
  ];
}

const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

/** "Today, 5:00 pm", "Tomorrow, 9:00 am" or "12 Dec, 9:00 am". */
function whenLabel(iso: string) {
  const at = new Date(iso);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(at) - start(new Date())) / DAY_MS);
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday" : dayMonth.format(at);
  return `${day}, ${clock.format(at)}`;
}

function Panel({
  role,
  tab,
  onTab,
  notes,
  onNotes,
  onClose,
}: {
  role: Role;
  tab: Tab;
  onTab: (tab: Tab) => void;
  notes: QuickNote[] | null;
  onNotes: (notes: QuickNote[]) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 print:hidden" role="dialog" aria-modal="true" aria-label="Notes and shortcuts">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/25" onClick={onClose} />
      <div className="animate-fade-up absolute left-1/2 top-1/2 flex max-h-[min(600px,calc(100dvh-96px))] w-[min(400px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-sheet border border-hairline bg-card p-4 shadow-raised">
        <div className="mb-3 flex items-center gap-2">
          <Segmented
            label="Show"
            className="flex-1"
            value={tab}
            onChange={onTab}
            options={[
              { value: "notes", label: "Notes" },
              { value: "shortcuts", label: "Shortcuts" },
              { value: "calculator", label: "Calculator" },
            ]}
          />
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full bg-hairline text-ink-secondary">
            <X size={16} strokeWidth={2} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === "notes" && <Notes notes={notes} onNotes={onNotes} />}
          {tab === "shortcuts" && <Shortcuts role={role} onPick={onClose} />}
          {tab === "calculator" && <CalculatorPad />}
        </div>
      </div>
    </div>
  );
}

const noteTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

type NoteView = "all" | "reminders" | "done";

/** The notes list with its writer (also on Personal › Notes & reminders, kept in step through NOTES_CHANGE_EVENT). */
export function Notes({ notes, onNotes }: { notes: QuickNote[] | null; onNotes: (notes: QuickNote[]) => void }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [remind, setRemind] = useState(false);
  const [remindAt, setRemindAt] = useState("");
  const [view, setView] = useState<NoteView>("all");
  const [pending, startTransition] = useTransition();
  // Ticks each half minute, so a reminder turns red ("Due") as its time passes with the panel open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  function openReminder() {
    setRemind(true);
    if (!remindAt) setRemindAt(toLocalInput(reminderPicks(new Date())[0].at));
  }

  function save() {
    if (!text.trim() || pending) return;
    let when: string | undefined;
    if (remind) {
      const ms = remindAt ? new Date(remindAt).getTime() : NaN;
      if (!Number.isFinite(ms)) {
        toast("Pick the date and time for the reminder.");
        return;
      }
      if (ms <= Date.now()) {
        toast("Pick a reminder time later than now.");
        return;
      }
      when = new Date(ms).toISOString();
    }
    startTransition(async () => {
      const result = await saveQuickNote(text, when);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      onNotes([result.note, ...(notes ?? [])]);
      setText("");
      setRemind(false);
      setRemindAt("");
      toast(when ? `Note saved. Reminder set for ${whenLabel(when)}.` : "Note saved.");
    });
  }

  function setDone(n: QuickNote, done: boolean) {
    startTransition(async () => {
      if (!(await markQuickNoteDone(n.id, done))) {
        toast("That note was deleted.");
        return;
      }
      onNotes((notes ?? []).map((x) => (x.id === n.id ? { ...x, done } : x)));
    });
  }

  const reminders = (notes ?? []).filter((n) => n.remindAt && !n.done);
  const shown = (notes ?? [])
    .filter((n) => (view === "reminders" ? n.remindAt && !n.done : view === "done" ? n.done : true))
    // Reminders: the soonest first. Otherwise oldest first, ticked-off notes after the rest.
    .sort((a, b) => (view === "reminders" ? a.remindAt!.localeCompare(b.remindAt!) : Number(Boolean(a.done)) - Number(Boolean(b.done)) || a.at.localeCompare(b.at)));

  return (
    <div>
      <textarea
        aria-label="New note"
        rows={3}
        maxLength={1000}
        autoFocus
        className={cn(inputClass, "h-auto resize-none py-3")}
        placeholder="Write a note…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
        }}
      />
      {remind && (
        <div className="mt-2 rounded-2xl bg-accent-soft/60 p-3">
          <div className="flex items-center gap-2">
            <BellRing size={16} strokeWidth={1.9} className="shrink-0 text-accent" aria-hidden />
            {/* The app's calendar and time list, not the browser's date-time box. remindAt is "YYYY-MM-DDTHH:mm". */}
            <div className="grid flex-1 grid-cols-[1.3fr_1fr] gap-2">
              <DatePicker
                label="Remind me on"
                aria-label="Remind me on"
                className="bg-card"
                value={remindAt.slice(0, 10)}
                min={toLocalInput(new Date()).slice(0, 10)}
                onChange={(day) => day && setRemindAt(`${day}T${remindAt.slice(11, 16) || "09:00"}`)}
              />
              <TimeSelect
                label="Remind me at"
                value={remindAt.slice(11, 16)}
                onChange={(time) => setRemindAt(`${remindAt.slice(0, 10) || toLocalInput(new Date()).slice(0, 10)}T${time}`)}
              />
            </div>
            <button type="button" aria-label="No reminder" onClick={() => setRemind(false)} className="grid size-8 shrink-0 place-items-center rounded-full text-ink-secondary hover:bg-card">
              <X size={15} strokeWidth={2} aria-hidden />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {reminderPicks(new Date()).map((p) => {
              const value = toLocalInput(p.at);
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setRemindAt(value)}
                  className={cn(
                    "h-8 rounded-full px-3 text-[13px] font-medium transition-colors",
                    remindAt === value ? "bg-accent text-white" : "bg-card text-ink hover:bg-hairline/60",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        {remind ? (
          <span className="text-[13px] text-ink-secondary">{remindAt ? `Reminder: ${whenLabel(new Date(remindAt).toISOString())}` : "Pick a time"}</span>
        ) : (
          <button type="button" onClick={openReminder} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-accent hover:bg-accent-soft">
            <BellRing size={16} strokeWidth={1.9} aria-hidden />
            Add reminder
          </button>
        )}
        <Button disabled={!text.trim() || pending} onClick={save}>
          {pending ? "Saving…" : remind ? "Save with reminder" : "Save note"}
        </Button>
      </div>
      {notes !== null && notes.length > 0 && (
        <Segmented
          label="Notes to show"
          className="mt-4"
          value={view}
          onChange={setView}
          options={[
            { value: "all", label: "All" },
            { value: "reminders", label: reminders.length ? `Reminders (${reminders.length})` : "Reminders" },
            { value: "done", label: "Done" },
          ]}
        />
      )}
      {notes === null ? (
        <p className="py-4 text-center text-[13px] text-ink-secondary">Loading your notes…</p>
      ) : notes.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-ink-secondary">No notes yet. They are saved for you and show on every device.</p>
      ) : shown.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-ink-secondary">
          {view === "reminders" ? "No reminders waiting. Tap Add reminder when you write a note." : "Nothing ticked off yet."}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {shown.map((n) => {
            const overdue = Boolean(n.remindAt && !n.done && Date.parse(n.remindAt) <= now);
            return (
              <li key={n.id} className={cn("flex items-start gap-2 rounded-2xl px-3 py-2.5", n.done ? "bg-card-subtle" : "bg-warning-soft/50")}>
                <button
                  type="button"
                  aria-label={n.done ? "Mark as not done" : "Mark as done"}
                  title={n.done ? "Mark as not done" : "Mark as done"}
                  onClick={() => setDone(n, !n.done)}
                  className={cn(
                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors",
                    n.done ? "border-good bg-good text-white" : "border-ink-tertiary/60 bg-card text-transparent hover:border-good hover:text-good",
                  )}
                >
                  <Check size={13} strokeWidth={3} aria-hidden />
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn("whitespace-pre-wrap break-words text-[15px]", n.done ? "text-ink-tertiary line-through" : "text-ink")}>{n.text}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-secondary">
                    <span>{noteTime.format(new Date(n.at))}</span>
                    {n.remindAt && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                          n.done ? "bg-hairline/60 text-ink-tertiary" : overdue ? "bg-danger-soft text-danger" : "bg-accent-soft text-accent",
                        )}
                      >
                        <BellRing size={12} strokeWidth={2} aria-hidden />
                        {overdue ? `Due ${whenLabel(n.remindAt)}` : whenLabel(n.remindAt)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Delete note"
                  className="grid size-8 shrink-0 place-items-center rounded-full text-ink-secondary hover:bg-card hover:text-danger"
                  onClick={() =>
                    startTransition(async () => {
                      if (await deleteQuickNote(n.id)) onNotes(notes.filter((x) => x.id !== n.id));
                      else toast("That note was already deleted.");
                    })
                  }
                >
                  <Trash2 size={16} strokeWidth={1.9} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Shortcuts({ role, onPick }: { role: Role; onPick: () => void }) {
  const items = [...places, ...quickAddItems].filter((item) => item.roles.includes(role));
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={`${item.label}-${item.href}`}
            href={item.href}
            onClick={onPick}
            className="flex flex-col items-center gap-2 rounded-2xl px-2 py-3 text-center text-[13px] text-ink hover:bg-card-subtle"
          >
            <span className={cn("grid size-11 place-items-center rounded-full", toneClasses[item.tone])}>
              <Icon size={21} strokeWidth={1.75} aria-hidden />
            </span>
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

const keys = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "%", "+"];

function CalculatorPad() {
  const toast = useToast();
  const [sum, setSum] = useState("");
  const result = calculate(sum);

  // Everything typed, pasted or tapped goes through cleanSum: numbers and signs only, never two signs in a row.
  function change(next: string) {
    const cleaned = cleanSum(next);
    if (cleaned.dropped) toast("Only numbers and + − × ÷ % ( ) can go in a sum.");
    setSum(cleaned.sum);
  }
  function equals() {
    const problem = sumProblem(sum);
    if (problem) {
      toast(problem);
      return;
    }
    if (result !== null) setSum(String(result).replace(/-/g, "−"));
  }
  return (
    <div>
      <div className="rounded-2xl bg-card-subtle px-4 py-3">
        <input
          aria-label="Sum"
          className="w-full bg-transparent text-right text-[17px] tabular-nums text-ink-secondary outline-none"
          value={sum}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === "=") {
              e.preventDefault();
              equals();
            }
          }}
          placeholder="200 × 360 + 3000"
          inputMode="decimal"
        />
        <p className="mt-1 flex items-center justify-end gap-1.5 text-right text-[30px] font-semibold tabular-nums tracking-[-0.4px] text-ink">
          <Calculator size={18} strokeWidth={1.9} className="text-ink-tertiary" aria-hidden />
          {result === null ? "–" : formatNumber(result, 2)}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => change(sum + k)}
            className={cn("h-12 rounded-2xl text-[19px] font-medium", /\d|\./.test(k) ? "bg-hairline/60 text-ink hover:bg-hairline" : "bg-accent-soft text-accent hover:bg-accent/15")}
          >
            {k}
          </button>
        ))}
        <button type="button" onClick={() => setSum("")} className="col-span-2 h-12 rounded-2xl bg-hairline/60 text-[15px] font-medium text-ink hover:bg-hairline">
          Clear
        </button>
        <button type="button" aria-label="Delete last" onClick={() => setSum((s) => s.slice(0, -1))} className="grid h-12 place-items-center rounded-2xl bg-hairline/60 text-ink hover:bg-hairline">
          <Delete size={20} strokeWidth={1.9} aria-hidden />
        </button>
        <button type="button" onClick={equals} className="h-12 rounded-2xl bg-accent text-[19px] font-semibold text-white hover:bg-accent-hover">
          =
        </button>
      </div>
    </div>
  );
}
