import type { Metadata } from "next";
import { Suspense } from "react";
import { HelpBot } from "@/components/portal/help-bot";
import { HideOnSignIn } from "@/components/portal/hide-on-sign-in";
import { getOptionalCustomerSession } from "@/lib/auth";
import { getAppName, getCustomerCatalogue, getFirm } from "@/lib/data";
import { getWhatsAppConfig } from "@/lib/whatsapp/service";

/**
 * Every customer page points at the customer app's own install file, so installing from here adds the customer app
 * (not the staff app), and on iPhone the home-screen name says Customer.
 */
export async function generateMetadata(): Promise<Metadata> {
  const app = await getAppName();
  return {
    manifest: "/portal/manifest.webmanifest",
    appleWebApp: { capable: true, title: `${app.shortName} Customer`, statusBarStyle: "default" },
  };
}

export default function PortalLayout({ children }: LayoutProps<"/portal">) {
  return (
    <>
      {children}
      {/* The help bot on every customer page; it loads on its own so the page never waits for it. */}
      <Suspense fallback={null}>
        <HideOnSignIn>
          <Bot />
        </HideOnSignIn>
      </Suspense>
    </>
  );
}

/** The bot's data: the app's and firm's names, contact, how to pay, the products customers see, and whether signed in. */
async function Bot() {
  const [app, firm, wa, catalogue, session] = await Promise.all([getAppName(), getFirm(), getWhatsAppConfig(), getCustomerCatalogue(), getOptionalCustomerSession()]);
  const payLines = [
    wa.upiId && { label: "UPI ID", value: wa.upiId },
    wa.accountNo && { label: "Account no.", value: wa.accountNo },
    wa.ifsc && { label: "IFSC", value: wa.ifsc },
    wa.bankName && { label: "Bank", value: wa.bankName },
  ].filter((x): x is { label: string; value: string } => Boolean(x));
  return (
    <HelpBot
      context={{
        appName: app.name,
        firm: { name: firm.name, phone: firm.phone || undefined, address: firm.address || undefined },
        payLines,
        products: catalogue.flatMap((c) =>
          c.products.map((p) => ({ id: p.id, brand: p.brand, name: p.name, variant: p.variant, category: c.label, unit: p.unit, price: p.price, inStock: p.inStock })),
        ),
        signedIn: Boolean(session),
      }}
    />
  );
}
