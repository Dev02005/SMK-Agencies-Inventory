import { ChevronRight, FileText, LogOut, MessageCircle, Package, Phone } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { SiteDoodle } from "@/components/sign-in/site-doodle";
import { requireCustomer } from "@/lib/auth";
import { hasOwnPin } from "@/lib/customer-pins";
import { getAppName, getBanners, getCustomerAccount, getCustomerOrders, getCustomerCatalogue, getCustomerQuotations, getFirm, getLoyaltyBalance } from "@/lib/data";
import { formatDate, formatINR, todayISO } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import { lineQty } from "@/lib/quantities";
import { getWhatsAppConfig } from "@/lib/whatsapp/service";
import { whatsappUrl } from "@/lib/whatsapp/url";
import { customerSignOut } from "./actions";
import { BannerPanel } from "./banner-panel";
import { Catalogue } from "./catalogue";
import { PlaceOrder } from "./place-order";
import { SetPinDialog } from "./set-pin-dialog";
import { StatementView } from "./statement-view";

export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };

/** How an order stands, in the customer's words. */
const customerOrderState: Record<string, { label: string; tone: string }> = {
  new: { label: "Waiting for us to confirm", tone: "bg-warning-soft text-warning" },
  confirmed: { label: "Confirmed", tone: "bg-accent-soft text-accent" },
  partly_dispatched: { label: "Part sent", tone: "bg-accent-soft text-accent" },
  dispatched: { label: "Sent", tone: "bg-good-soft text-good" },
  cancelled: { label: "Cancelled", tone: "bg-danger-soft text-danger" },
};

export default function PortalPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-gradient-to-br from-[#03201e] via-[#06302c] to-[#021614]" />}>
      <Account />
    </Suspense>
  );
}

