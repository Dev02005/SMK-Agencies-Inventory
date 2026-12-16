"use client";

import { AlertCircle, ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { CODE_LENGTH } from "@/lib/password-rules";
import { rememberSignedIn } from "@/lib/roles";
import { sysAdminSignIn } from "../actions";
import { PRIMARY_LOGO } from "@/lib/firm-logo";

const inputClass =
  "h-11 w-full rounded-xl border border-divider bg-card px-3.5 text-[15px] text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15";

export function SysAdminLoginForm({ appName }: { appName: string }) {
  const id = useId();
  const router = useRouter();
  const params = useSearchParams();
  const midnightOut = params.get("reason") === "midnight";

  const [username, setUsername] = useState("sysadmin");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setProblem(null);
    startTransition(async () => {
      const res = await sysAdminSignIn(username, pin);
      if (!res.ok) {
        setProblem(res.problem);
        return;
      }
      rememberSignedIn({ id: "u-sysadmin", role: "owner" });
      router.replace("/sysadmin");
      router.refresh();
    });
  }

  return (
    <div className="surface p-6 sm:p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <Image src={PRIMARY_LOGO} alt={appName} width={44} height={44} unoptimized className="h-9 w-auto shrink-0 object-contain" priority />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-ink">{appName}</p>
          <p className="inline-flex items-center gap-1 text-[12px] font-medium text-accent">
            <ShieldCheck size={13} aria-hidden />
            System Admin access
          </p>
        </div>
      </div>

      <h1 className="text-[24px] font-semibold tracking-[-0.5px] text-ink">System Admin sign in</h1>
      <p className="mt-1 text-[13.5px] text-ink-secondary">Private portal with full application access.</p>

      {midnightOut && (
        <div className="mt-4 rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning">
          Signed out at midnight IST. Sign in again to continue.
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label htmlFor={`${id}-user`} className="mb-1.5 block text-[13px] font-medium text-ink-secondary">
            Sys Admin ID
          </label>
          <input
            id={`${id}-user`}
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setProblem(null);
            }}
            className={inputClass}
            placeholder="sysadmin"
          />
        </div>

        <div>
          <label htmlFor={`${id}-pin`} className="mb-1.5 block text-[13px] font-medium text-ink-secondary">
            6-digit PIN
          </label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" aria-hidden />
            <input
              id={`${id}-pin`}
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              autoComplete="current-password"
              maxLength={CODE_LENGTH}
              required
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH));
                setProblem(null);
              }}
              className={`${inputClass} pl-10 pr-11 tracking-[0.28em] tabular-nums`}
              placeholder="••••••"
            />
            <button
              type="button"
              onClick={() => setShowPin((s) => !s)}
              aria-label={showPin ? "Hide PIN" : "Show PIN"}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-tertiary hover:text-ink"
            >
              {showPin ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
            </button>
          </div>
        </div>

        {problem && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>{problem}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={pending || !username.trim() || pin.length !== CODE_LENGTH}
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
        >
          {pending ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : null}
          <span>{pending ? "Signing in…" : "Sign in"}</span>
          {!pending && <ArrowRight size={16} aria-hidden />}
        </button>
      </form>
    </div>
  );
}
