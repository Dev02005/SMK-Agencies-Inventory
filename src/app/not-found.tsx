import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

/** Shown for any address that doesn't match a page, and wherever a record's own page calls notFound(). */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10 text-center">
      <div className="max-w-sm">
        <span className="mx-auto mb-5 grid size-16 place-items-center rounded-full bg-hairline text-ink-secondary">
          <SearchX size={28} strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="text-[28px] font-semibold tracking-[-0.4px] text-ink">Page not found</h1>
        <p className="mt-2 text-[15px] leading-[22px] text-ink-secondary">This page doesn&apos;t exist, or isn&apos;t there anymore. Check the address, or go back home.</p>
        <ButtonLink href="/" size="lg" className="mt-6">
          Go to home
        </ButtonLink>
      </div>
    </main>
  );
}