async function Account() {
  const { partyId } = await requireCustomer();
  const [account, firm, app, wa, quotations, orders, catalogue, banners, loyaltyPoints] = await Promise.all([
    getCustomerAccount(partyId),
    getFirm(),
    getAppName(),
    getWhatsAppConfig(),
    getCustomerQuotations(partyId),
    getCustomerOrders(partyId),
    getCustomerCatalogue(),
    getBanners({ shown: true }),
    getLoyaltyBalance(partyId),
  ]);
  // What the owner shows them in the Customer app; only what is in stock can be ordered.
  const orderable = catalogue.flatMap((c) => c.products).filter((p) => p.inStock);

  if (!account) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#fafafc] p-6 text-center">
        <div className="max-w-sm">
          <h1 className="font-serif text-[26px] text-[#0f172a]">We couldn&apos;t open your account</h1>
          <p className="mt-2 text-[14px] text-[#64748b]">Please call us{firm.phone ? ` on ${firm.phone}` : ""} and we&apos;ll sort it out.</p>
          <form action={customerSignOut} className="mt-5">
            <button type="submit" className="h-11 rounded-xl bg-[#0c192c] px-5 text-[14.5px] font-semibold text-white">
              Sign out
            </button>
          </form>
        </div>
      </main>
    );
  }

  const { party, ledger, ageing } = account;
  const billed = ledger.filter((e) => e.kind === "sale").reduce((s, e) => s + e.debit, 0);
  const paid = ledger.filter((e) => e.kind === "receipt").reduce((s, e) => s + e.credit, 0);
  const overdue = ageing["31-60"] + ageing["61-90"] + ageing["90+"];
  const firstName = party.name.split(/\s+/)[0];
  const balanceLabel = party.balance > 0.005 ? "You owe us" : party.balance < -0.005 ? "Your advance with us" : "Your account";
  const balanceValue = Math.abs(party.balance) < 0.005 ? "All clear" : formatINR(Math.abs(party.balance));

  const figures = [
    { label: "Billed", value: formatINR(billed), tone: "text-teal-200" },
    { label: "Paid", value: formatINR(paid), tone: "text-emerald-300" },
    { label: "Over 30 days", value: formatINR(overdue), tone: overdue > 0 ? "text-amber-300" : "text-slate-300" },
    { label: "Loyalty points", value: String(loyaltyPoints), tone: "text-[#fcd34d]" },
    ...(party.creditLimit ? [{ label: "Credit limit", value: formatINR(party.creditLimit), tone: "text-slate-300" }] : []),
  ];

  const payLines = [
    wa.upiId && { label: "UPI ID", value: wa.upiId },
    wa.accountNo && { label: "Account no.", value: wa.accountNo },
    wa.ifsc && { label: "IFSC", value: wa.ifsc },
    wa.bankName && { label: "Bank", value: wa.bankName },
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  return (
    <div className="min-h-dvh bg-[#fafafc]">
      {/* The dark header, in the same look as the sign-in page */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#03201e] via-[#06302c] to-[#021614] text-white">
        <div className="blueprint-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 right-0 size-80 rounded-full bg-[#f59e0b]/10 blur-3xl motion-safe:animate-glow" aria-hidden />
        <div className="pointer-events-none absolute -bottom-1 right-0 hidden w-[380px] select-none text-[#99f6e4]/40 sm:block" aria-hidden>
          <SiteDoodle className="h-auto w-full" />
        </div>

        <div className="relative z-10 mx-auto max-w-[960px] px-4 pb-8 pt-5 md:px-8 md:pb-10">
          <div className="flex items-center justify-between gap-3 animate-rise">
            <div className="flex min-w-0 items-center gap-3">
              <Image src="/logo-mark-clear.png" alt="SKA" width={48} height={48} priority className="size-11 shrink-0 object-contain" />
              <p className="truncate text-[15px] font-bold tracking-tight">{firm.name}</p>
            </div>
            <form action={customerSignOut}>
              <button
                type="submit"
                className="flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 text-[13px] font-medium text-white/90 transition-colors hover:bg-white/[0.12]"
              >
                <LogOut size={15} strokeWidth={2} aria-hidden />
                Sign out
              </button>
            </form>
          </div>

          <div className="mt-8 animate-rise [animation-delay:150ms]">
            <div className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-[#fbbf24]" />
              <span className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#fbbf24]">{partyKindLabel(party.kind)} account</span>
            </div>
            <h1 className="mt-1.5 font-serif text-[28px] font-normal leading-[1.15] tracking-tight md:text-[36px]">
              Namaste, <span className="italic text-[#fcd34d]">{firstName}</span>
            </h1>
          </div>

          <div className="mt-6 animate-rise [animation-delay:270ms]">
            <p className="text-[13px] text-slate-300/80">{balanceLabel}</p>
            <p className="text-[40px] font-semibold leading-tight tracking-[-1px] tabular-nums md:text-[48px]">{balanceValue}</p>
            <p className="text-[12px] text-slate-400">As of {formatDate(todayISO())}</p>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {figures.map((f, i) => (
              <div
                key={f.label}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur-md animate-slide-in"
                style={{ animationDelay: `${400 + i * 80}ms` }}
              >
                <dt className="text-[11.5px] text-slate-300/80">{f.label}</dt>
                <dd className={`mt-0.5 text-[17px] font-semibold tabular-nums ${f.tone}`}>{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <main id="main" data-firm={firm.name} data-short={app.shortName} tabIndex={-1} className="mx-auto w-full max-w-[960px] space-y-6 px-4 pb-16 pt-6 focus:outline-none md:px-8">
        {/* The admin's advertisements (Customer app › Banners), first thing under the header. */}
        <BannerPanel banners={banners} />
        {(payLines.length > 0 || firm.phone) && (
          <section aria-labelledby="pay-title" className="surface p-5 md:p-6" data-export-skip>
            <h2 id="pay-title" className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
              Pay or talk to us
            </h2>
            {payLines.length > 0 && (
              <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                {payLines.map((l) => (
                  <div key={l.label} className="flex items-baseline justify-between gap-3 border-b border-hairline pb-2">
                    <dt className="text-[13px] text-ink-secondary">{l.label}</dt>
                    <dd className="select-all font-medium tabular-nums text-ink">{l.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {firm.phone && (
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={`tel:+91${firm.phone}`}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-soft px-4 text-[14.5px] font-medium text-accent hover:bg-accent/10"
                >
                  <Phone size={16} strokeWidth={2} aria-hidden /> Call {firm.phone}
                </a>
                <a
                  href={whatsappUrl(`Hello, this is ${party.name}.`, firm.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-good-soft px-4 text-[14.5px] font-medium text-good hover:bg-good/10"
                >
                  <MessageCircle size={16} strokeWidth={2} aria-hidden /> WhatsApp us
                </a>
              </div>
            )}
          </section>
        )}

        <Catalogue groups={catalogue} />

        {orderable.length > 0 && <PlaceOrder products={orderable} />}

        {orders.length > 0 && (
          <section aria-labelledby="orders-title" className="surface p-5 md:p-6" data-export-skip>
            <h2 id="orders-title" className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
              Your orders
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-secondary">Each order and how far it has got.</p>
            <ul className="mt-3 divide-y divide-hairline">
              {orders.slice(0, 20).map((o) => {
                const state = customerOrderState[o.status];
                return (
                  <li key={o.id} className="flex items-start gap-3 py-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                      <Package size={17} strokeWidth={2} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-ink">Order #{o.orderNo}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${state.tone}`}>{state.label}</span>
                      </span>
                      <span className="block text-[13px] text-ink-secondary">
                        {formatDate(o.date)}
                        {o.deliverBy ? ` · needed by ${formatDate(o.deliverBy)}` : ""}
                        {o.destination ? ` · to ${o.destination}` : ""}
                      </span>
                      <span className="block text-[13px] text-ink">
                        {o.lines
                          .map((l) => `${l.name} ${lineQty(l.qty, { unit: l.unit } as never)}${l.sent > 0 && l.sent < l.qty ? ` (${lineQty(l.sent, { unit: l.unit } as never)} sent)` : ""}`)
                          .join(", ")}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {quotations.length > 0 && (
          <section aria-labelledby="quotes-title" className="surface p-5 md:p-6" data-export-skip>
            <h2 id="quotes-title" className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
              Quotations for you
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-secondary">Open one to read it or download it as a PDF.</p>
            <ul className="mt-3 divide-y divide-hairline">
              {quotations.map((q) => (
                <li key={q.id}>
                  <Link
                    href={`/portal/quotations/${q.id}`}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-card-subtle"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                      <FileText size={17} strokeWidth={2} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-ink">Quotation {q.quoteNo}</span>
                      <span className="block truncate text-[13px] text-ink-secondary">
                        {formatDate(q.date)} · {q.lines.map((l) => l.description).join(", ")}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">{formatINR(q.lines.reduce((s, l) => s + l.qty * l.rate, 0) + (q.charges ?? []).reduce((s, c) => s + c.amount, 0))}</span>
                    <ChevronRight size={17} strokeWidth={2} className="shrink-0 text-ink-tertiary" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <StatementView entries={ledger} title={`Statement ${party.name}`} />

        <p className="pt-4 text-center text-[12px] font-medium text-ink-tertiary">© 2026 D2W</p>
      </main>

      {app.customer.access.requirePinChange && !hasOwnPin(party.id) && <SetPinDialog mobile={party.mobile} />}
    </div>
  );
}
