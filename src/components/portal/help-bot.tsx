"use client";

import { LayoutGrid, Mic, Send, Square, Volume2, X } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { botAccountAnswer } from "@/app/portal/bot-actions";
import { speechRecognitionCtor, useVoiceSupported, type SpeechRecognitionLike } from "@/components/ui/voice-search";
import { cn } from "@/lib/cn";
import { answer, isTelugu, type BotContext, type BotOption, type BotReply, type Lang } from "@/lib/help-bot";
import { CementBagLogo } from "./cement-bag-logo";

type Message = { id: number; from: "you" | "bot"; text?: string; reply?: BotReply; voice?: boolean };

// ── Where the bag sits: a screen side and how far down, remembered on this device (the customer drags it) ──

const SIZE = 56;
const KEY = "ska-help-bot";
const SEEN_KEY = "ska-help-bot-seen";
type Spot = { side: "left" | "right"; top: number };
const DEFAULT_SPOT = "right:0.85";
const listeners = new Set<() => void>();
const readStored = (key: string, fallback: string) => {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};
const readSpot = () => readStored(KEY, DEFAULT_SPOT);
const readSeen = () => readStored(SEEN_KEY, "") === "1";
const subscribe = (callback: () => void) => {
  listeners.add(callback);
  return () => listeners.delete(callback);
};
function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Not remembered this time; it still works.
  }
  listeners.forEach((listener) => listener());
}
function parseSpot(raw: string): Spot {
  const [side, top] = raw.split(":");
  const fraction = parseFloat(top);
  return { side: side === "left" ? "left" : "right", top: Number.isFinite(fraction) ? Math.min(0.95, Math.max(0.1, fraction)) : 0.85 };
}

// ── The visible part of the screen (it shrinks when the phone keyboard opens), so the chat always fits above it ──

const subscribeViewport = (callback: () => void) => {
  const v = window.visualViewport;
  if (!v) return () => {};
  v.addEventListener("resize", callback);
  v.addEventListener("scroll", callback);
  return () => {
    v.removeEventListener("resize", callback);
    v.removeEventListener("scroll", callback);
  };
};
const readViewport = () => {
  const v = window.visualViewport;
  return v ? `${Math.round(v.height)}:${Math.round(v.offsetTop)}:${window.innerHeight}` : "";
};
const neverChanges = () => () => {};
const canSpeakNow = () => "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

// ── Words for the chat itself (the answers come from lib/help-bot.ts) ──

const W = {
  en: {
    help: (app: string) => `${app} help`,
    about: "Prices, stock, orders and your account",
    placeholder: "Type or tap the mic…",
    listening: "Listening… speak now",
    checking: "Checking your account…",
    menu: "Main menu",
    read: "Read aloud",
    stop: "Stop reading",
    micOn: "Speak your question",
    micOff: "Stop listening",
    nudge: "Need help? Ask me",
    nudgeLine: "Type, or tap the mic and speak",
    voiceTag: "by voice",
    price: "Price",
    noMic: "Allow the microphone for this site, then tap the mic again.",
    noSpeech: "I didn't hear anything. Tap the mic and speak.",
    noNet: "Voice needs the internet. Please type instead.",
    noDevice: "No microphone found. Please type instead.",
    micFail: "Couldn't use the mic. Please type instead.",
  },
  te: {
    help: (app: string) => `${app} సహాయం`,
    about: "ధరలు, స్టాక్, ఆర్డర్లు, మీ ఖాతా",
    placeholder: "టైప్ చేయండి లేదా మైక్ నొక్కండి…",
    listening: "వింటున్నాను… మాట్లాడండి",
    checking: "మీ ఖాతా చూస్తున్నాం…",
    menu: "ముఖ్య మెను",
    read: "చదివి వినిపించు",
    stop: "ఆపు",
    micOn: "మీ ప్రశ్న చెప్పండి",
    micOff: "వినడం ఆపు",
    nudge: "సహాయం కావాలా? అడగండి",
    nudgeLine: "టైప్ చేయండి, లేదా మైక్ నొక్కి మాట్లాడండి",
    voiceTag: "వాయిస్",
    price: "ధర",
    noMic: "ఈ సైట్‌కు మైక్ అనుమతి ఇచ్చి, మళ్లీ మైక్ నొక్కండి.",
    noSpeech: "ఏమీ వినిపించలేదు. మైక్ నొక్కి మాట్లాడండి.",
    noNet: "వాయిస్‌కు ఇంటర్నెట్ కావాలి. దయచేసి టైప్ చేయండి.",
    noDevice: "మైక్ కనిపించలేదు. దయచేసి టైప్ చేయండి.",
    micFail: "మైక్ పని చేయలేదు. దయచేసి టైప్ చేయండి.",
  },
} as const;

