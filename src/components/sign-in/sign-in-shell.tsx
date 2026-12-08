import Image from "next/image";
import type { ReactNode } from "react";
import { FileDown, Receipt, Truck, Wallet, Warehouse } from "lucide-react";
import { getAppName, getFirm, getGodowns, getOwnerName, getProducts } from "@/lib/data";
import { siteDescriptionFor, siteUrl } from "@/lib/site";
import { LorryDoodle } from "./lorry-doodle";
import { SiteDoodle } from "./site-doodle";

/** Shown for a moment while the firm's details load: the same split, so nothing jumps. */
export function SignInFallback({ variant }: { variant: "staff" | "customer" }) {
  return (
    <main className="min-h-dvh w-full bg-[#fafafc] lg:grid lg:h-dvh lg:grid-cols-12 lg:bg-white">
      <div
        className={`hidden lg:col-span-7 lg:block bg-gradient-to-br ${
          variant === "staff" ? "from-[#061224] via-[#091b36] to-[#040d1a]" : "from-[#03201e] via-[#06302c] to-[#021614]"
        }`}
      />
    </main>
  );
}

/**
 * The look shared by the two separate sign-in pages: staff (/login) and customers (/portal/login). Each page has only
 * its own form; the dark showcase panel on the left (desktop) tells each one what they get.
 */
