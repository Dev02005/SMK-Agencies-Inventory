"use client";

import { Send, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { botAccountAnswer } from "@/app/portal/bot-actions";
import { cn } from "@/lib/cn";
import { answer, SUGGESTIONS, type BotContext, type BotReply } from "@/lib/help-bot";
import { CementBagLogo } from "./cement-bag-logo";

type Message = { id: number; from: "you" | "bot"; text?: string; reply?: BotReply };

/**
 * The customer help bot: a cement bag at the bottom left of every customer page. It answers questions about the shop
 * (prices, stock, ordering, paying, delivery, contact) from the shop's own data, and the signed-in customer's own
 * balance, orders and quotations. No AI and no internet service: plain rules (lib/help-bot.ts), so it's free.
 */
export function HelpBot({ context }: { context: BotContext }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>(() => {
    const hello = answer("hi", context);
    return hello.kind === "reply" ? [{ id: 0, from: "bot", reply: hello.reply }] : [];
  });
  const [pending, startTransition] = useTransition();
  const nextId = useRef(1);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  function ask(question: string) {
    const q = question.trim();
    if (!q || pending) return;
    const you: Message = { id: nextId.current++, from: "you", text: q };
    const result = answer(q, context);
    setText("");
    if (result.kind === "reply") {
      setMessages((m) => [...m, you, { id: nextId.current++, from: "bot", reply: result.reply }]);
      return;
    }
    setMessages((m) => [...m, you]);
    startTransition(async () => {
      let reply: BotReply;
      try {
        reply = await botAccountAnswer(result.topic);
      } catch {
        reply = { title: "Couldn't check right now", lines: ["Please try again in a moment, or call us."] };
      }
      setMessages((m) => [...m, { id: nextId.current++, from: "bot", reply }]);
    });
  }

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label={`${context.appName} help`}
          data-export-skip
          className="fixed left-3 z-40 flex print:hidden max-h-[min(72dvh,560px)] w-[min(370px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_18px_50px_rgba(15,23,42,0.22)] bottom-[calc(140px+env(safe-area-inset-bottom))]"
        >
          <header className="flex shrink-0 items-center gap-2.5 border-b border-[#eef0f3] bg-[#0c192c] px-3.5 py-3 text-white">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white">
              <CementBagLogo size={30} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold">{context.appName} help</span>
              <span className="block text-[12px] text-white/70">Answers about our products, orders and your account</span>
            </span>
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
            {pending && <p className="w-fit rounded-2xl bg-white px-3 py-2 text-[13px] text-[#64748b]">Checking your account…</p>}
          </div>

          <div className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto border-t border-[#eef0f3] bg-white px-3 pb-0.5 pt-2.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={pending}
                onClick={() => ask(s)}
                className="shrink-0 cursor-pointer rounded-full border border-[#e2e8f0] px-3 py-1 text-[12.5px] text-[#334155] hover:border-[#2747b5] hover:text-[#2747b5]"
              >
                {s}
              </button>
            ))}
          </div>
          <form
            className="flex shrink-0 items-center gap-2 bg-white p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
          >
            <input
              aria-label="Type your question"
              className="h-10 min-w-0 flex-1 rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-4 text-[14px] text-[#0f172a] outline-none focus:border-[#2747b5]"
              placeholder="Ask about price, stock, orders…"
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

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close help" : "Ask a question"}
        aria-expanded={open}
        data-export-skip
        className="fixed left-3 z-40 grid size-14 print:hidden cursor-pointer place-items-center rounded-full border border-[#e5e7eb] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.18)] transition-transform hover:scale-105 bottom-[calc(72px+env(safe-area-inset-bottom))]"
      >
        <CementBagLogo size={38} />
      </button>
    </>
  );
}
