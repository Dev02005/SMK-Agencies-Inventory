"use client";

import { Mic, RotateCcw, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { speechRecognitionCtor, type SpeechRecognitionLike } from "@/components/ui/voice-search";
import { cn } from "@/lib/cn";
import { askAssistantAction, type AssistantTurn } from "./actions";

type Line = AssistantTurn & { id: number; failed?: boolean };

const STORE = "ska-assistant-chat";

/** The admin side's own mascot: the SKA cement bag in a hard hat, a short silent loop (public/assistant/ska-mascot.mp4). */
function Mascot({ className }: { className?: string }) {
  return (
    <video
      src="/assistant/ska-mascot.mp4"
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      aria-hidden
      className={cn("shrink-0 rounded-full bg-[#9fd8d0] object-cover", className)}
    />
  );
}

// ── Where the mascot sits: always on the right edge, below the notes button; the admin can drag it up or down and
// this device remembers how far down. ──
const SIZE = 60;
const SPOT_KEY = "ska-admin-assistant";
const DEFAULT_SPOT = "right:0.85";
type Spot = { side: "left" | "right"; top: number };
const spotListeners = new Set<() => void>();
const readSpot = () => {
  try {
    return window.localStorage.getItem(SPOT_KEY) ?? DEFAULT_SPOT;
  } catch {
    return DEFAULT_SPOT;
  }
};
const subscribeSpot = (callback: () => void) => {
  spotListeners.add(callback);
  return () => spotListeners.delete(callback);
};
function saveSpot(value: string) {
  try {
    window.localStorage.setItem(SPOT_KEY, value);
  } catch {
    // Not remembered this time; it still works.
  }
  spotListeners.forEach((l) => l());
}
function parseSpot(raw: string): Spot {
  const top = raw.split(":")[1];
  const fraction = parseFloat(top);
  return { side: "right", top: Number.isFinite(fraction) ? Math.min(0.95, Math.max(0.1, fraction)) : 0.85 };
}

/** Questions to start from: the business at a glance. */
const SUGGESTIONS = ["How were today's sales?", "Who owes us the most?", "How much cash is with the staff?", "Which stock is running low?", "Summarise this month's expenses"];

/**
 * The admin's own assistant: the SKA mascot floating at the right edge of the screen (drag it up or down, tap to open),
 * and a chat in a corner box at the bottom right, taller than it is wide. It answers once the API key is connected on the server; until then it says so. The conversation is kept for
 * this browser tab only.
 */
export function AssistantBot({ connected, firstName }: { connected: boolean; firstName: string }) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "[]") as Line[];
      return Array.isArray(saved) ? saved.filter((l) => l && typeof l.text === "string") : [];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState("");
  const [thinking, startThinking] = useTransition();
  const [listening, setListening] = useState(false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  // Message ids: one more than the highest so far, so a kept chat never repeats one.
  const lastId = useRef(0);
  const nextId = () => (lastId.current = Math.max(lastId.current, ...lines.map((l) => l.id)) + 1);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const spot = parseSpot(useSyncExternalStore(subscribeSpot, readSpot, () => DEFAULT_SPOT));
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  // A tap opens it; a drag (past a few pixels) moves it, and letting go settles it on the nearer side.
  function onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current;
    if (!s) return;
    if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
    s.moved = true;
    // Up and down only: it stays on the right edge.
    setDrag({ x: window.innerWidth - SIZE - 12, y: e.clientY - SIZE / 2 });
  }
  function onPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) {
      setOpen(true);
      return;
    }
    saveSpot(`right:${Math.min(0.95, Math.max(0.1, e.clientY / window.innerHeight)).toFixed(3)}`);
    setDrag(null);
  }

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(lines.slice(-40)));
    } catch {
      /* private window: the chat just isn't kept */
    }
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lines, thinking]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function ask(text: string) {
    const question = text.trim();
    if (!question || thinking) return;
    const next: Line[] = [...lines, { id: nextId(), role: "user", text: question }];
    setLines(next);
    setDraft("");
    startThinking(async () => {
      const result = await askAssistantAction(next.filter((l) => !l.failed).map(({ role, text: t }) => ({ role, text: t })));
      const id = nextId();
      setLines((now) => [...now, result.ok ? { id, role: "assistant", text: result.reply } : { id, role: "assistant", text: result.error, failed: true }]);
    });
  }

  function listen() {
    const Ctor = speechRecognitionCtor();
    if (!Ctor) return;
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const r = new Ctor();
    r.lang = "en-IN";
    r.interimResults = true;
    let heard = "";
    r.onresult = (e) => {
      heard = Array.from(e.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ");
      setDraft(heard);
    };
    r.onend = () => {
      setListening(false);
      recognition.current = null;
      if (heard.trim()) ask(heard);
    };
    r.onerror = () => setListening(false);
    recognition.current = r;
    setListening(true);
    r.start();
  }

  return (
    <div className="print:hidden">
      {!open && (
        <button
          type="button"
          aria-label="Open your assistant (drag to move)"
          title="Your assistant (drag to move)"
          data-export-skip
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            start.current = null;
            setDrag(null);
          }}
          // Pointer taps open it above; this is for the keyboard (Enter or Space).
          onClick={(e) => {
            if (e.detail === 0) setOpen(true);
          }}
          className={cn(
            "fixed z-40 grid cursor-grab touch-none select-none place-items-center overflow-hidden rounded-full border-2 border-white bg-[#9fd8d0] shadow-[0_8px_24px_rgba(15,23,42,0.22)] transition-transform",
            drag ? "scale-110 cursor-grabbing" : "hover:scale-105",
          )}
          style={
            drag
              ? { left: drag.x, top: drag.y, width: SIZE, height: SIZE }
              : { [spot.side]: 12, top: `clamp(76px, calc(${spot.top * 100}dvh - ${SIZE / 2}px), calc(100dvh - 140px))`, width: SIZE, height: SIZE }
          }
        >
          <Mascot className="pointer-events-none size-full" />
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Your assistant"
          className={cn(
            "fixed bottom-[calc(76px+env(safe-area-inset-bottom))] z-50 flex h-[min(560px,calc(100dvh-140px))] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border border-hairline bg-card shadow-raised md:bottom-6 md:h-[min(640px,calc(100dvh-48px))] md:w-[390px]",
            "right-3 md:right-6",
          )}
        >
          <header className="flex items-center gap-3 border-b border-hairline bg-accent px-4 py-3 text-white">
            <Mascot className="size-10 ring-2 ring-white/70" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">Your assistant</p>
              <p className="flex items-center gap-1.5 text-[12px] text-white/85">
                <span className={cn("size-2 rounded-full", connected ? "bg-good" : "bg-warning")} aria-hidden />
                {connected ? "Connected" : "Not connected yet"}
              </p>
            </div>
            {lines.length > 0 && (
              <button type="button" onClick={() => setLines([])} aria-label="Start a new chat" title="New chat" className="grid size-8 place-items-center rounded-full hover:bg-white/15">
                <RotateCcw size={16} aria-hidden />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-8 place-items-center rounded-full hover:bg-white/15">
              <X size={18} aria-hidden />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {lines.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-tl-md bg-card-subtle px-3.5 py-2.5 text-[14px] text-ink">
                  Hello {firstName}. Ask me about sales, money, stock or your staff.
                  {!connected && <span className="mt-1 block text-[13px] text-ink-secondary">I&apos;ll start answering once the API key is connected.</span>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-hairline bg-card px-3 py-1.5 text-left text-[13px] text-ink-secondary hover:border-accent hover:text-accent">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {lines.map((l) => (
              <div key={l.id} className={cn("flex", l.role === "user" ? "justify-end" : "justify-start")}>
                <p
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed",
                    l.role === "user" ? "rounded-tr-md bg-accent text-white" : l.failed ? "rounded-tl-md bg-warning-soft text-ink" : "rounded-tl-md bg-card-subtle text-ink",
                  )}
                >
                  {l.text}
                </p>
              </div>
            ))}
            {thinking && (
              <div className="flex gap-1 px-1 py-2" aria-label="Thinking">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-2 animate-bounce rounded-full bg-ink-tertiary" style={{ animationDelay: `${i * 120}ms` }} />
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="flex items-end gap-2 border-t border-hairline p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  ask(draft);
                }
              }}
              placeholder={listening ? "Listening…" : "Ask anything…"}
              aria-label="Your question"
              maxLength={4000}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-hairline bg-card-subtle px-3.5 py-2.5 text-[14px] text-ink outline-none focus:border-accent"
            />
            {draft.trim() ? (
              <button type="submit" disabled={thinking} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-white disabled:opacity-50">
                <SendHorizontal size={18} aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                onClick={listen}
                aria-label={listening ? "Stop listening" : "Ask by voice"}
                className={cn("grid size-11 shrink-0 place-items-center rounded-full", listening ? "animate-pulse bg-danger text-white" : "bg-card-subtle text-ink-secondary hover:text-accent")}
              >
                <Mic size={18} aria-hidden />
              </button>
            )}
          </form>
        </section>
      )}
    </div>
  );
}
