"use client";

import { ArrowLeft, ExternalLink } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

type Side = "staff" | "customer";
const KEY = "ska-app-window";
const sideOf = (path: string): Side => (path === "/portal" || path.startsWith("/portal/") ? "customer" : "staff");
const installed = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Which app this window is: the side of the first page it opened on (kept for this window only); "browser" in a tab. */
function windowSide(): Side | "browser" {
  if (!installed()) return "browser";
  try {
    const saved = sessionStorage.getItem(KEY);
    if (saved === "staff" || saved === "customer") return saved;
    const first = sideOf(window.location.pathname);
    sessionStorage.setItem(KEY, first);
    return first;
  } catch {
    return "browser";
  }
}
const neverChanges = () => () => {};

/**
 * The staff app and the customer app are installed from the same website, and the staff app's range (the whole site)
 * takes in the customer pages too. So each installed app window remembers which side it opened on (this window only),
 * and when it reaches a page of the other side it says so instead of showing it there: open it in the other app (or the
 * browser), or go back. In a browser tab nothing changes.
 */
export function AppWindowGuard() {
  const pathname = usePathname();
  const mine = useSyncExternalStore(neverChanges, windowSide, () => "browser" as const);
  const page = sideOf(pathname);
  if (mine === "browser" || mine === page) return null;
  const wrong = { window: mine, page };
  const toCustomer = wrong.page === "customer";
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="app-window-title" className="fixed inset-0 z-[100] grid place-items-center bg-[#fafafc] p-6">
      <div className="w-full max-w-[380px] text-center">
        <p id="app-window-title" className="text-[20px] font-semibold tracking-[-0.3px] text-ink">
          {toCustomer ? "This is the customer side" : "This is the staff side"}
        </p>
        <p className="mt-2 text-[14.5px] leading-[21px] text-ink-secondary">
          {toCustomer
            ? "You're in the staff app. Customer pages open in the SKA Customer app (or the browser), so the two never mix."
            : "You're in the customer app. Staff pages open in the SKA Staff app (or the browser)."}
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => window.open(window.location.href, "_blank", "noopener")}
            className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-medium text-white hover:bg-accent-hover"
          >
            <ExternalLink size={17} aria-hidden />
            {toCustomer ? "Open the customer app" : "Open the staff app"}
          </button>
          <button
            type="button"
            onClick={() => window.location.assign(wrong.window === "staff" ? "/" : "/portal")}
            className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-divider bg-card text-[15px] font-medium text-ink hover:bg-card-subtle"
          >
            <ArrowLeft size={17} aria-hidden />
            {wrong.window === "staff" ? "Back to the staff app" : "Back to the customer app"}
          </button>
        </div>
      </div>
    </div>
  );
}