export async function SignInShell({ variant, children }: { variant: "staff" | "customer"; children: ReactNode }) {
  // The heading is the app's name (Settings › App name); the business details below stay the firm's.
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

  const cards =
    variant === "staff"
      ? [
          {
            icon: Warehouse,
            tone: "bg-sky-500/15 border-sky-400/30 text-sky-400",
            title: "Multi-Godown Inventory",
            text: `Live stock tracking across ${places.length > 0 ? `${places.join(", ")} and ` : "our own and "}company depot godowns`,
          },
          {
            icon: Receipt,
            tone: "bg-emerald-500/15 border-emerald-400/30 text-emerald-400",
            title: "Wholesale & Retail Billing",
            text: "Instant counter sales, wholesale orders & owner price approval workflow",
          },
          {
            icon: Truck,
            tone: "bg-amber-500/15 border-amber-400/30 text-amber-400",
            title: "Mill Dispatches & Fleet",
            text: "Direct mill lorry shipments, freight tracking & driver cash management",
          },
        ]
      : [
          {
            icon: Receipt,
            tone: "bg-sky-500/15 border-sky-400/30 text-sky-400",
            title: "Every bill",
            text: "Godown and lorry bills with their items and totals",
          },
          {
            icon: Wallet,
            tone: "bg-emerald-500/15 border-emerald-400/30 text-emerald-400",
            title: "Payments & balance",
            text: "Each payment you made and what is still due",
          },
          {
            icon: FileDown,
            tone: "bg-amber-500/15 border-amber-400/30 text-amber-400",
            title: "Your statement",
            text: "Download your account statement as PDF or Excel",
          },
        ];

  const business = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: firm.name,
    description: siteDescriptionFor(firm),
    url: `${siteUrl}/login`,
    logo: `${siteUrl}/logo.png`,
    telephone: `+91${firm.phone}`,
    taxID: firm.gstin,
    address: { "@type": "PostalAddress", streetAddress: firm.address, addressCountry: "IN" },
  };

  return (
    <main className="min-h-dvh w-full flex flex-col bg-[#fafafc] lg:grid lg:h-dvh lg:max-h-dvh lg:grid-cols-12 lg:overflow-hidden lg:bg-white selection:bg-[#0068d1] selection:text-white">
      {variant === "staff" && <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026") }}
      />}

      {/* LEFT COLUMN: Customer-Facing Brand Showcase with Geometric Wireframe (Dark Executive Theme). Desktop only; phones get the short brand header above the form. */}
      <section
        className={`relative hidden overflow-hidden text-white lg:col-span-7 xl:col-span-7 lg:flex flex-col justify-between p-7 xl:p-9 h-full max-h-dvh bg-gradient-to-br ${
          variant === "staff" ? "from-[#061224] via-[#091b36] to-[#040d1a]" : "from-[#03201e] via-[#06302c] to-[#021614]"
        }`}
      >
        {variant === "staff" ? (
          <>
            {/* Ambient Radial Lighting */}
            <div
              className="absolute -top-32 -left-32 size-96 rounded-full bg-[#0068d1]/15 blur-3xl pointer-events-none motion-safe:animate-glow"
              aria-hidden="true"
            />
            <div
              className="absolute top-1/2 right-0 size-80 rounded-full bg-[#38bdf8]/10 blur-3xl pointer-events-none motion-safe:animate-glow [animation-delay:-4s]"
              aria-hidden="true"
            />
            {/* A lorry loaded with cement bags and a bundle of TMT rods, drawn in line along the foot of the panel */}
            <div className="absolute bottom-10 right-6 w-[440px] xl:w-[540px] text-[#93c5fd]/45 pointer-events-none select-none" aria-hidden="true">
              <LorryDoodle className="w-full h-auto" />
            </div>
          </>
        ) : (
          <>
            {/* Customers: a blueprint grid and a house going up, drawn in line, with bags in the saffron of the logo */}
            <div className="blueprint-grid absolute inset-0 pointer-events-none" aria-hidden="true" />
            <div
              className="absolute -bottom-24 right-0 size-96 rounded-full bg-[#f59e0b]/10 blur-3xl pointer-events-none motion-safe:animate-glow"
              aria-hidden="true"
            />
            <div className="absolute bottom-8 right-6 w-[320px] xl:w-[360px] text-[#99f6e4]/45 pointer-events-none select-none" aria-hidden="true">
              <SiteDoodle className="w-full h-auto" />
            </div>
          </>
        )}

        {/* TOP BRAND HEADER */}
        <div className="relative z-10 flex items-center gap-3 animate-rise">
          <Image
            src="/logo-mark-clear.png"
            alt="SKA"
            width={56}
            height={56}
            priority
            className="size-12 sm:size-13 shrink-0 object-contain"
          />
          <div>
            <h2 className="text-[17px] sm:text-[18px] font-bold tracking-tight text-white leading-tight">
              {app.name}
            </h2>
            <p className={`text-[12px] font-medium ${variant === "staff" ? "text-[#7dd3fc]" : "text-[#fcd34d]"}`}>
              Cement and steel, wholesale and retail
            </p>
            {owner && <p className="text-[11.5px] text-white/75 font-medium">Proprietor: {owner}</p>}
          </div>
        </div>

        {/* MIDDLE HERO CONTENT & CUSTOMER-FACING HIGHLIGHT CARDS */}
        <div className="relative z-10 my-auto py-2 max-w-xl">
          {/* Hero Headline */}
          <h1 className="font-serif text-[26px] sm:text-[32px] xl:text-[36px] font-normal leading-[1.12] text-white tracking-tight animate-rise [animation-delay:270ms]">
            {variant === "staff" ? (
              <>
                Every shipment, <span className="italic font-serif text-[#93c5fd]">flawlessly</span> managed.
              </>
            ) : (
              <>
                Your account, <span className="italic font-serif text-[#fcd34d]">always</span> in reach.
              </>
            )}
          </h1>

          {/* Location & Dealership Subtitle */}
          <p className="mt-2 text-[12px] sm:text-[12.5px] leading-relaxed text-slate-300/80 line-clamp-2 animate-rise [animation-delay:390ms]">
            {variant === "staff"
              ? dealerLine
              : "For our customers, sub-dealers, contractors and builders: your bills, payments and balance, any time."}
          </p>

          {/* Three cards: what this door opens */}
          <div className="mt-3.5 sm:mt-5 space-y-2 sm:space-y-2.5">
            {cards.map((card, i) => (
              <div
                key={card.title}
                className="rounded-xl bg-white/[0.04] hover:bg-white/[0.07] hover:border-white/20 border border-white/10 p-2.5 sm:p-3 backdrop-blur-md transition-colors flex items-center gap-3.5 shadow-xs animate-slide-in"
                style={{ animationDelay: `${550 + i * 100}ms` }}
              >
                <div className={`grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-xl border shrink-0 ${card.tone}`}>
                  <card.icon size={19} strokeWidth={2} aria-hidden />
                </div>
                <div>
                  <p className="text-[13.5px] sm:text-[14px] font-bold text-white tracking-tight">{card.title}</p>
                  <p className="text-[11px] sm:text-[11.5px] text-slate-300/80 leading-snug mt-0.5">{card.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* BOTTOM FOOTER */}
        <p className="relative z-10 pt-2 text-[11px] text-slate-400/70 font-medium">© 2026 D2W</p>
      </section>

      {/* RIGHT COLUMN: Clean White Sign-in Form */}
      <section className="flex flex-1 flex-col items-center px-5 pt-12 pb-6 sm:px-7 sm:pt-16 lg:col-span-5 xl:col-span-5 lg:justify-center lg:p-7 xl:p-9 bg-[#fafafc] lg:bg-white lg:h-full lg:max-h-dvh lg:overflow-hidden">
        <div className="w-full max-w-[400px] animate-rise [animation-delay:120ms]">
          {/* Phone and tablet brand header (the dark showcase panel is desktop only) */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/logo.png" alt="SKA" width={110} height={46} priority className="h-auto w-14 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="font-serif text-[18px] font-semibold leading-tight tracking-tight text-[#0f172a]">{app.name}</p>
              <p className="mt-0.5 text-[12.5px] font-medium text-[#b45309]">Cement and steel, wholesale and retail</p>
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
