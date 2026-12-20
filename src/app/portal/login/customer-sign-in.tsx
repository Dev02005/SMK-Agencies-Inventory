"use client";

import { AlertCircle, Eye, EyeOff, HelpCircle, Info, KeyRound, LoaderCircle, Lock, Phone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { typedMobile } from "@/lib/mobile";
import { customerSignIn } from "../actions";

const label = "block text-[10px] font-bold tracking-[0.1em] text-[#64748b] uppercase mb-1.5";
const input =
  "h-[46px] w-full rounded-xl border border-[#e2e8f0] bg-white text-[15px] text-[#0f172a] font-medium tracking-wide shadow-[0_1px_2px_rgba(0,0,0,0.03)] focus:border-[#0068d1] focus:ring-2 focus:ring-[#0068d1]/15 focus:outline-none transition-all";

/**
 * Customer portal sign-in: the mobile number we have for them and their PIN. The first time, the PIN is their mobile
 * number; the portal then asks them to set their own.
 */
export function CustomerSignIn({
  firmPhone,
  portalEnabled = true,
  requirePinChange = false,
}: {
  firmPhone: string;
  portalEnabled?: boolean;
  requirePinChange?: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const [mobile, setMobile] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (pending) return;
    setProblem(null);
    startTransition(async () => {
      const result = await customerSignIn(mobile, pin);
      if (!result.ok) {
        setProblem(result.problem);
        return;
      }
      router.replace("/portal");
      router.refresh();
    });
  }

  if (!portalEnabled) {
    return (
      <div className="w-full">
        <div className="inline-flex size-11 items-center justify-center rounded-2xl bg-[#f1f5f9] text-[#475569]">
          <Lock className="size-5" aria-hidden />
        </div>
        <h1 className="mt-4 font-serif text-[26px] font-medium tracking-tight text-[#0f172a] sm:text-[30px]">Customer portal paused</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[#64748b]">
          Online account sign-in is currently turned off by the office.
          {firmPhone ? (
            <>
              {" "}
              Call us on{" "}
              <a href={`tel:+91${firmPhone}`} className="font-semibold text-[#0068d1] hover:underline">
                {firmPhone}
              </a>{" "}
              for your bills or balance.
            </>
          ) : null}
        </p>
        <CustomerInfoLinks />
      </div>
    );
  }

  return (
    <div className="w-full">
      <h1 className="font-serif text-[26px] sm:text-[30px] font-medium tracking-tight text-[#0f172a]">Your account</h1>
      <p className="mt-1 text-[13px] text-[#64748b]">For customers, sub-dealers, contractors and builders who buy from us.</p>

      {problem && (
        <div role="alert" className="mt-3.5 flex items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          <span>{problem}</span>
        </div>
      )}

      <form
        className="mt-4 space-y-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <label htmlFor={`${id}-mobile`} className={label}>
            Mobile number
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-[14.5px] font-medium text-[#64748b]">
              <Phone className="size-4 text-[#94a3b8]" aria-hidden />
              <span>+91</span>
            </div>
            <input
              id={`${id}-mobile`}
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              autoFocus
              placeholder="10-digit mobile number"
              value={mobile}
              onChange={(e) => {
                setMobile(typedMobile(e.target.value));
                setProblem(null);
              }}
              className={`${input} pl-18 pr-4`}
            />
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-pin`} className={label}>
            PIN
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]">
              <KeyRound className="size-4" aria-hidden />
            </div>
            <input
              id={`${id}-pin`}
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              autoComplete="current-password"
              placeholder="Your PIN"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, "").slice(0, 10));
                setProblem(null);
              }}
              className={`${input} pl-10 pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={showPin ? "Hide PIN" : "Show PIN"}
              className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-[#94a3b8] hover:text-[#0f172a]"
            >
              {showPin ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
          <p className="mt-1.5 px-1 text-[11.5px] text-[#94a3b8]">
            {requirePinChange ? "First time? Your PIN is your mobile number. You'll set your own next." : "First time? Your PIN is your mobile number."}
          </p>
        </div>

        <button
          type="submit"
          disabled={pending || mobile.length !== 10 || pin.length < 6}
          className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0c192c] text-[14.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#15253e] active:scale-[0.99] disabled:opacity-50"
        >
          {pending ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      {firmPhone && (
        <p className="mt-5 text-center text-[12.5px] text-[#64748b]">
          Forgot your PIN or no account yet? Call us on{" "}
          <a href={`tel:+91${firmPhone}`} className="font-semibold text-[#0068d1] hover:underline">
            {firmPhone}
          </a>
          .
        </p>
      )}
      <CustomerInfoLinks />
    </div>
  );
}

function CustomerInfoLinks() {
  return (
    <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-[#e2e8f0] pt-4">
      <Link
        href="/portal/about?from=login"
        className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white text-[13px] font-semibold text-[#334155] transition-colors hover:border-[#cbd5e1] hover:bg-[#f8fafc] hover:text-[#0f172a]"
      >
        <Info className="size-4 text-[#6d28d9]" aria-hidden />
        <span>About us</span>
      </Link>
      <Link
        href="/portal/faq?from=login"
        className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white text-[13px] font-semibold text-[#334155] transition-colors hover:border-[#cbd5e1] hover:bg-[#f8fafc] hover:text-[#0f172a]"
      >
        <HelpCircle className="size-4 text-[#0e7490]" aria-hidden />
        <span>FAQ</span>
      </Link>
    </div>
  );
}
