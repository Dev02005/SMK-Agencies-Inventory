import Image from "next/image";
import { InstallAppButton } from "./install-app-button";
import type { ReactNode } from "react";
import { FileDown, Receipt, Truck, Wallet, Warehouse } from "lucide-react";
import { getAppName, getFirm, getGodowns, getOwnerName, getProducts } from "@/lib/data";
import { siteDescriptionFor, siteUrl } from "@/lib/site";
import { SiteDoodle } from "./site-doodle";
import { SteelMesh } from "./steel-mesh";
import { PRIMARY_LOGO } from "@/lib/firm-logo";

/** Shown for a moment while the firm's details load: the same split, so nothing jumps. */
export function SignInFallback({ variant }: { variant: "staff" | "customer" }) {
  return (
    <main className="min-h-dvh w-full bg-[#fafafc] lg:grid lg:h-dvh lg:grid-cols-12 lg:bg-white">
      <div
        className={`hidden lg:col-span-7 lg:block lg:border-r lg:border-hairline bg-gradient-to-br ${
          variant === "staff" ? "from-[#eef2fc] via-[#f6f8fd] to-white" : "from-[#eaf6f6] via-[#f4faf9] to-white"
        }`}
      />
    </main>
  );
}

function renderHeadline(text: string, italicClass: string) {
  return text.split(/(\*[^*]+\*)/g).map((part, i) =>
    part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
      <span key={i} className={italicClass}>
        {part.slice(1, -1)}
      </span>
    ) : (
      part
    ),
  );
}

/**
 * The look shared by the two separate sign-in pages: staff (/login) and customers (/portal/login). Each page has only
 * its own form; the dark showcase panel on the left (desktop) tells each one what they get.
 */
