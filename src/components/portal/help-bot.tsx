"use client";

import { LayoutGrid, Send, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { botAccountAnswer } from "@/app/portal/bot-actions";
import { cn } from "@/lib/cn";
import { answer, isTelugu, type BotContext, type BotOption, type BotReply, type Lang } from "@/lib/help-bot";
import { CementBagLogo } from "./cement-bag-logo";

type Message = { id: number; from: "you" | "bot"; text?: string; reply?: BotReply };

// ── Where the bag sits: a screen side and how far down, remembered on this device (the customer drags it) ──

const SIZE = 56;
const KEY = "ska-help-bot";
type Spot = { side: "left" | "right"; top: number };
const DEFAULT_SPOT = "right:0.85";
const spotListeners = new Set<() => void>();
const readSpot = () => {
  try {
    return window.localStorage.getItem(KEY) ?? DEFAULT_SPOT;
  } catch {
    return DEFAULT_SPOT;
  }
};
const subscribeSpot = (callback: () => void) => {
  spotListeners.add(callback);
  return () => spotListeners.delete(callback);
};
function saveSpot(spot: Spot) {
  try {
    window.localStorage.setItem(KEY, `${spot.side}:${spot.top.toFixed(3)}`);
  } catch {
    // Not remembered this time; it still moves.
  }
  spotListeners.forEach((listener) => listener());
}
function parseSpot(raw: string): Spot {
  const [side, top] = raw.split(":");
  const fraction = parseFloat(top);
  return { side: side === "left" ? "left" : "right", top: Number.isFinite(fraction) ? Math.min(0.95, Math.max(0.1, fraction)) : 0.85 };
}

/**
 * The customer help bot: a cement bag on every customer page, at the right until the customer drags it elsewhere
 * (it settles on the nearer side and stays there on this device). It talks step by step in English or Telugu, asking
 * what the customer needs with choices to tap, and answers from the shop's own data and the signed-in customer's own
 * balance, orders and quotations. No AI and no internet service: plain rules (lib/help-bot.ts), so it's free.
 */
export function HelpBot({ context }: { context: BotContext }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // English until the customer switches, or types in Telugu (then it answers in Telugu).
  const [lang, setLang] = useState<Lang>("en");
  const [messages, setMessages] = useState<Message[]>(() => {
    const hello = answer("hi", context, "en");
    return hello.kind === "reply" ? [{ id: 0, from: "bot", reply: hello.reply }] : [];
  });
  const [pending, startTransition] = useTransition();
  const nextId = useRef(1);
  const list = useRef<HTMLDivElement>(null);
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
    setDrag({ x: e.clientX - SIZE / 2, y: e.clientY - SIZE / 2 });
  }
  function onPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) {
      setOpen(true);
      return;
    }
    saveSpot({ side: e.clientX < window.innerWidth / 2 ? "left" : "right", top: Math.min(0.95, Math.max(0.1, e.clientY / window.innerHeight)) });
    setDrag(null);
  }

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  /** Sends a typed question, or a tapped choice (its label shows as what the customer said). */
  function ask(question: string, label?: string) {
    const q = question.trim();
    if (!q || pending) return;
    // A language choice, or Telugu letters typed, switches the language from here on.
    const switchTo: Lang | undefined = q === "::lang:te" ? "te" : q === "::lang:en" ? "en" : !q.startsWith("::") && isTelugu(q) ? "te" : undefined;
    const now = switchTo ?? lang;
    if (switchTo) setLang(switchTo);
    const you: Message = { id: nextId.current++, from: "you", text: label ?? q };
    const result = answer(q, context, now);
    setText("");
    if (result.kind === "reply") {
      setMessages((m) => [...m, you, { id: nextId.current++, from: "bot", reply: result.reply }]);
      return;
    }
    setMessages((m) => [...m, you]);
    startTransition(async () => {
      let reply: BotReply;
      try {
        reply = await botAccountAnswer(result.topic, now);
      } catch {
        reply =
          now === "te"
            ? { title: "ఇప్పుడు చూడలేకపోయాం", lines: ["కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి, లేదా మాకు కాల్ చేయండి."] }
            : { title: "Couldn't check right now", lines: ["Please try again in a moment, or call us."] };
      }
      setMessages((m) => [...m, { id: nextId.current++, from: "bot", reply }]);
    });
  }
  const choose = (o: BotOption) => ask(o.ask, o.label);
  const lastBot = [...messages].reverse().find((m) => m.from === "bot")?.id;

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label={`${context.appName} help`}
          data-export-skip
          className={cn(
            "fixed bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex max-h-[min(78dvh,600px)] w-[min(370px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_18px_50px_rgba(15,23,42,0.22)] print:hidden",
            spot.side === "left" ? "left-3" : "right-3",
          )}
        >
          <header className="flex shrink-0 items-center gap-2.5 border-b border-[#eef0f3] bg-[#0c192c] px-3.5 py-3 text-white">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white">
              <CementBagLogo size={30} animated />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold">{lang === "te" ? `${context.appName} సహాయం` : `${context.appName} help`}</span>
              <span className="block text-[12px] text-white/70">{lang === "te" ? "ఉత్పత్తులు, ఆర్డర్లు, మీ ఖాతా గురించి" : "About our products, orders and your account"}</span>
            </span>
            {/* The language switch: English or Telugu answers from here on. */}
            <button
              type="button"
              onClick={() => ask(lang === "en" ? "::lang:te" : "::lang:en", lang === "en" ? "తెలుగు" : "English")}
              disabled={pending}
              aria-label={lang === "en" ? "Answer in Telugu" : "Answer in English"}
              className="h-8 shrink-0 cursor-pointer rounded-full border border-white/30 px-2.5 text-[12.5px] font-semibold text-white hover:bg-white/10"
            >
              {lang === "en" ? "తెలుగు" : "EN"}
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close help" className="grid size-8 cursor-pointer place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
              <X size={18} strokeWidth={2} aria-hidden />
            </button>
          </header>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto bg-[#f6f7f9] px-3 py-3" aria-live="polite">
            {messages.map((m) =>
              m.from === "you" ? (
                <p key={m.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[#0c192c] px-3 py-2 text-[14px] text-white">
                  {m.text}
                </p>
              ) : m.reply ? (
                <div key={m.id} className="max-w-[92%] rounded-2xl rounded-bl-md border border-[#e5e7eb] bg-white px-3 py-2.5">
                  <p className="text-[14px] font-bold text-[#0f172a]">{m.reply.title}</p>
                  <ul className="mt-1 space-y-1">
                    {m.reply.lines.map((line, i) => (
                      <li key={i} className="text-[13.5px] leading-snug text-[#334155]">
                        {line}
                      </li>
                    ))}
                  </ul>
                  {/* The next steps to choose from: only under the latest answer. */}
                  {m.id === lastBot && m.reply.options && m.reply.options.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#eef0f3] pt-2.5">
                      {m.reply.options.map((o) => (
                        <button
                          key={o.ask}
                          type="button"
                          disabled={pending}
                          onClick={() => choose(o)}
                          className="cursor-pointer rounded-full border border-[#c7d2f0] bg-white px-3 py-1 text-[12.5px] font-medium text-[#2747b5] hover:bg-[#eef2fb] disabled:opacity-50"
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {m.reply.links && m.reply.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.reply.links.map((l) => (
                        <a key={l.href} href={l.href} className="rounded-full bg-[#eef2fb] px-3 py-1 text-[12.5px] font-semibold text-[#2747b5] hover:bg-[#e0e7f8]">
                          {l.label}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ) : null,
            )}
            {pending && <p className="w-fit rounded-2xl bg-white px-3 py-2 text-[13px] text-[#64748b]">{lang === "te" ? "మీ ఖాతా చూస్తున్నాం…" : "Checking your account…"}</p>}
          </div>

          <form
            className="flex shrink-0 items-center gap-2 border-t border-[#eef0f3] bg-white p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
          >
            <button
              type="button"
              onClick={() => ask("::menu", lang === "te" ? "ముఖ్య మెను" : "Menu")}
              disabled={pending}
              aria-label={lang === "te" ? "ముఖ్య మెను" : "Main menu"}
              title={lang === "te" ? "ముఖ్య మెను" : "Main menu"}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[#e2e8f0] text-[#334155] hover:border-[#2747b5] hover:text-[#2747b5]"
            >
              <LayoutGrid size={17} strokeWidth={2} aria-hidden />
            </button>
            <input
              aria-label="Type your question"
              className="h-10 min-w-0 flex-1 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-4 text-[14px] text-[#0f172a] outline-none focus:border-[#2747b5]"
              placeholder={lang === "te" ? "మీ ప్రశ్న టైప్ చేయండి…" : "Type your question…"}
              maxLength={200}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button
              type="submit"
              disabled={!text.trim() || pending}
              aria-label="Send"
              className={cn("grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[#2747b5] text-white", (!text.trim() || pending) && "opacity-40")}
            >
              <Send size={17} strokeWidth={2} aria-hidden />
            </button>
          </form>
        </section>
      )}

      {/* Hidden while the chat is open (its own × closes it); drag it to either side, tap to open. */}
      {!open && (
        <button
          type="button"
          aria-label="Ask a question (drag to move)"
          title="Ask a question (drag to move)"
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
            "fixed z-40 grid cursor-grab touch-none select-none place-items-center rounded-full border border-[#e5e7eb] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.18)] transition-transform print:hidden",
            drag ? "scale-110 cursor-grabbing" : "hover:scale-105",
          )}
          style={
            drag
              ? { left: drag.x, top: drag.y, width: SIZE, height: SIZE }
              : { [spot.side]: 12, top: `clamp(76px, calc(${spot.top * 100}dvh - ${SIZE / 2}px), calc(100dvh - 136px))`, width: SIZE, height: SIZE }
          }
        >
          <CementBagLogo size={40} animated />
        </button>
      )}
    </>
  );
}
