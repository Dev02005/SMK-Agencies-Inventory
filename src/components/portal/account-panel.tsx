"use client";

import { ChevronRight, HelpCircle, Info, KeyRound, LoaderCircle, LogIn, LogOut, MessageCircle, Pencil, Phone, ShieldCheck, UserRound, Wallet, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import { customerPinProblem } from "@/lib/password-rules";
import { whatsappUrl } from "@/lib/whatsapp/url";
import { changeMyPin, customerSignOut, updateMyProfile } from "@/app/portal/actions";

export type AccountProfileProps = {
  id: string;
  name: string;
  kind: string;
  place?: string;
  region?: string;
  mobile?: string;
  email?: string;
  gstin?: string;
  balance: number;
  creditLimit: number | null;
  loyaltyPoints: number;
  hasCustomPin: boolean;
};

/**
 * Customer App › Account tab:
 * - Signed out / Preview: clear Login button and firm contact/pay info.
 * - Signed in: edit display Name, Email & Place, change Password/PIN, view Credit Limit & Pay info, and Sign out.
 */
export function AccountPanel({
  customer,
  firm,
  payLines,
  onOpenAbout,
  onOpenFaq,
  preview = false,
}: {
  customer?: AccountProfileProps;
  firm: { name: string; phone?: string };
  payLines: { label: string; value: string }[];
  onOpenAbout: () => void;
  onOpenFaq: () => void;
  preview?: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();

  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState(customer?.name ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [place, setPlace] = useState(customer?.place ?? "");
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [savingProfile, startProfile] = useTransition();

  const [editingPin, setEditingPin] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinErr, setPinErr] = useState<string | null>(null);
  const [savingPin, startPin] = useTransition();

  if (!customer) {
    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
          <div className="flex items-start gap-3.5">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#fff7ed] text-[#ea580c]">
              <UserRound size={22} strokeWidth={1.9} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[18px] font-bold tracking-[-0.2px] text-[#0f172a]">
                {preview ? "Customer Account (Preview)" : "Sign in to your account"}
              </h2>
              <p className="mt-1 text-[13.5px] leading-relaxed text-[#64748b]">
                {preview
                  ? "When a customer signs in here, they can update their name, email, and password/PIN, check their credit limit, and sign out."
                  : "Sign in with your mobile number to view your bills, account statement, loyalty points, and manage your profile."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {preview ? (
                  <span className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#f97316] px-5 text-[14.5px] font-semibold text-white">
                    <LogIn size={17} aria-hidden />
                    Login to account
                  </span>
                ) : (
                  <Link
                    href="/portal/login"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#f97316] px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#ea580c]"
                  >
                    <LogIn size={17} aria-hidden />
                    Login to account
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>

        <PayAndSupport firm={firm} payLines={payLines} partyName="Customer" />
        <HelpAndInfoLinks firmName={firm.name} onOpenAbout={onOpenAbout} onOpenFaq={onOpenFaq} />
      </div>
    );
  }

  const limit = customer.creditLimit;
  const used = limit ? Math.min(100, (Math.max(customer.balance, 0) / limit) * 100) : 0;

  function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileErr(null);
    startProfile(async () => {
      const res = await updateMyProfile({ name, email, place });
      if (!res.ok) {
        setProfileErr(res.problem);
        return;
      }
      toast("Account details saved");
      setEditingProfile(false);
      router.refresh();
    });
  }

  function savePin(e: React.FormEvent) {
    e.preventDefault();
    const localProblem = customerPinProblem(newPin, customer?.mobile) ?? (newPin !== confirmPin ? "The two new PINs don't match." : undefined);
    if (!currentPin) {
      setPinErr("Enter your current PIN (or 10-digit mobile number if unchanged).");
      return;
    }
    if (localProblem) {
      setPinErr(localProblem);
      return;
    }
    setPinErr(null);
    startPin(async () => {
      const res = await changeMyPin({ currentPin, newPin, confirmPin });
      if (!res.ok) {
        setPinErr(res.problem);
        return;
      }
      toast("Password / PIN updated");
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setEditingPin(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {/* Profile (read-only until Edit is clicked) */}
      <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff7ed] text-[#ea580c]">
              <UserRound size={20} strokeWidth={2} aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">Account profile</h2>
              <p className="truncate text-[12.5px] text-[#64748b]">
                {partyKindLabel(customer.kind)} · {customer.mobile ? `+91 ${customer.mobile}` : ""} · {customer.loyaltyPoints} loyalty points
              </p>
            </div>
          </div>

          {!editingProfile ? (
            <button
              type="button"
              onClick={() => {
                setName(customer.name);
                setEmail(customer.email ?? "");
                setPlace(customer.place ?? "");
                setProfileErr(null);
                setEditingProfile(true);
              }}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f1f5f9]"
            >
              <Pencil size={14} aria-hidden />
              Edit
            </button>
          ) : (
            <button
              type="button"
              aria-label="Cancel profile edit"
              onClick={() => {
                setProfileErr(null);
                setEditingProfile(false);
              }}
              className="grid size-9 shrink-0 place-items-center rounded-xl text-[#64748b] hover:bg-[#f1f5f9]"
            >
              <X size={17} aria-hidden />
            </button>
          )}
        </div>

        {!editingProfile ? (
          <dl className="mt-4 grid gap-x-6 gap-y-2.5 border-t border-[#f1f5f9] pt-4 @md:grid-cols-2">
            <div>
              <dt className="text-[12px] text-[#64748b]">User name</dt>
              <dd className="mt-0.5 text-[14.5px] font-medium text-[#0f172a]">{customer.name}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#64748b]">Email</dt>
              <dd className="mt-0.5 text-[14.5px] font-medium text-[#0f172a]">
                {customer.email || <span className="text-[#94a3b8]">Not set</span>}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#64748b]">Place / village</dt>
              <dd className="mt-0.5 text-[14.5px] font-medium text-[#0f172a]">
                {customer.place || <span className="text-[#94a3b8]">Not set</span>}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#64748b]">Loyalty points</dt>
              <dd className="mt-0.5 text-[15px] font-bold tabular-nums text-[#0d9488]">
                {customer.loyaltyPoints} pts
              </dd>
            </div>
            {customer.gstin && (
              <div>
                <dt className="text-[12px] text-[#64748b]">GSTIN</dt>
                <dd className="mt-0.5 text-[14.5px] font-medium tabular-nums text-[#0f172a]">{customer.gstin}</dd>
              </div>
            )}
          </dl>
        ) : (
          <form onSubmit={saveProfile} className="mt-4 space-y-3.5 border-t border-[#f1f5f9] pt-4">
            <div className="grid gap-3.5 @md:grid-cols-2">
              <div>
                <label htmlFor={`${id}-name`} className="mb-1 block text-[13px] font-medium text-[#475569]">
                  User name
                </label>
                <input
                  id={`${id}-name`}
                  autoFocus
                  className="h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-[14.5px] text-[#0f172a] focus:border-[#f97316] focus:outline-none focus:ring-2 focus:ring-[#f97316]/15"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor={`${id}-email`} className="mb-1 block text-[13px] font-medium text-[#475569]">
                  Email
                </label>
                <input
                  id={`${id}-email`}
                  type="email"
                  placeholder="name@example.com"
                  className="h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-[14.5px] text-[#0f172a] focus:border-[#f97316] focus:outline-none focus:ring-2 focus:ring-[#f97316]/15"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor={`${id}-place`} className="mb-1 block text-[13px] font-medium text-[#475569]">
                  Place / village
                </label>
                <input
                  id={`${id}-place`}
                  className="h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-[14.5px] text-[#0f172a] focus:border-[#f97316] focus:outline-none focus:ring-2 focus:ring-[#f97316]/15"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                />
              </div>
              {customer.gstin && (
                <div>
                  <p className="mb-1 text-[13px] font-medium text-[#475569]">GSTIN</p>
                  <p className="flex h-11 items-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 text-[14px] font-medium tabular-nums text-[#334155]">
                    {customer.gstin}
                  </p>
                </div>
              )}
            </div>
            {profileErr && (
              <p role="alert" className="text-[13px] text-danger">
                {profileErr}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setProfileErr(null);
                  setEditingProfile(false);
                }}
                className="inline-flex h-10 items-center rounded-xl border border-[#e2e8f0] bg-white px-4 text-[14px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0f172a] px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {savingProfile && <LoaderCircle size={15} className="animate-spin" aria-hidden />}
                {savingProfile ? "Saving…" : "Save profile"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Password / PIN (collapsed until Edit / Change PIN is clicked) */}
      <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#ecfdf5] text-[#0d9488]">
              <KeyRound size={20} strokeWidth={2} aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">Password / PIN</h2>
              <p className="text-[12.5px] text-[#64748b]">
                {customer.hasCustomPin
                  ? "Custom 6-digit PIN active. Setting a new PIN is optional."
                  : "Using your 10-digit mobile number as your PIN."}
              </p>
            </div>
          </div>

          {!editingPin ? (
            <button
              type="button"
              onClick={() => {
                setCurrentPin("");
                setNewPin("");
                setConfirmPin("");
                setPinErr(null);
                setEditingPin(true);
              }}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 text-[13px] font-semibold text-[#0f172a] hover:bg-[#f1f5f9]"
            >
              <Pencil size={14} aria-hidden />
              Change PIN
            </button>
          ) : (
            <button
              type="button"
              aria-label="Cancel PIN change"
              onClick={() => {
                setPinErr(null);
                setEditingPin(false);
              }}
              className="grid size-9 shrink-0 place-items-center rounded-xl text-[#64748b] hover:bg-[#f1f5f9]"
            >
              <X size={17} aria-hidden />
            </button>
          )}
        </div>

        {editingPin && (
          <form onSubmit={savePin} className="mt-4 space-y-3.5 border-t border-[#f1f5f9] pt-4">
            <div className="grid gap-3.5 @md:grid-cols-3">
              <div>
                <label htmlFor={`${id}-cur-pin`} className="mb-1 block text-[13px] font-medium text-[#475569]">
                  Current PIN / mobile
                </label>
                <input
                  id={`${id}-cur-pin`}
                  type="password"
                  inputMode="numeric"
                  autoComplete="current-password"
                  autoFocus
                  maxLength={10}
                  placeholder={customer.hasCustomPin ? "Current PIN" : "10-digit mobile"}
                  className="h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-[14.5px] tabular-nums text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/15"
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setPinErr(null);
                  }}
                />
              </div>
              <div>
                <label htmlFor={`${id}-new-pin`} className="mb-1 block text-[13px] font-medium text-[#475569]">
                  New 6-digit PIN
                </label>
                <input
                  id={`${id}-new-pin`}
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={6}
                  placeholder="6 digits"
                  className="h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-[14.5px] tabular-nums text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/15"
                  value={newPin}
                  onChange={(e) => {
                    setNewPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setPinErr(null);
                  }}
                />
              </div>
              <div>
                <label htmlFor={`${id}-cfm-pin`} className="mb-1 block text-[13px] font-medium text-[#475569]">
                  Confirm new PIN
                </label>
                <input
                  id={`${id}-cfm-pin`}
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  maxLength={6}
                  placeholder="Re-enter 6 digits"
                  className="h-11 w-full rounded-xl border border-[#e2e8f0] bg-white px-3.5 text-[14.5px] tabular-nums text-[#0f172a] focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/15"
                  value={confirmPin}
                  onChange={(e) => {
                    setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setPinErr(null);
                  }}
                />
              </div>
            </div>
            {pinErr && (
              <p role="alert" className="text-[13px] text-danger">
                {pinErr}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPinErr(null);
                  setEditingPin(false);
                }}
                className="inline-flex h-10 items-center rounded-xl border border-[#e2e8f0] bg-white px-4 text-[14px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPin || !currentPin || newPin.length !== 6 || confirmPin.length !== 6}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0d9488] px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {savingPin && <LoaderCircle size={15} className="animate-spin" aria-hidden />}
                <ShieldCheck size={15} aria-hidden />
                {savingPin ? "Updating…" : "Update PIN"}
              </button>
            </div>
          </form>
        )}
      </section>

      {limit ? (
        <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">Credit limit</h2>
            <p className="text-[18px] font-bold tabular-nums text-[#0f172a]">{formatINR(limit)}</p>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#e2e8f0]" role="img" aria-label={`${Math.round(used)}% of credit limit used`}>
            <div className={customer.balance > limit ? "h-full bg-danger" : "h-full bg-[#f97316]"} style={{ width: `${used}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-[#64748b]">
            {customer.balance > limit ? <span className="text-danger">Over by {formatINR(customer.balance - limit)}</span> : `${formatINR(limit - Math.max(customer.balance, 0))} still available`}
          </p>
        </section>
      ) : null}

      <PayAndSupport firm={firm} payLines={payLines} partyName={customer.name} />
      <HelpAndInfoLinks firmName={firm.name} onOpenAbout={onOpenAbout} onOpenFaq={onOpenFaq} />

      {/* Logout strictly inside Account section */}
      <section className="rounded-2xl border border-[#fee2e2] bg-white p-4">
        <form action={customerSignOut}>
          <button
            type="submit"
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#fef2f2] text-[14.5px] font-semibold text-[#dc2626] transition-colors hover:bg-[#fee2e2]"
          >
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </form>
      </section>
    </div>
  );
}

function PayAndSupport({
  firm,
  payLines,
  partyName,
}: {
  firm: { name: string; phone?: string };
  payLines: { label: string; value: string }[];
  partyName: string;
}) {
  if (payLines.length === 0 && !firm.phone) return null;
  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 md:p-6">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1f5f9] text-[#0f172a]">
          <Wallet size={18} strokeWidth={2} aria-hidden />
        </span>
        <h2 className="text-[17px] font-bold tracking-[-0.2px] text-[#0f172a]">Pay or talk to {firm.name}</h2>
      </div>
      {payLines.length > 0 && (
        <dl className="mt-4 grid gap-x-6 gap-y-2.5 @md:grid-cols-2">
          {payLines.map((l) => (
            <div key={l.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[#f1f5f9] pb-2">
              <dt className="shrink-0 text-[13px] text-[#64748b]">{l.label}</dt>
              <dd className="min-w-0 select-all break-all text-right font-medium tabular-nums text-[#0f172a]">{l.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {firm.phone && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <a href={`tel:+91${firm.phone}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#fff7ed] px-4 text-[14px] font-semibold text-[#ea580c] hover:bg-[#ffedd5]">
            <Phone size={15} strokeWidth={2} aria-hidden /> Call {firm.phone}
          </a>
          <a
            href={whatsappUrl(`Hello, this is ${partyName}.`, firm.phone)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ecfdf5] px-4 text-[14px] font-semibold text-[#047857] hover:bg-[#d1fae5]"
          >
            <MessageCircle size={15} strokeWidth={2} aria-hidden /> WhatsApp us
          </a>
        </div>
      )}
    </section>
  );
}

function HelpAndInfoLinks({
  firmName,
  onOpenAbout,
  onOpenFaq,
}: {
  firmName: string;
  onOpenAbout: () => void;
  onOpenFaq: () => void;
}) {
  return (
    <section aria-label="Company info and help" className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white">
      <div className="divide-y divide-[#f1f5f9]">
        <button
          type="button"
          onClick={onOpenAbout}
          className="flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-[#f8fafc]"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f5f3ff] text-[#6d28d9]">
            <Info size={18} strokeWidth={2} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-[#0f172a]">About us</span>
            <span className="block truncate text-[12.5px] text-[#64748b]">About {firmName}, delivery coverage &amp; support hours</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-[#94a3b8]" aria-hidden />
        </button>

        <button
          type="button"
          onClick={onOpenFaq}
          className="flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-[#f8fafc]"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ecfeff] text-[#0e7490]">
            <HelpCircle size={18} strokeWidth={2} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-[#0f172a]">FAQ</span>
            <span className="block truncate text-[12.5px] text-[#64748b]">Frequently asked questions on orders, billing &amp; delivery</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-[#94a3b8]" aria-hidden />
        </button>
      </div>
    </section>
  );
}
