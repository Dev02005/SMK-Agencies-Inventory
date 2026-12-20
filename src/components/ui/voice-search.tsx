"use client";

import { Mic } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

export interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** The browser's speech-to-text, or undefined where there is none (Firefox). */
export function speechRecognitionCtor(): SpeechRecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const neverChanges = () => () => {};

/** Whether this browser supports the Web Speech API for voice search. */
export function useVoiceSupported(): boolean {
  return useSyncExternalStore(neverChanges, () => Boolean(speechRecognitionCtor()), () => false);
}

function errorMessageFor(code: string | undefined): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "not-allowed":
    case "service-not-allowed":
      return typeof window !== "undefined" && !window.isSecureContext
        ? "Voice search needs HTTPS or localhost"
        : "Allow microphone access in your browser to use voice search";
    case "audio-capture":
      return "No microphone found on this device";
    case "no-speech":
      return "Didn't catch anything — try speaking again";
    case "network":
      return "Voice search needs an internet connection";
    default:
      return "Couldn't start voice search";
  }
}

/**
 * Shared microphone trigger for search inputs across the app: handles SpeechRecognition lifecycle,
 * strips trailing dictation punctuation, and surfaces clear toast errors when blocked or unavailable.
 */
export function VoiceMicButton({
  onTranscript,
  disabled = false,
  className,
  iconSize = 15,
}: {
  onTranscript: (text: string) => void;
  disabled?: boolean;
  className?: string;
  iconSize?: number;
}) {
  const supported = useVoiceSupported();
  const toast = useToast();
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  if (!supported) return null;

  function toggle() {
    if (disabled) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = speechRecognitionCtor();
    if (!Ctor) return;
    try {
      recognitionRef.current?.abort();
      const recognition = new Ctor();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const raw = event.results[0]?.[0]?.transcript ?? "";
        const cleaned = raw.replace(/[.,!?]+$/g, "").trim();
        if (cleaned) onTranscript(cleaned);
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      recognition.onerror = (event) => {
        recognitionRef.current = null;
        setListening(false);
        const msg = errorMessageFor(event?.error);
        if (msg) toast(msg, "error");
      };
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      toast(
        typeof window !== "undefined" && !window.isSecureContext
          ? "Voice search needs HTTPS or localhost"
          : "Couldn't access microphone",
        "error",
      );
    }
  }

  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={toggle}
      disabled={disabled}
      aria-label={listening ? "Stop voice search" : "Search by voice"}
      title={listening ? "Listening… tap to stop" : "Search by voice"}
      aria-pressed={listening}
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-40",
        listening ? "animate-pulse bg-danger text-white" : "text-ink-tertiary hover:bg-hairline hover:text-ink",
        className,
      )}
    >
      <Mic size={iconSize} strokeWidth={1.9} aria-hidden />
    </button>
  );
}