export async function SignInShell({ variant, children }: { variant: "staff" | "customer"; children: ReactNode }) {
  // The heading and public-view copy come from Settings › App name; the business details stay the firm's.
  const [firm, app, owner, products, godowns] = await Promise.all([getFirm(), getAppName(), getOwnerName(), getProducts(), getGodowns()]);
  // The brands and godown places come from Settings › Products and Settings › Godowns, so they follow the records.
  const brands = [...new Set(products.filter((p) => p.active && !/^others?$/i.test(p.brand.trim())).map((p) => p.brand).filter(Boolean))];
  const places = [...new Set(godowns.filter((g) => g.own).map((g) => g.place || g.name).filter(Boolean))];
  const dealerLine = [
    brands.length > 0 && `Dealer: ${brands.join(", ")}`,
    places.length > 0 && `Godowns at ${places.join(" & ")}`,
    firm.phone,
  ]
    .filter(Boolean)
    .join(", ");

  const autoCard0Text = `Live stock tracking across ${places.length > 0 ? `${places.join(", ")} and ` : "our own and "}company depot godowns`;
  const staffCards = app.employee.cards;
  const customerCards = app.customer.cards;

  const cards =
    variant === "staff"
      ? [
          {
            icon: Warehouse,
            tone: "bg-accent-soft border-accent/20 text-accent",
            title: staffCards[0].title,
            text: staffCards[0].text || autoCard0Text,
          },
          {
            icon: Receipt,
            tone: "bg-good-soft border-good/20 text-good",
            title: staffCards[1].title,
            text: staffCards[1].text,
          },
          {
            icon: Truck,
            tone: "bg-brand-soft border-brand/20 text-brand",
            title: staffCards[2].title,
            text: staffCards[2].text,
          },
        ]
      : [
          {
            icon: Receipt,
            tone: "bg-teal-soft border-teal/20 text-teal",
            title: customerCards[0].title,
            text: customerCards[0].text,
          },
          {
            icon: Wallet,
            tone: "bg-good-soft border-good/20 text-good",
            title: customerCards[1].title,
            text: customerCards[1].text,
          },
          {
            icon: FileDown,
            tone: "bg-brand-soft border-brand/20 text-brand",
            title: customerCards[2].title,
            text: customerCards[2].text,
          },
        ];

  const proprietorLine = app.proprietor || (owner ? `Proprietor: ${owner}` : "");
  const headline = variant === "staff" ? app.employee.headline : app.customer.headline;
  const subtitle = variant === "staff" ? app.employee.subtitle || dealerLine : app.customer.subtitle;

  const business = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: firm.name,
    description: siteDescriptionFor(firm),
    url: `${siteUrl}/login`,
    logo: `${siteUrl}${PRIMARY_LOGO}`,
    telephone: `+91${firm.phone}`,
    taxID: firm.gstin,
    address: { "@type": "PostalAddress", streetAddress: firm.address, addressCountry: "IN" },
  };

  return (
    <main className="min-h-dvh w-full flex flex-col bg-[#fafafc] lg:grid lg:h-dvh lg:max-h-dvh lg:grid-cols-12 lg:overflow-hidden lg:bg-white selection:bg-[#0068d1] selection:text-white">
      {/* Top-right: install this sign-in's own app (staff or customer), a separate icon for each. */}
      <InstallAppButton variant={variant} />
      {variant === "staff" && <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026") }}
      />}

      {/* LEFT COLUMN: brand showcase panel, light themed. Desktop only; phones get the short brand header above the form. */}
      <section
        className={`relative hidden overflow-hidden lg:col-span-7 xl:col-span-7 lg:flex flex-col justify-between p-7 xl:p-9 h-full max-h-dvh lg:border-r lg:border-hairline bg-gradient-to-br ${
          variant === "staff" ? "from-[#eef2fc] via-[#f6f8fd] to-white" : "from-[#eaf6f6] via-[#f4faf9] to-white"
        }`}
      >
        {variant === "staff" ? (
          <>
            {/* Ambient tints */}
            <div
              className="absolute -top-32 -left-32 size-96 rounded-full bg-accent/10 blur-3xl pointer-events-none motion-safe:animate-glow"
              aria-hidden="true"
            />
            <div
              className="absolute top-1/2 right-0 size-80 rounded-full bg-brand/8 blur-3xl pointer-events-none motion-safe:animate-glow [animation-delay:-4s]"
              aria-hidden="true"
            />
            {/* Steel reinforcement mesh across the whole panel, strongest towards the bottom right, with light sweeping over it */}
            <SteelMesh className="steel-fade absolute inset-0 size-full pointer-events-none select-none" />
          </>
        ) : (
          <>
            <div
              className="absolute -top-24 -left-24 size-80 rounded-full bg-teal/10 blur-3xl pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-24 right-0 size-96 rounded-full bg-brand/8 blur-3xl pointer-events-none motion-safe:animate-glow"
              aria-hidden="true"
            />
            <div className="absolute bottom-8 right-6 w-[320px] xl:w-[360px] text-teal/[0.18] pointer-events-none select-none" aria-hidden="true">
              <SiteDoodle className="w-full h-auto" />
            </div>
          </>
        )}

        {/* TOP BRAND HEADER */}
        <div className="relative z-10 flex items-center gap-3 animate-rise">
          <Image
            src={PRIMARY_LOGO}
            alt="SKA"
            width={56}
            height={56}
            priority
            unoptimized
            className="size-12 sm:size-13 shrink-0 object-contain"
          />
          <div>
            <h2 className="text-[17px] sm:text-[18px] font-bold tracking-tight text-ink leading-tight">
              {app.name}
            </h2>
            <p className={`text-[12px] font-medium ${variant === "staff" ? "text-accent" : "text-teal"}`}>
              {app.tagline}
            </p>
            {proprietorLine && <p className="text-[11.5px] text-ink-secondary font-medium">{proprietorLine}</p>}
          </div>
        </div>

        {/* MIDDLE HERO CONTENT & CUSTOMER-FACING HIGHLIGHT CARDS */}
        <div className="relative z-10 my-auto py-2 max-w-xl">
          {/* Hero Headline */}
          <h1 className="font-serif text-[26px] sm:text-[32px] xl:text-[36px] font-normal leading-[1.12] text-ink tracking-tight animate-rise [animation-delay:270ms]">
            {renderHeadline(headline, variant === "staff" ? "italic font-serif text-accent" : "italic font-serif text-teal")}
          </h1>

          {/* Location & Dealership Subtitle */}
          {subtitle && (
            <p className="mt-2 text-[12px] sm:text-[12.5px] leading-relaxed text-ink-secondary line-clamp-2 animate-rise [animation-delay:390ms]">
              {subtitle}
            </p>
          )}

          {/* Three cards: what this door opens */}
          <div className="mt-3.5 sm:mt-5 space-y-2 sm:space-y-2.5">
            {cards.map((card, i) => (
              <div
                key={card.title}
                className="rounded-xl bg-card/80 hover:bg-card border border-hairline hover:border-ink/15 p-2.5 sm:p-3 backdrop-blur-md transition-colors flex items-center gap-3.5 shadow-xs animate-slide-in"
                style={{ animationDelay: `${550 + i * 100}ms` }}
              >
                <div className={`grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-xl border shrink-0 ${card.tone}`}>
                  <card.icon size={19} strokeWidth={2} aria-hidden />
                </div>
                <div>
                  <p className="text-[13.5px] sm:text-[14px] font-bold text-ink tracking-tight">{card.title}</p>
                  <p className="text-[11px] sm:text-[11.5px] text-ink-secondary leading-snug mt-0.5">{card.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* BOTTOM FOOTER */}
        <p className="relative z-10 pt-2 text-[11px] text-ink-tertiary font-medium">© 2026 D2W</p>
      </section>

      {/* RIGHT COLUMN: Clean White Sign-in Form */}
      <section className="flex flex-1 flex-col items-center px-5 pt-16 pb-6 sm:px-7 sm:pt-20 lg:col-span-5 xl:col-span-5 lg:justify-center lg:p-7 xl:p-9 bg-[#fafafc] lg:bg-white lg:h-full lg:max-h-dvh lg:overflow-hidden">
        <div className="w-full max-w-[400px] animate-rise [animation-delay:120ms]">
          {/* Phone and tablet brand header (the dark showcase panel is desktop only) */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src={PRIMARY_LOGO} alt="SKA" width={110} height={46} priority unoptimized className="h-auto w-14 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="font-serif text-[18px] font-semibold leading-tight tracking-tight text-[#0f172a]">{app.name}</p>
              <p className="mt-0.5 text-[12.5px] font-medium text-[#b45309]">{app.tagline}</p>
            </div>
          </div>
          {children}
        </div>
        {/* On desktop the same line sits at the foot of the dark panel. */}
        <p className="mt-auto pt-10 text-[12px] font-medium text-[#94a3b8] lg:hidden">© 2026 D2W</p>
      </section>
    </main>
  );
}
