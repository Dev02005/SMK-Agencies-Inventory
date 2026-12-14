"use client";

import { Mic, Search, X } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** The microphone button needs a secure context (https, or localhost) and a browser that speaks the Web Speech API. */
function speechRecognitionCtor(): SpeechRecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
// Support doesn't change after the page loads: no subscription needed, just the server/client snapshots.
const neverChanges = () => () => {};

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  const supported = useSyncExternalStore(neverChanges, () => Boolean(speechRecognitionCtor()), () => false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = speechRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) onChange(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }

  return (
    <div className={cn("relative", className)}>
      <Search
        size={17}
        strokeWidth={1.75}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          "h-11 w-full rounded-full border border-hairline bg-card pl-10 text-[16px] text-ink placeholder:text-ink-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 [&::-webkit-search-cancel-button]:hidden",
          supported ? "pr-16" : "pr-10",
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className={cn(
            "absolute top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full bg-hairline text-ink-secondary",
            supported ? "right-10" : "right-2.5",
          )}
        >
          <X size={13} strokeWidth={2.25} aria-hidden />
        </button>
      )}
      {supported && (
        <button
          type="button"
          onClick={toggleListening}
          aria-label={listening ? "Stop voice search" : "Search by voice"}
          aria-pressed={listening}
          className={cn(
            "absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full transition-colors",
            listening ? "animate-pulse bg-danger text-white" : "text-ink-tertiary hover:text-ink",
          )}
        >
          <Mic size={15} strokeWidth={1.9} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Pill chips for one filter; the selected chip uses the accent-soft colour. */
export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} data-filter className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            data-filter-label={o.label}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] transition-colors",
              selected
                ? "bg-accent-soft font-medium text-accent"
                : "border border-hairline bg-card text-ink-secondary hover:text-ink",
            )}
          >
            {o.label}
            {o.count !== undefined && <span className="ml-1.5 tabular-nums">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
