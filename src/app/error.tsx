"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

/** Shown when a page fails to render. Logs the error for support, and lets the person try again or go home. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10 text-center">
      <div className="max-w-sm">
        <span className="mx-auto mb-5 grid size-16 place-items-center rounded-full bg-danger-soft text-danger">
          <AlertTriangle size={28} strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="text-[28px] font-semibold tracking-[-0.4px] text-ink">Something went wrong</h1>
        <p className="mt-2 text-[15px] leading-[22px] text-ink-secondary">
          This page ran into a problem. Nothing was saved beyond what you&apos;d already confirmed. Try again, or go back home.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" onClick={() => retry()}>
            Try again
          </Button>
          <ButtonLink href="/" variant="secondary" size="lg">
            Go to home
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
