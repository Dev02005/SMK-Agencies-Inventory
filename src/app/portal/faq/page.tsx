import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { FaqPageView } from "@/components/portal/info-pages";
import { getAppName, getFaqs, getFirm } from "@/lib/data";
import { PRIMARY_LOGO } from "@/lib/firm-logo";

export async function generateMetadata(): Promise<Metadata> {
  const firm = await getFirm();
  return {
    title: `FAQ • ${firm.name}`,
    description: `Frequently asked questions for ${firm.name}: ordering cement & steel, pricing, delivery, payments, and customer portal.`,
    alternates: { canonical: "/portal/faq" },
    robots: { index: true, follow: true },
  };
}

export default function PortalFaqPage({ searchParams }: PageProps<"/portal/faq">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#f6f7f9]" />}>
      <FaqScreen searchParams={searchParams} />
    </Suspense>
  );
}

async function FaqScreen({ searchParams }: { searchParams: PageProps<"/portal/faq">["searchParams"] }) {
  const [params, firm, app, allFaqs] = await Promise.all([searchParams, getFirm(), getAppName(), getFaqs()]);
  const faqs = allFaqs.filter((f) => f.shownInPortal);
  const fromLogin = params.from === "login";
  return (
    <div className="@container flex min-h-dvh flex-col bg-[#f6f7f9]">
      <header className="sticky top-0 z-20 border-b border-[#e5e7eb] bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1160px] items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          <Link href="/portal" className="flex min-w-0 items-center gap-2.5">
            <Image src={PRIMARY_LOGO} alt={firm.name} width={36} height={36} unoptimized className="size-8 shrink-0 object-contain" />
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-bold text-[#0f172a]">{app.name}</p>
              <p className="truncate text-[11px] font-medium text-[#64748b]">{app.shortName} · FAQ</p>
            </div>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={fromLogin ? "/portal/about?from=login" : "/portal/about"}
              className="inline-flex h-8 items-center rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-3 text-[12px] font-semibold text-[#0f172a] hover:bg-[#f1f5f9]"
            >
              About us
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1160px] flex-1 px-3.5 py-5 sm:px-6 sm:py-7">
        <FaqPageView
          firm={{ name: firm.name, phone: firm.phone }}
          faqs={faqs}
          backHref={fromLogin ? "/portal/login" : "/portal"}
          backLabel={fromLogin ? "Back to Login" : "Back"}
        />
      </main>
      <footer className="pb-5 text-center text-[12px] font-medium text-[#94a3b8]">© 2026 D2W</footer>
    </div>
  );
}
