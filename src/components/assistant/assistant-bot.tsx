"use client";

import { Mic, RotateCcw, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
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

/** Questions to start from: the business at a glance. */
const SUGGESTIONS = ["How were today's sales?", "Who owes us the most?", "How much cash is with the staff?", "Which stock is running low?", "Summarise this month's expenses"];

/**
 * The admin's own assistant: a chat in a corner box, bottom-left (the notes button sits on the right), taller than it
 * is wide. It answers once the API key is connected on the server; until then it says so. The conversation is kept for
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
          onClick={() => setOpen(true)}
          aria-label="Open your assistant"
          className="fixed bottom-[calc(84px+env(safe-area-inset-bottom))] left-4 z-40 flex items-center gap-2 rounded-full bg-accent p-1.5 text-[14px] font-medium text-white shadow-raised transition-transform hover:scale-[1.03] sm:pr-4 md:bottom-6 md:left-[96px] lg:left-[280px]"
        >
          <Mascot className="size-11 ring-2 ring-white" />
          <span className="hidden sm:inline">Assistant</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Your assistant"
          className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-3 z-50 flex h-[min(560px,calc(100dvh-140px))] w-[min(360px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border border-hairline bg-card shadow-raised md:bottom-6 md:left-[96px] lg:left-[280px] md:h-[min(640px,calc(100dvh-48px))] md:w-[390px]"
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