/** Shortcuts offered while typing: a topic whose words start like what's typed. */
const TOPIC_CHIPS: Record<Lang, { label: string; ask: string; keys: string[] }[]> = {
  en: [
    { label: "Prices", ask: "::price", keys: ["price", "rate", "cost", "dhara", "entha"] },
    { label: "Stock", ask: "::stock", keys: ["stock", "available", "unda"] },
    { label: "How to order", ask: "::topic:order", keys: ["order", "buy", "book"] },
    { label: "My balance", ask: "::acct:balance", keys: ["balance", "baki", "due", "outstanding"] },
    { label: "My orders", ask: "::acct:orders", keys: ["my order", "track", "status"] },
    { label: "How to pay", ask: "::topic:pay", keys: ["pay", "upi", "gpay", "phonepe", "bank"] },
    { label: "Delivery", ask: "::topic:delivery", keys: ["deliver", "lorry", "transport"] },
    { label: "Contact", ask: "::topic:contact", keys: ["contact", "call", "phone", "address", "location"] },
    { label: "Sign-in help", ask: "::topic:signin", keys: ["pin", "login", "sign", "password", "forgot"] },
  ],
  te: [
    { label: "ధరలు", ask: "::price", keys: ["ధర", "రేటు", "ఎంత", "price", "rate"] },
    { label: "స్టాక్", ask: "::stock", keys: ["స్టాక్", "ఉందా", "stock"] },
    { label: "ఆర్డర్ ఎలా చేయాలి", ask: "::topic:order", keys: ["ఆర్డర్", "కొన", "order"] },
    { label: "నా బాకీ", ask: "::acct:balance", keys: ["బాకీ", "బకాయి", "baki", "balance"] },
    { label: "నా ఆర్డర్లు", ask: "::acct:orders", keys: ["నా ఆర్డర్", "my order"] },
    { label: "చెల్లింపు ఎలా", ask: "::topic:pay", keys: ["చెల్లింపు", "డబ్బు", "upi", "pay"] },
    { label: "డెలివరీ", ask: "::topic:delivery", keys: ["డెలివరీ", "లారీ", "deliver"] },
    { label: "సంప్రదించండి", ask: "::topic:contact", keys: ["ఫోన్", "చిరునామా", "అడ్రస్", "call", "phone"] },
    { label: "లాగిన్ సహాయం", ask: "::topic:signin", keys: ["లాగిన్", "పిన్", "pin", "login"] },
  ],
};

/**
 * The customer help bot: a cement bag on every customer page, at the right until the customer drags it elsewhere
 * (it settles on the nearer side and stays there on this device). It talks step by step in English or Telugu, asking
 * what the customer needs with choices to tap, and answers from the shop's own data and the signed-in customer's own
 * balance, orders and quotations. No AI and no paid service: plain rules (lib/help-bot.ts), so it's free.
 *
 * It opens as a box in the corner, taller than it is wide (never the whole screen), sitting above the bottom bar and,
 * on a phone, above the keyboard while the customer types.
 * The customer can type, tap a choice, or tap the mic and speak (the browser's own speech-to-text, English or Telugu);
 * an answer to a spoken question is read aloud, and any answer can be read aloud with its speaker button.
 */
