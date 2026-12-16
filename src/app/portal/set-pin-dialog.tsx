"use client";

import { KeyRound, LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { customerPinProblem } from "@/lib/password-rules";
import { setMyPin } from "./actions";

const SKIP_KEY = "ska-portal-pin-skipped";

/**
 * Optional prompt shown when `requirePinChange` is enabled and the party hasn't set a custom PIN yet.
 * Always dismissible via "Skip for now" or close button so setting a PIN is never mandatory.
 */
export function SetPinDialog({ mobile }: { mobile?: string }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && window.sessionStorage.getItem(SKIP_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // The page behind stays still while the popup is open.
  useEffect(() => {
    if (dismissed) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [dismissed]);

  if (dismissed) return null;

  function skip() {
    try {
      window.sessionStorage.setItem(SKIP_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setDismissed(true);
  }

  const typedProblem = pin.length === 6 ? customerPinProblem(pin, mobile) : undefined;
  const mismatch = again.length === 6 && pin !== again ? "The two PINs don't match." : undefined;

  function save() {
    const why = customerPinProblem(pin, mobile) ?? (pin !== again ? "The two PINs don't match." : undefined);
    if (why) {
      setProblem(why);
      return;
    }
    startTransition(async () => {
      const result = await setMyPin(pin, again);
      if (!result.ok) {
        setProblem(result.problem);
        return;
      }
      toast("Your PIN is saved. Use it next time you sign in.");
      router.refresh();
    });
  }

  const field =
    "h-12 w-full rounded-xl border border-hairline bg-card px-4 text-center text-[20px] font-semibold tracking-[0.5em] text-ink tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15";

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-[#061224]/60 backdrop-blur-sm sm:place-items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-about`}
        className="animate-sheet-up relative w-full rounded-t-[22px] bg-card p-6 shadow-[var(--shadow-sheet)] sm:max-w-[420px] sm:animate-pop-in sm:rounded-[22px] sm:shadow-[var(--shadow-raised)]"
      >
        <button
          type="button"
          onClick={skip}
          aria-label="Skip setting PIN"
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-xl text-ink-secondary hover:bg-card-subtle hover:text-ink"
        >
          <X size={18} aria-hidden />
        </button>
        <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          <KeyRound size={20} strokeWidth={2} aria-hidden />
        </span>
        <h2 id={`${id}-title`} className="mt-4 text-[20px] font-semibold tracking-[-0.3px] text-ink">
          Set your own PIN (optional)
        </h2>
        <p id={`${id}-about`} className="mt-1 text-[14px] leading-relaxed text-ink-secondary">
          You signed in with your mobile number. You can set a 6-digit PIN for privacy, or skip to continue with your mobile number.
        </p>

        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div>
            <label htmlFor={`${id}-pin`} className="mb-1.5 block text-[13px] font-medium text-ink-secondary">
              New PIN
            </label>
            <input
              id={`${id}-pin`}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              autoFocus
              maxLength={6}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                setProblem(null);
              }}
              className={field}
            />
          </div>
          <div>
            <label htmlFor={`${id}-again`} className="mb-1.5 block text-[13px] font-medium text-ink-secondary">
              Type it again
            </label>
            <input
              id={`${id}-again`}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={again}
              onChange={(e) => {
                setAgain(e.target.value.replace(/\D/g, "").slice(0, 6));
                setProblem(null);
              }}
              className={field}
            />
          </div>
          {(problem || typedProblem || mismatch) && (
            <p role="alert" className="text-[13px] text-danger">
              {problem ?? typedProblem ?? mismatch}
            </p>
          )}
          <button
            type="submit"
            disabled={pending || pin.length !== 6 || again.length !== 6}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
          >
            {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null}
            {pending ? "Saving…" : "Save PIN"}
          </button>
        </form>
        <div className="mt-3 text-center">
          <button type="button" onClick={skip} className="h-10 w-full rounded-xl text-[14px] font-medium text-ink-secondary hover:bg-card-subtle hover:text-ink">
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
