import { ChevronRight, FileText, House, LogOut, MessageCircle, Package, Phone, ReceiptText, ShoppingBag, UserRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { requireCustomer } from "@/lib/auth";
import { hasOwnPin } from "@/lib/customer-pins";
import { getAppName, getBanners, getCustomerAccount, getCustomerCatalogue, getCustomerOrders, getCustomerPurchases, getCustomerQuotations, getFirm, getLoyaltyBalance } from "@/lib/data";
import { formatDate, formatINR, formatNumber, todayISO } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import { lineQty } from "@/lib/quantities";
import { unitLabel } from "@/lib/sales";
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

/** The customer's page in five parts, one at a time (?tab=), so a phone shows one clean screen and not one long scroll. */
const tabs = [
  { key: "home", label: "Home", icon: House },
  { key: "products", label: "Products", icon: ShoppingBag },
  { key: "purchases", label: "Purchases", icon: ReceiptText },
  { key: "statement", label: "Statement", icon: FileText },
  { key: "account", label: "Account", icon: UserRound },
] as const;
type Tab = (typeof tabs)[number]["key"];

const bucketTone = { "0-7": "bg-accent", "8-30": "bg-accent/60", "31-60": "bg-warning", "61-90": "bg-danger/70", "90+": "bg-danger" };
const qtyText = (qty: number, unit: string) => `${formatNumber(qty)} ${unitLabel[unit] ?? unit}`;

export default function PortalPage({ searchParams }: PageProps<"/portal">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f6f7f9]" />}>
      <Account searchParams={searchParams} />
    </Suspense>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/portal">["searchParams"] }) {
  const { partyId } = await requireCustomer();
  const [params, account, firm, app, wa, quotations, orders, catalogue, banners, loyaltyPoints, purchases] = await Promise.all([
    searchParams,
    getCustomerAccount(partyId),
    getFirm(),
    getAppName(),
    getWhatsAppConfig(),
    getCustomerQuotations(partyId),
    getCustomerOrders(partyId),
    getCustomerCatalogue(),
    getBanners({ shown: true }),
    getLoyaltyBalance(partyId),
    getCustomerPurchases(partyId),
  ]);
  const tab: Tab = tabs.some((t) => t.key === params.tab) ? (params.tab as Tab) : "home";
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
  const ageingTotal = Object.values(ageing).reduce((s, v) => s + v, 0);
  const firstName = party.name.split(/\s+/)[0];
  const balanceLabel = party.balance > 0.005 ? "You owe us" : party.balance < -0.005 ? "Your advance with us" : "Your account";
  const balanceValue = Math.abs(party.balance) < 0.005 ? "All clear" : formatINR(Math.abs(party.balance));
  const limit = party.creditLimit;
  const used = limit ? Math.min(100, (Math.max(party.balance, 0) / limit) * 100) : 0;

  const payLines = [
    wa.upiId && { label: "UPI ID", value: wa.upiId },
    wa.accountNo && { label: "Account no.", value: wa.accountNo },
    wa.ifsc && { label: "IFSC", value: wa.ifsc },
    wa.bankName && { label: "Bank", value: wa.bankName },
  ].filter((x): x is { label: string; value: string } => Boolean(x));
  const openOrders = orders.filter((o) => o.status !== "dispatched" && o.status !== "cancelled");

  const figures = [
    { label: "Billed", value: formatINR(billed) },
    { label: "Paid", value: formatINR(paid) },
    { label: "Over 30 days", value: formatINR(overdue), warn: overdue > 0 },
    { label: "Loyalty points", value: String(loyaltyPoints) },
  ];

  return (
    <div className="min-h-dvh bg-[#f6f7f9]">
      {/* A short header: who we are, who they are, and what they owe. */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#03201e] via-[#06302c] to-[#021614] text-white">
        <div className="blueprint-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative mx-auto max-w-[960px] px-4 pb-5 pt-4 md:px-8 md:pb-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image src="/logo-mark-clear.png" alt="SKA" width={40} height={40} priority className="size-9 shrink-0 object-contain" />
              <p className="truncate text-[14px] font-bold tracking-tight">{firm.name}</p>
            </div>
            <form action={customerSignOut}>
              <button type="submit" className="flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 text-[13px] font-medium text-white/90 transition-colors hover:bg-white/[0.12]">
                <LogOut size={15} strokeWidth={2} aria-hidden />
                Sign out
              </button>
            </form>
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#fbbf24]">{partyKindLabel(party.kind)} account</p>
              <h1 className="mt-1 font-serif text-[26px] leading-tight md:text-[30px]">
                Namaste, <span className="italic text-[#fcd34d]">{firstName}</span>
              </h1>
            </div>
            <div className="text-right">
              <p className="text-[12.5px] text-slate-300/80">{balanceLabel}</p>
              <p className="text-[30px] font-semibold leading-tight tracking-[-0.6px] tabular-nums md:text-[34px]">{balanceValue}</p>
              <p className="text-[11.5px] text-slate-400">As of {formatDate(todayISO())}</p>
            </div>
          </div>
        </div>
      </header>

      {/* The five parts, always in reach at the top. */}
      <nav aria-label="Your account" className="sticky top-0 z-20 border-b border-hairline bg-white/95 backdrop-blur" data-export-skip>
        <div className="no-scrollbar mx-auto flex max-w-[960px] gap-1 overflow-x-auto px-3 md:px-7">
          {tabs.map((t) => {
            const active = t.key === tab;
            return (
              <Link
                key={t.key}
                href={t.key === "home" ? "/portal" : `/portal?tab=${t.key}`}
                aria-current={active ? "page" : undefined}
                scroll={false}
                className={`flex h-12 shrink-0 items-center gap-1.5 border-b-2 px-3 text-[14px] transition-colors ${active ? "border-[#0d9488] font-semibold text-[#0f172a]" : "border-transparent text-ink-secondary hover:text-ink"}`}
              >
                <t.icon size={16} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <main id="main" data-firm={firm.name} data-short={app.shortName} tabIndex={-1} className="mx-auto w-full max-w-[960px] space-y-5 px-4 pb-16 pt-5 focus:outline-none md:px-8">
        {tab === "home" && (
          <>
            {/* The admin's advertisements (Customer app › Banners). */}
            <BannerPanel banners={banners} />

            <dl className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
              {figures.map((f) => (
                <div key={f.label} className="surface p-3.5">
                  <dt className="text-[12px] text-ink-secondary">{f.label}</dt>
                  <dd className={`mt-0.5 text-[17px] font-semibold tabular-nums ${f.warn ? "text-warning" : "text-ink"}`}>{f.value}</dd>
                </div>
              ))}
            </dl>

            {/* The things they come for, one tap each. */}
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
              <QuickLink href="/portal?tab=products" icon={ShoppingBag} label="Order goods" hint={orderable.length ? `${orderable.length} in stock` : "See our products"} tone="bg-accent-soft text-accent" />
              <QuickLink href="/portal?tab=purchases" icon={ReceiptText} label="My purchases" hint={`${purchases.length} ${purchases.length === 1 ? "bill" : "bills"}`} tone="bg-[#ccfbf1] text-[#0f766e]" />
              <QuickLink href="/portal?tab=account" icon={Wallet} label="Pay us" hint={payLines.length ? "UPI and bank details" : "How to pay"} tone="bg-good-soft text-good" />
              {firm.phone ? (
                <QuickLink href={whatsappUrl(`Hello, this is ${party.name}.`, firm.phone)} external icon={MessageCircle} label="WhatsApp us" hint={firm.phone} tone="bg-warning-soft text-warning" />
              ) : (
                <QuickLink href="/portal?tab=statement" icon={FileText} label="Statement" hint="Bills and payments" tone="bg-warning-soft text-warning" />
              )}
            </div>

            {openOrders.length > 0 && <OrdersList title="Your orders on the way" orders={openOrders.slice(0, 5)} />}

            <Section title="Recent purchases" action={purchases.length > 3 ? <SeeAll href="/portal?tab=purchases">See all</SeeAll> : undefined}>
              <PurchaseList purchases={purchases.slice(0, 3)} />
            </Section>

            {quotations.length > 0 && <QuotationsList quotations={quotations} />}
          </>
        )}

        {tab === "products" && (
          <>
            <Catalogue groups={catalogue} />
            {orderable.length > 0 ? <PlaceOrder products={orderable} /> : <p className="surface p-5 text-center text-[14px] text-ink-secondary">Nothing can be ordered right now. Please call us.</p>}
          </>
        )}

        {tab === "purchases" && (
          <>
            <Section title="Your purchases" hint="Every bill, newest first.">
              <PurchaseList purchases={purchases} />
            </Section>
            {orders.length > 0 && <OrdersList title="Your orders" orders={orders.slice(0, 30)} />}
            {quotations.length > 0 && <QuotationsList quotations={quotations} />}
          </>
        )}

        {tab === "statement" && (
          <>
            {ageingTotal > 0 && (
              <Section title="Still to pay, by age" hint="How long each unpaid amount has been waiting.">
                <ul className="space-y-2.5">
                  {(Object.keys(ageing) as (keyof typeof ageing)[]).map((bucket) => (
                    <li key={bucket} className="grid grid-cols-[76px_1fr_auto] items-center gap-3 text-[13px]">
                      <span className="text-ink-secondary">{bucket} days</span>
                      <span className="h-2 overflow-hidden rounded-full bg-hairline">
                        <span className={`block h-full ${bucketTone[bucket]}`} style={{ width: `${(ageing[bucket] / ageingTotal) * 100}%` }} />
                      </span>
                      <span className="text-right tabular-nums text-ink">{formatINR(ageing[bucket])}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            <StatementView entries={ledger} title={`Statement ${party.name}`} />
          </>
        )}

        {tab === "account" && (
          <>
            <Section title="Your details" hint="Something wrong? Call us and we'll correct it.">
              <dl className="divide-y divide-hairline">
                {[
                  { label: "Name", value: party.name },
                  { label: "Account", value: partyKindLabel(party.kind) },
                  { label: "Place", value: [party.place, party.region].filter(Boolean).join(", ") },
                  { label: "Mobile", value: party.mobile ? `+91 ${party.mobile}` : undefined },
                  { label: "GSTIN", value: party.gstin },
                  { label: "Loyalty points", value: String(loyaltyPoints) },
                ]
                  .filter((r) => r.value)
                  .map((r) => (
                    <div key={r.label} className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-[13px] text-ink-secondary">{r.label}</dt>
                      <dd className="text-right text-[14.5px] font-medium text-ink">{r.value}</dd>
                    </div>
                  ))}
              </dl>
            </Section>

            {limit ? (
              <Section title="Credit limit">
                <p className="text-[22px] font-semibold tabular-nums text-ink">{formatINR(limit)}</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-hairline" role="img" aria-label={`${Math.round(used)}% of credit limit used`}>
                  <div className={party.balance > limit ? "h-full bg-danger" : "h-full bg-accent"} style={{ width: `${used}%` }} />
                </div>
                <p className="mt-2 text-[13px] text-ink-secondary">
                  {party.balance > limit ? <span className="text-danger">Over by {formatINR(party.balance - limit)}</span> : `${formatINR(limit - Math.max(party.balance, 0))} still available`}
                </p>
              </Section>
            ) : null}

            {(payLines.length > 0 || firm.phone) && (
              <Section title="Pay or talk to us">
                {payLines.length > 0 && (
                  <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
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
                    <a href={`tel:+91${firm.phone}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-soft px-4 text-[14.5px] font-medium text-accent hover:bg-accent/10">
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
              </Section>
            )}

            <form action={customerSignOut}>
              <button type="submit" className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-hairline bg-white text-[14.5px] font-medium text-ink-secondary hover:text-ink">
                <LogOut size={16} aria-hidden /> Sign out
              </button>
            </form>
          </>
        )}

        <p className="pt-4 text-center text-[12px] font-medium text-ink-tertiary">© 2026 D2W</p>
      </main>

      {app.customer.access.requirePinChange && !hasOwnPin(party.id) && <SetPinDialog mobile={party.mobile} />}
    </div>
  );
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="surface p-4 md:p-6" data-export-skip>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{title}</h2>
          {hint && <p className="mt-0.5 text-[13px] text-ink-secondary">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function SeeAll({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-0.5 text-[13.5px] font-medium text-link hover:underline">
      {children} <ChevronRight size={15} aria-hidden />
    </Link>
  );
}

function QuickLink({ href, icon: Icon, label, hint, tone, external }: { href: string; icon: typeof House; label: string; hint: string; tone: string; external?: boolean }) {
  const body = (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon size={19} strokeWidth={1.9} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-semibold text-ink">{label}</span>
        <span className="block truncate text-[12.5px] text-ink-secondary">{hint}</span>
      </span>
    </>
  );
  const className = "surface flex items-center gap-3 p-3.5 transition-colors hover:bg-card-subtle";
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {body}
    </a>
  ) : (
    <Link href={href} className={className}>
      {body}
    </Link>
  );
}

function PurchaseList({ purchases }: { purchases: Awaited<ReturnType<typeof getCustomerPurchases>> }) {
  if (purchases.length === 0) return <p className="py-2 text-[14px] text-ink-secondary">No bills yet.</p>;
  return (
    <ul className="divide-y divide-hairline">
      {purchases.map((p) => (
        <li key={p.key} className="flex items-start gap-3 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#ccfbf1] text-[#0f766e]">
            <ReceiptText size={17} strokeWidth={2} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-medium text-ink">Bill {p.billNo}</span>
              <span className="font-semibold tabular-nums text-ink">{formatINR(p.amount)}</span>
            </span>
            <span className="block text-[12.5px] text-ink-secondary">
              {p.date ? formatDate(p.date) : ""} · from {p.from}
            </span>
            <span className="mt-1 block text-[13.5px] text-ink">
              {p.items.map((i, n) => (
                <span key={n} className="mr-3 inline-block whitespace-nowrap">
                  <span className="font-medium">{i.name}</span> <span className="tabular-nums text-ink-secondary">{qtyText(i.qty, i.unit)}</span>
                </span>
              ))}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function OrdersList({ title, orders }: { title: string; orders: Awaited<ReturnType<typeof getCustomerOrders>> }) {
  return (
    <Section title={title} hint="Each order and how far it has got.">
      <ul className="divide-y divide-hairline">
        {orders.map((o) => {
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
                <span className="block text-[12.5px] text-ink-secondary">
                  {formatDate(o.date)}
                  {o.deliverBy ? ` · needed by ${formatDate(o.deliverBy)}` : ""}
                  {o.destination ? ` · to ${o.destination}` : ""}
                </span>
                <span className="block text-[13.5px] text-ink">
                  {o.lines
                    .map((l) => `${l.name} ${lineQty(l.qty, { unit: l.unit } as never)}${l.sent > 0 && l.sent < l.qty ? ` (${lineQty(l.sent, { unit: l.unit } as never)} sent)` : ""}`)
                    .join(", ")}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function QuotationsList({ quotations }: { quotations: Awaited<ReturnType<typeof getCustomerQuotations>> }) {
  return (
    <Section title="Quotations for you" hint="Open one to read it or download it as a PDF.">
      <ul className="divide-y divide-hairline">
        {quotations.map((q) => (
          <li key={q.id}>
            <Link href={`/portal/quotations/${q.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-card-subtle">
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
    </Section>
  );
}