export function HelpBot({ context }: { context: BotContext }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // English until the customer switches, or types or speaks in Telugu (then it answers in Telugu).
  const [lang, setLang] = useState<Lang>("en");
  const [messages, setMessages] = useState<Message[]>(() => {
    const hello = answer("hi", context, "en");
    return hello.kind === "reply" ? [{ id: 0, from: "bot", reply: hello.reply }] : [];
  });
  const [pending, startTransition] = useTransition();
  const [typing, setTyping] = useState(false);
  const busy = pending || typing;
  const nextId = useRef(1);
  const timers = useRef<number[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const w = W[lang];

  const spot = parseSpot(useSyncExternalStore(subscribe, readSpot, () => DEFAULT_SPOT));
  const seen = useSyncExternalStore(subscribe, readSeen, () => true);
  const [nudge, setNudge] = useState(false);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const viewport = useSyncExternalStore(subscribeViewport, readViewport, () => "");
  const [vh, vtop, layoutHeight] = viewport ? viewport.split(":").map(Number) : [0, 0, 0];
  // The phone keyboard is up when the visible part is much shorter than the page: then the box sits just above it.
  const keyboardUp = vh > 0 && layoutHeight - vh > 120;
  const gapBelow = keyboardUp ? "8px" : "calc(76px + env(safe-area-inset-bottom))";
  const roomAbove = keyboardUp ? "12px" : "64px";

  const micSupported = useVoiceSupported();
  const canSpeak = useSyncExternalStore(neverChanges, canSpeakNow, () => false);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const [speaking, setSpeaking] = useState<number | null>(null);

  // First visit on this device: after a moment the bag says it can help, until the chat is opened once.
  useEffect(() => {
    if (seen) return;
    const id = window.setTimeout(() => setNudge(true), 2500);
    return () => window.clearTimeout(id);
  }, [seen]);

  // Stop any timer, voice or reading when the bot goes away.
  useEffect(() => {
    const pendingTimers = timers.current;
    return () => {
      pendingTimers.forEach((id) => window.clearTimeout(id));
      recognition.current?.abort();
      if (canSpeakNow()) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, open, typing, pending]);

  function openChat() {
    setOpen(true);
    setNudge(false);
    if (!seen) store(SEEN_KEY, "1");
  }
  function closeChat() {
    setOpen(false);
    recognition.current?.abort();
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(null);
  }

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
    setNudge(false);
    setDrag({ x: e.clientX - SIZE / 2, y: e.clientY - SIZE / 2 });
  }
  function onPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) {
      openChat();
      return;
    }
    store(KEY, `${e.clientX < window.innerWidth / 2 ? "left" : "right"}:${Math.min(0.95, Math.max(0.1, e.clientY / window.innerHeight)).toFixed(3)}`);
    setDrag(null);
  }

  /** Reads an answer aloud (Telugu voice for a Telugu answer, where the phone has one); tapping again stops it. */
  function speak(id: number, reply: BotReply) {
    if (!canSpeak) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    if (speaking === id) {
      setSpeaking(null);
      return;
    }
    const telugu = isTelugu(reply.title) || reply.lines.some(isTelugu);
    const said = [reply.title, ...reply.lines].map((s) => s.trim().replace(/[^.?!।:]$/, "$&.")).join(" ");
    const utterance = new SpeechSynthesisUtterance(said.replace(/₹/g, telugu ? "రూపాయలు " : "rupees "));
    utterance.lang = telugu ? "te-IN" : "en-IN";
    const voices = synth.getVoices();
    const voice = telugu
      ? voices.find((v) => v.lang.toLowerCase().startsWith("te"))
      : (voices.find((v) => v.lang.toLowerCase() === "en-in") ?? voices.find((v) => v.lang.toLowerCase().startsWith("en")));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.95;
    const done = () => setSpeaking((current) => (current === id ? null : current));
    utterance.onend = done;
    utterance.onerror = done;
    setSpeaking(id);
    synth.speak(utterance);
  }

  /** Sends a typed or spoken question, or a tapped choice (its label shows as what the customer said). */
  function ask(question: string, label?: string, spoken = false) {
    const q = question.trim();
    if (!q || busy) return;
    // A language choice, or Telugu letters typed or spoken, switches the language from here on.
    const switchTo: Lang | undefined = q === "::lang:te" ? "te" : q === "::lang:en" ? "en" : !q.startsWith("::") && isTelugu(q) ? "te" : undefined;
    const now = switchTo ?? lang;
    if (switchTo) setLang(switchTo);
    setMicNote(null);
    const you: Message = { id: nextId.current++, from: "you", text: label ?? q, voice: spoken };
    const result = answer(q, context, now);
    setText("");
    setMessages((m) => [...m, you]);
    const showReply = (reply: BotReply) => {
      const id = nextId.current++;
      setMessages((m) => [...m, { id, from: "bot", reply }]);
      // Asked by voice: answered by voice too.
      if (spoken) speak(id, reply);
    };
    if (result.kind === "reply") {
      // A short "typing…" moment, so the answer arrives like a reply rather than a page change.
      setTyping(true);
      const id = window.setTimeout(
        () => {
          setTyping(false);
          showReply(result.reply);
        },
        380 + Math.min(420, result.reply.lines.length * 70),
      );
      timers.current.push(id);
      return;
    }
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
      showReply(reply);
    });
  }
  const choose = (o: BotOption) => ask(o.ask, o.label);
  const lastBot = [...messages].reverse().find((m) => m.from === "bot")?.id;

  /** The mic: the browser listens in the chosen language, shows the words as they come, and sends them when done. */
  function toggleMic() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Ctor = speechRecognitionCtor();
    if (!Ctor || busy) return;
    if (canSpeak) window.speechSynthesis.cancel();
    setSpeaking(null);
    setMicNote(null);
    let heard = "";
    let failed = false;
    try {
      const r = new Ctor();
      r.lang = lang === "te" ? "te-IN" : "en-IN";
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.onresult = (event) => {
        let said = "";
        for (let i = 0; i < event.results.length; i++) said += event.results[i]?.[0]?.transcript ?? "";
        heard = said;
        setText(said);
      };
      r.onerror = (event) => {
        failed = true;
        const code = event?.error;
        if (code === "aborted") return;
        setMicNote(
          code === "not-allowed" || code === "service-not-allowed"
            ? w.noMic
            : code === "no-speech"
              ? w.noSpeech
              : code === "network"
                ? w.noNet
                : code === "audio-capture"
                  ? w.noDevice
                  : w.micFail,
        );
      };
      r.onend = () => {
        recognition.current = null;
        setListening(false);
        const said = heard.replace(/[.,!?।]+$/g, "").trim();
        if (said && !failed) ask(said, undefined, true);
      };
      recognition.current = r;
      r.start();
      setListening(true);
      setText("");
    } catch {
      recognition.current = null;
      setListening(false);
      setMicNote(w.micFail);
    }
  }

  // While typing: products and topics that match, to tap instead of finishing the sentence.
  const suggestions = useMemo<BotOption[]>(() => {
    const q = text.trim().toLowerCase();
    if (q.length < 2 || listening) return [];
    const topics = TOPIC_CHIPS[lang].filter((c) => c.label.toLowerCase().includes(q) || c.keys.some((k) => k.startsWith(q) || q.startsWith(k)));
    const products = context.products
      .filter((p) => `${p.brand} ${p.name} ${p.variant ?? ""}`.toLowerCase().includes(q))
      .slice(0, 4)
      .map((p) => ({ label: `${W[lang].price}: ${p.name}`, ask: `::price:show:${p.id}` }));
    return [...topics.map(({ label, ask }) => ({ label, ask })), ...products].slice(0, 5);
  }, [text, lang, listening, context.products]);

  const bagTop = `clamp(76px, calc(${spot.top * 100}dvh - ${SIZE / 2}px), calc(100dvh - 136px))`;
  const showMic = micSupported && (listening || !text.trim());

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label={w.help(context.appName)}
          data-export-skip
          onKeyDown={(e) => {
            if (e.key === "Escape") closeChat();
          }}
          // A corner box, taller than wide: as tall as fits (up to 540px on a phone, 640px on a computer) above the bottom
          // bar, or above the keyboard while typing on a phone.
          style={
            {
              "--box-h": `min(var(--box-max), calc(${vh ? `${vh}px` : "100dvh"} - ${gapBelow} - ${roomAbove}))`,
              top: `calc(${vtop}px + ${vh ? `${vh}px` : "100dvh"} - ${gapBelow} - var(--box-h))`,
            } as CSSProperties
          }
          className={cn(
            "fixed z-50 flex h-[var(--box-h)] w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-[0_18px_50px_rgba(15,23,42,0.22)] [--box-max:540px] print:hidden",
            "sm:w-[380px] sm:[--box-max:640px]",
            spot.side === "left" ? "left-3" : "right-3",
          )}
        >
          <header className="flex shrink-0 items-center gap-2.5 bg-[#0c192c] px-3.5 py-3 text-white">
            <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-white">
              <CementBagLogo size={30} animated />
              <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-[#0c192c] bg-[#22c55e]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold">{w.help(context.appName)}</span>
              <span className="block truncate text-[12px] text-white/70">{listening ? w.listening : busy ? "…" : w.about}</span>
            </span>
            {/* The language switch: English or Telugu answers (and listening) from here on. */}
            <button
              type="button"
              onClick={() => ask(lang === "en" ? "::lang:te" : "::lang:en", lang === "en" ? "తెలుగు" : "English")}
              disabled={busy || listening}
              aria-label={lang === "en" ? "Answer in Telugu" : "Answer in English"}
              className="h-8 shrink-0 cursor-pointer rounded-full border border-white/30 px-2.5 text-[12.5px] font-semibold text-white hover:bg-white/10 disabled:opacity-50"
            >
              {lang === "en" ? "తెలుగు" : "EN"}
            </button>
            <button type="button" onClick={closeChat} aria-label="Close help" className="grid size-9 cursor-pointer place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
              <X size={19} strokeWidth={2} aria-hidden />
            </button>
          </header>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#f6f7f9] px-3 py-3" aria-live="polite">
            {messages.map((m) =>
              m.from === "you" ? (
                <div key={m.id} className="animate-fade-up ml-auto w-fit max-w-[85%]">
                  <p className="rounded-2xl rounded-br-md bg-[#0c192c] px-3 py-2 text-[14px] text-white">{m.text}</p>
                  {m.voice && (
                    <p className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-[#94a3b8]">
                      <Mic size={11} strokeWidth={2} aria-hidden /> {w.voiceTag}
                    </p>
                  )}
                </div>
              ) : m.reply ? (
                <div key={m.id} className="animate-fade-up flex max-w-[94%] items-end gap-1.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-[#e5e7eb] bg-white">
                    <CementBagLogo size={20} />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-bl-md border border-[#e5e7eb] bg-white px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 text-[14px] font-bold text-[#0f172a]">{m.reply.title}</p>
                      {canSpeak && (
                        <button
                          type="button"
                          onClick={() => m.reply && speak(m.id, m.reply)}
                          aria-label={speaking === m.id ? w.stop : w.read}
                          title={speaking === m.id ? w.stop : w.read}
                          className={cn(
                            "-mr-1 -mt-0.5 grid size-7 shrink-0 cursor-pointer place-items-center rounded-full",
                            speaking === m.id ? "bg-[#eef2fb] text-[#2747b5]" : "text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#334155]",
                          )}
                        >
                          {speaking === m.id ? <Square size={12} strokeWidth={2.4} aria-hidden /> : <Volume2 size={15} strokeWidth={2} aria-hidden />}
                        </button>
                      )}
                    </div>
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
                            disabled={busy}
                            onClick={() => choose(o)}
                            className="cursor-pointer rounded-full border border-[#c7d2f0] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#2747b5] transition-colors hover:bg-[#eef2fb] active:scale-95 disabled:opacity-50"
                          >
                            {o.label}
                          </button>
                        ))}
                      </div>
                    )}
                    {m.reply.links && m.reply.links.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.reply.links.map((l) => (
                          <a key={l.href} href={l.href} className="rounded-full bg-[#eef2fb] px-3 py-1.5 text-[12.5px] font-semibold text-[#2747b5] hover:bg-[#e0e7f8]">
                            {l.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null,
            )}
            {/* Typing, or checking the customer's account. */}
            {busy && (
              <div className="flex items-end gap-1.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-[#e5e7eb] bg-white">
                  <CementBagLogo size={20} />
                </span>
                <p className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-[#e5e7eb] bg-white px-3 py-2.5 text-[13px] text-[#64748b]">
                  <span className="flex gap-1" aria-hidden>
                    {[0, 150, 300].map((delay) => (
                      <span key={delay} className="size-1.5 animate-bounce rounded-full bg-[#94a3b8]" style={{ animationDelay: `${delay}ms` }} />
                    ))}
                  </span>
                  {pending && w.checking}
                </p>
              </div>
            )}
          </div>

          {(suggestions.length > 0 || micNote) && (
            <div className="shrink-0 border-t border-[#eef0f3] bg-white px-3 pt-2">
              {micNote && <p className="mb-1.5 rounded-lg bg-[#fff7ed] px-2.5 py-1.5 text-[12.5px] text-[#9a3412]">{micNote}</p>}
              {suggestions.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {suggestions.map((o) => (
                    <button
                      key={o.ask}
                      type="button"
                      disabled={busy}
                      onClick={() => choose(o)}
                      className="shrink-0 cursor-pointer rounded-full border border-[#c7d2f0] bg-[#f8faff] px-3 py-1.5 text-[12.5px] font-medium text-[#2747b5] hover:bg-[#eef2fb] active:scale-95"
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <form
            className="flex shrink-0 items-center gap-2 bg-white px-3 pb-3 pt-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
          >
            <button
              type="button"
              onClick={() => ask("::menu", w.menu)}
              disabled={busy || listening}
              aria-label={w.menu}
              title={w.menu}
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[#e2e8f0] text-[#334155] hover:border-[#2747b5] hover:text-[#2747b5] disabled:opacity-50"
            >
              <LayoutGrid size={17} strokeWidth={2} aria-hidden />
            </button>
            <input
              ref={input}
              aria-label="Type your question"
              className={cn(
                "h-10 min-w-0 flex-1 rounded-full border bg-[#f8fafc] px-4 text-[14px] text-[#0f172a] outline-none focus:border-[#2747b5]",
                listening ? "border-[#ef4444] placeholder:text-[#ef4444]" : "border-[#e2e8f0]",
              )}
              placeholder={listening ? w.listening : w.placeholder}
              maxLength={200}
              value={text}
              readOnly={listening}
              onChange={(e) => setText(e.target.value)}
            />
            {showMic ? (
              <button
                type="button"
                onClick={toggleMic}
                disabled={busy && !listening}
                aria-label={listening ? w.micOff : w.micOn}
                title={listening ? w.micOff : w.micOn}
                aria-pressed={listening}
                className={cn(
                  "relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white transition-colors disabled:opacity-40",
                  listening ? "bg-[#ef4444]" : "bg-[#2747b5]",
                )}
              >
                {listening && <span className="absolute inset-0 animate-ping rounded-full bg-[#ef4444]/50" aria-hidden />}
                {listening ? <Square size={14} strokeWidth={2.4} className="relative" aria-hidden /> : <Mic size={18} strokeWidth={2} aria-hidden />}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!text.trim() || busy}
                aria-label="Send"
                className={cn("grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[#2747b5] text-white", (!text.trim() || busy) && "opacity-40")}
              >
                <Send size={17} strokeWidth={2} aria-hidden />
              </button>
            )}
          </form>
        </section>
      )}

      {/* A first-visit hint beside the bag, until the chat is opened once on this device. */}
      {!open && nudge && !drag && (
        <div
          data-export-skip
          className={cn("animate-fade-up fixed z-40 w-[200px] rounded-2xl border border-[#e5e7eb] bg-white py-2 pl-3 pr-7 shadow-[0_8px_24px_rgba(15,23,42,0.16)] print:hidden")}
          style={{ [spot.side]: 12 + SIZE + 8, top: `calc(${bagTop} + 2px)` }}
        >
          <button type="button" onClick={openChat} className="block cursor-pointer text-left">
            <span className="block text-[13px] font-bold text-[#0f172a]">{W.en.nudge}</span>
            <span className="block text-[12px] text-[#475569]">{W.te.nudge}</span>
            <span className="mt-0.5 flex items-center gap-1 text-[11.5px] text-[#2747b5]">
              <Mic size={12} strokeWidth={2} aria-hidden /> {W.en.nudgeLine}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setNudge(false);
              store(SEEN_KEY, "1");
            }}
            aria-label="Hide this hint"
            className="absolute right-1.5 top-1.5 grid size-6 cursor-pointer place-items-center rounded-full text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#334155]"
          >
            <X size={13} strokeWidth={2} aria-hidden />
          </button>
        </div>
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
            if (e.detail === 0) openChat();
          }}
          className={cn(
            "fixed z-40 grid cursor-grab touch-none select-none place-items-center rounded-full border border-[#e5e7eb] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.18)] transition-transform print:hidden",
            drag ? "scale-110 cursor-grabbing" : "hover:scale-105",
          )}
          style={drag ? { left: drag.x, top: drag.y, width: SIZE, height: SIZE } : { [spot.side]: 12, top: bagTop, width: SIZE, height: SIZE }}
        >
          <CementBagLogo size={40} animated />
          {nudge && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-[#ef4444]" aria-hidden />}
        </button>
      )}
    </>
  );
}
