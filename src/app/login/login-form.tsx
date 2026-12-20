"use client";

import { AlertCircle, ArrowRight, Check, ChevronDown, Eye, EyeOff, LoaderCircle, Search, ShieldCheck, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, useTransition } from "react";
import { VoiceMicButton } from "@/components/ui/voice-search";
import { typedMobile } from "@/lib/mobile";
import { CODE_LENGTH } from "@/lib/password-rules";
import { rememberSignedIn } from "@/lib/roles";
import type { Profile } from "@/lib/data/types";
import { lookUpLogin, signIn } from "./actions";

export type SignInPerson = Profile & { designation: string };

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1 && parts[0].length >= 2) return parts[0].slice(0, 2).toUpperCase();
  return "SK";
}

const roleLabel = (p: SignInPerson) => p.designation || (p.role === "owner" ? "Admin" : p.role);

const inputClass =
  "h-12 w-full rounded-xl border border-[#e2e8f0] bg-white text-[16px] text-[#0f172a] shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all focus:border-[#0068d1] focus:outline-none focus:ring-2 focus:ring-[#0068d1]/15";
const primaryButton =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0c192c] text-[15px] font-semibold text-white shadow-sm transition-all hover:bg-[#15253e] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50";
const linkButton = "cursor-pointer font-medium text-[#0068d1] hover:underline";

/**
 * Staff sign-in in two steps: who you are (mobile number, or your name from the list), then your 6-digit code.
 * Each step says what it needs once: one heading, one label per field, no repeated hints.
 */
export function LoginForm({ people, allowDirectory = true }: { people: SignInPerson[]; allowDirectory?: boolean }) {
  const id = useId();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2>(1);
  // Who to ask for help: the owner as saved in Settings > Users.
  const ownerName = people.find((p) => p.role === "owner")?.fullName || "the owner";

  // Step 1: mobile number, or a name picked from the list.
  const [mobileNumber, setMobileNumber] = useState("");
  const [useDirectoryView, setUseDirectoryView] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<SignInPerson | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Step 2: the account found, and its code.
  const [confirmedPerson, setConfirmedPerson] = useState<{
    name: string;
    initials: string;
    designation: string;
    loginId: string;
  } | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [showForgotNotice, setShowForgotNotice] = useState(false);

  const [pending, startTransition] = useTransition();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  // The number used last time on this device.
  useEffect(() => {
    try {
      const remembered = localStorage.getItem("ska_remembered_login");
      if (remembered) {
        queueMicrotask(() => {
          setMobileNumber(remembered.replace(/\D/g, "").slice(-10) || remembered);
        });
      }
    } catch {
      // localStorage not available
    }
  }, []);

  // Close the name list on a click outside it.
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isDropdownOpen]);

  // Focus the field the step needs.
  useEffect(() => {
    const timer = setTimeout(() => (step === 2 ? passwordInputRef : mobileInputRef).current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [step]);

  function backToStep1() {
    setStep(1);
    setPassword("");
    setProblem(null);
    setShowForgotNotice(false);
  }

  function handleFetchAccount() {
    setProblem(null);

    if (useDirectoryView) {
      if (!selectedPerson) {
        setProblem("Choose your name from the list.");
        return;
      }
      setConfirmedPerson({
        name: selectedPerson.fullName,
        initials: getInitials(selectedPerson.fullName),
        designation: roleLabel(selectedPerson),
        loginId: selectedPerson.mobile || selectedPerson.fullName,
      });
      setStep(2);
      return;
    }

    const trimmed = mobileNumber.trim().replace(/[\s+-]/g, "");
    if (trimmed.length < 5) {
      setProblem("Type your 10-digit mobile number.");
      mobileInputRef.current?.focus();
      return;
    }

    startTransition(async () => {
      const result = await lookUpLogin(trimmed);
      if (result.ok) {
        setConfirmedPerson({
          name: result.name,
          initials: result.initials,
          designation: result.designation,
          loginId: trimmed,
        });
        setStep(2);
      } else {
        setProblem(
          result.reason === "too-many"
            ? "Too many tries from this device. Wait 6 minutes and try again."
            : `This number isn't registered. Check it, or ask ${ownerName} to add you.`,
        );
        mobileInputRef.current?.focus();
      }
    });
  }

  function handleSignIn() {
    setProblem(null);
    if (!confirmedPerson) {
      setStep(1);
      return;
    }

    if (password.length !== CODE_LENGTH) {
      setProblem(`Type all ${CODE_LENGTH} digits of your code.`);
      passwordInputRef.current?.focus();
      return;
    }

    const next = new URLSearchParams(window.location.search).get("next") ?? undefined;

    startTransition(async () => {
      const result = await signIn(confirmedPerson.loginId, password, next);
      if (!result.ok) {
        setProblem(result.problem ?? "That code is wrong. Try again.");
        setPassword("");
        passwordInputRef.current?.focus();
        return;
      }

      try {
        if (rememberMe) {
          localStorage.setItem("ska_remembered_login", confirmedPerson.loginId);
        } else {
          localStorage.removeItem("ska_remembered_login");
        }
      } catch {
        // localStorage not available
      }

      rememberSignedIn(result.user);
      router.replace(result.next);
    });
  }

  const filteredPeople = people.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return p.fullName.toLowerCase().includes(q) || p.mobile.includes(q) || (p.designation && p.designation.toLowerCase().includes(q));
  });

  return (
    <div className="w-full">
      <h1 className="font-serif text-[28px] font-medium tracking-tight text-[#0f172a] sm:text-[30px]">
        {step === 1 ? "Sign in" : "Enter your code"}
      </h1>

      <Suspense>
        <SignedOutNotice />
      </Suspense>

      {problem && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[13.5px] text-danger"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{problem}</span>
        </div>
      )}

      {step === 1 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleFetchAccount();
          }}
          className="mt-6 space-y-5"
        >
          {!allowDirectory || !useDirectoryView ? (
            <div>
              <label htmlFor={`${id}-mobile`} className="mb-2 block text-[13.5px] font-semibold text-[#334155]">
                Mobile number
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[16px] font-medium text-[#64748b]">
                  +91
                </span>
                <input
                  id={`${id}-mobile`}
                  ref={mobileInputRef}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={mobileNumber}
                  onChange={(e) => {
                    setMobileNumber(typedMobile(e.target.value));
                    if (problem) setProblem(null);
                  }}
                  className={`${inputClass} pr-4 pl-14 font-medium tracking-wide`}
                  autoFocus
                />
              </div>
              {allowDirectory && (
                <button
                  type="button"
                  onClick={() => {
                    setUseDirectoryView(true);
                    setSelectedPerson(null);
                    setIsDropdownOpen(true);
                    if (problem) setProblem(null);
                  }}
                  className={`${linkButton} mt-2.5 text-[13px]`}
                >
                  Pick your name instead
                </button>
              )}
            </div>
          ) : (
            <div className="relative" ref={dropdownRef}>
              <span id={`${id}-name`} className="mb-2 block text-[13.5px] font-semibold text-[#334155]">
                Your name
              </span>
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className={`${inputClass} flex cursor-pointer items-center justify-between gap-3 px-4 text-left hover:border-[#cbd5e1]`}
                aria-expanded={isDropdownOpen}
                aria-labelledby={`${id}-name`}
              >
                <span className={`truncate font-medium ${selectedPerson ? "text-[#0f172a]" : "text-[#94a3b8]"}`}>
                  {selectedPerson ? selectedPerson.fullName : "Choose"}
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-[#94a3b8] transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </button>

              {isDropdownOpen && (
                <div className="animate-fade-up absolute z-30 mt-1.5 w-full overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xl">
                  {people.length > 5 && (
                    <div className="border-b border-[#f1f5f9] p-2">
                      <div className="relative flex items-center">
                        <Search className="pointer-events-none absolute left-3 size-4 text-[#94a3b8]" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search"
                          aria-label="Search names"
                          className="h-9 w-full rounded-xl border border-transparent bg-[#f8fafc] pr-9 pl-9 text-[14px] focus:border-[#0068d1]/30 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                          autoFocus
                        />
                        <VoiceMicButton onTranscript={setSearchQuery} className="absolute right-2 top-1/2 -translate-y-1/2" iconSize={14} />
                      </div>
                    </div>
                  )}
                  <ul className="max-h-[260px] overflow-y-auto p-1.5" role="listbox" aria-labelledby={`${id}-name`}>
                    {filteredPeople.map((p) => {
                      const isSelected = selectedPerson?.id === p.id;
                      return (
                        <li
                          key={p.id}
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setSelectedPerson(p);
                            setIsDropdownOpen(false);
                            setSearchQuery("");
                            if (problem) setProblem(null);
                          }}
                          className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 transition-colors ${
                            isSelected ? "bg-[#0068d1]/10 text-[#0068d1]" : "text-[#0f172a] hover:bg-[#f8fafc]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#0c192c] text-[12px] font-bold text-white">
                              {getInitials(p.fullName)}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[14px] font-medium">{p.fullName}</span>
                              <span className="block text-[12px] text-[#64748b] capitalize">{roleLabel(p)}</span>
                            </span>
                          </span>
                          {isSelected && <Check className="size-4 shrink-0 text-[#0068d1]" />}
                        </li>
                      );
                    })}
                    {filteredPeople.length === 0 && <li className="px-2.5 py-3 text-[13px] text-[#64748b]">No one by that name.</li>}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setUseDirectoryView(false);
                  setIsDropdownOpen(false);
                  if (problem) setProblem(null);
                }}
                className={`${linkButton} mt-2.5 text-[13px]`}
              >
                Type your number instead
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={pending || (allowDirectory && useDirectoryView ? !selectedPerson : mobileNumber.trim().length < 5)}
            className={primaryButton}
          >
            {pending ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                <span>Checking</span>
              </>
            ) : (
              <>
                <span>Continue</span>
                <ArrowRight className="size-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSignIn();
          }}
          className="mt-6 space-y-5"
        >
          {confirmedPerson && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink-900 text-[13px] font-bold text-gold-300">
                  {confirmedPerson.initials}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[15px] font-semibold text-[#0f172a]">
                    <span className="truncate">{confirmedPerson.name}</span>
                    <ShieldCheck className="size-3.5 shrink-0 text-[#10b981]" aria-label="Registered staff" />
                  </p>
                  {confirmedPerson.designation && (
                    <p className="text-[12.5px] text-[#64748b] capitalize">{confirmedPerson.designation}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={backToStep1}
                className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-[#0068d1] hover:bg-[#0068d1]/5"
              >
                Not you?
              </button>
            </div>
          )}

          <div>
            <label htmlFor={`${id}-password`} className="mb-2 block text-[13.5px] font-semibold text-[#334155]">
              {CODE_LENGTH}-digit code
            </label>
            <div className="relative">
              <input
                id={`${id}-password`}
                ref={passwordInputRef}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH));
                  if (problem) setProblem(null);
                }}
                maxLength={CODE_LENGTH}
                inputMode="numeric"
                autoComplete="current-password"
                className={`${inputClass} pr-12 pl-4 font-mono text-[18px] tracking-[0.4em]`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide code" : "Show code"}
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer p-1 text-[#94a3b8] transition-colors hover:text-[#475569]"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[13px]">
            <label className="flex cursor-pointer items-center gap-2 text-[#475569] select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="size-4 cursor-pointer rounded border-[#cbd5e1] accent-[#0068d1]"
              />
              Remember me on this device
            </label>
            <button type="button" onClick={() => setShowForgotNotice((v) => !v)} className={linkButton} aria-expanded={showForgotNotice}>
              Forgot code?
            </button>
          </div>

          {showForgotNotice && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#0068d1]/20 bg-[#0068d1]/[0.06] p-3 text-[13px] leading-relaxed text-[#334155]">
              <p className="flex-1">
                A new account&apos;s code is <span className="font-mono font-semibold text-[#0f172a]">000000</span>. If you changed
                it and forgot it, ask {ownerName} to reset it.
              </p>
              <button
                type="button"
                onClick={() => setShowForgotNotice(false)}
                className="cursor-pointer p-0.5 text-[#94a3b8] hover:text-[#0f172a]"
                aria-label="Close"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          <button type="submit" disabled={pending || password.length !== CODE_LENGTH} className={primaryButton}>
            {pending ? (
              <>
                <LoaderCircle className="size-4 animate-spin" />
                <span>Signing in</span>
              </>
            ) : (
              <span>Sign in</span>
            )}
          </button>
        </form>
      )}
    </div>
  );
}

function SignedOutNotice() {
  const searchParams = useSearchParams();
  if (searchParams.get("reason") !== "midnight") return null;
  return (
    <div role="status" className="mt-4 rounded-xl border border-warning/20 bg-warning-soft px-3.5 py-2.5 text-[13.5px] text-warning">
      Your session ended at midnight. Sign in again to carry on.
    </div>
  );
}
