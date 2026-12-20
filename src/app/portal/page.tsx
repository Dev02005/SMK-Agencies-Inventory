import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerAppShell, type CustomerPortalData, type PortalTab } from "@/components/portal/customer-app-shell";
import { getOptionalCustomerSession } from "@/lib/auth";
import { hasOwnPin } from "@/lib/customer-pins";
import {
  getAboutUs,
  getAppName,
  getBanners,
  getCustomerAccount,
  getCustomerCatalogue,
  getCustomerOrders,
  getCustomerQuotations,
  getFaqs,
  getCustomerOffers,
  getFirm,
  getLoyaltyBalance,
  getLoyaltyHistory,
  getLoyaltySettings,
} from "@/lib/data";
import { getWhatsAppConfig } from "@/lib/whatsapp/service";
import { customerSignOut } from "./actions";
import { SetPinDialog } from "./set-pin-dialog";

export async function generateMetadata(): Promise<Metadata> {
  const [firm, app] = await Promise.all([getFirm(), getAppName()]);
  const title = `${app.name} • Order Cement & TMT Steel`;
  const description = `${firm.name}${firm.address ? `, ${firm.address}` : ""}: wholesale cement, TMT steel bars, live order tracking, and customer account portal (${app.shortName}).`;
  return {
    title,
    description,
    keywords: [firm.name, app.shortName, "cement wholesale", "TMT steel", "building materials", "Polaki", "Srikakulam"],
    alternates: { canonical: "/portal" },
    openGraph: {
      type: "website",
      title,
      description,
      url: "/portal",
      locale: "en_IN",
    },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

const tabAliases: Record<string, PortalTab> = {
  home: "home",
  products: "home",
  orders: "orders",
  wallet: "wallet",
  statement: "wallet",
  purchases: "wallet",
  account: "account",
  cart: "cart",
  about: "about",
  faq: "faq",
};

export default function PortalPage({ searchParams }: PageProps<"/portal">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f6f7f9]" />}>
      <PortalScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function PortalScreen({ searchParams }: { searchParams: PageProps<"/portal">["searchParams"] }) {
  const [params, session, firm, app, wa, catalogue, banners, about, allFaqs] = await Promise.all([
    searchParams,
    getOptionalCustomerSession(),
    getFirm(),
    getAppName(),
    getWhatsAppConfig(),
    getCustomerCatalogue(),
    getBanners({ shown: true }),
    getAboutUs(),
    getFaqs(),
  ]);

  const rawTab = typeof params.tab === "string" ? params.tab : "home";
  const initialTab: PortalTab = tabAliases[rawTab] ?? "home";

  const payLines = [
    wa.upiId && { label: "UPI ID", value: wa.upiId },
    wa.accountNo && { label: "Account no.", value: wa.accountNo },
    wa.ifsc && { label: "IFSC", value: wa.ifsc },
    wa.bankName && { label: "Bank", value: wa.bankName },
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  let customerData: CustomerPortalData | undefined;
  let mobileForPinPrompt: string | undefined;
  let showPinDialog = false;

  if (session) {
    const [account, quotations, orders, loyaltyPoints, loyaltySettings, loyaltyHistory] = await Promise.all([
      getCustomerAccount(session.partyId),
      getCustomerQuotations(session.partyId),
      getCustomerOrders(session.partyId),
      getLoyaltyBalance(session.partyId),
      getLoyaltySettings(),
      getLoyaltyHistory(session.partyId, 8),
    ]);

    if (!account) {
      return (
        <main className="grid min-h-dvh place-items-center bg-[#f6f7f9] p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-[#e5e7eb] bg-white p-6">
            <h1 className="text-[20px] font-bold text-[#0f172a]">We couldn&apos;t open your account</h1>
            <p className="mt-2 text-[14px] text-[#64748b]">
              Please call us{firm.phone ? ` on ${firm.phone}` : ""} and we&apos;ll sort it out.
            </p>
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
    const billed = ledger.filter((e) => e.kind === "sale" || e.kind === "debit_note").reduce((s, e) => s + e.debit, 0);
    const paid = ledger.filter((e) => e.kind === "receipt").reduce((s, e) => s + e.credit, 0);
    const overdue = ageing["31-60"] + ageing["61-90"] + ageing["90+"];
    const hasCustomPin = hasOwnPin(party.id);

    showPinDialog = app.customer.access.requirePinChange && !hasCustomPin;
    mobileForPinPrompt = party.mobile;

    customerData = {
      profile: {
        id: party.id,
        name: party.name,
        kind: party.kind,
        place: party.place,
        region: party.region,
        mobile: party.mobile,
        email: party.email,
        gstin: party.gstin,
        balance: party.balance,
        creditLimit: party.creditLimit,
        loyaltyPoints,
        hasCustomPin,
      },
      billed,
      paid,
      overdue,
      ageing,
      ledger,
      orders,
      quotations,
      loyalty: {
        points: loyaltyPoints,
        enabled: loyaltySettings.enabled,
        pointsPerOrder: loyaltySettings.pointsPerOrder,
        perAmount: loyaltySettings.perAmount,
        pointValue: loyaltySettings.pointValue,
        minRedeem: loyaltySettings.minRedeem,
        note: loyaltySettings.note,
        history: loyaltyHistory.map((h) => ({ id: h.id, points: h.points, reason: h.reason, at: h.at })),
      },
    };
  }

  const offers = await getCustomerOffers(session?.partyId);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WholesaleStore",
    name: firm.name,
    description: `${firm.name}${firm.address ? `, ${firm.address}` : ""}: wholesale cement and TMT steel supplier.`,
    ...(firm.phone ? { telephone: firm.phone } : {}),
    ...(firm.address ? { address: { "@type": "PostalAddress", streetAddress: firm.address, addressCountry: "IN" } } : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      {showPinDialog && <SetPinDialog mobile={mobileForPinPrompt} />}
      <CustomerAppShell
        mode="live"
        initialTab={initialTab}
        firm={{ name: firm.name, phone: firm.phone, address: firm.address, gstin: firm.gstin }}
        shortName={app.shortName}
        appName={app.name}
        banners={banners}
        catalogue={catalogue}
        payLines={payLines}
        customer={customerData}
        about={about}
        faqs={allFaqs.filter((f) => f.shownInPortal)}
        offers={offers}
      />
    </>
  );
}
