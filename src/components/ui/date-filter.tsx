"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import { defaultPresets, resolveDateFilter, withDateFilter, type DateFilter, type DatePreset } from "@/lib/date-filter";
import { addDaysISO, todayISO } from "@/lib/format";

const URL_EVENT = "ska:url-change";

function subscribeUrl(onChange: () => void) {
  window.addEventListener(URL_EVENT, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(URL_EVENT, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function useLiveSearchParams() {
  const routerParams = useSearchParams();
  const fallback = routerParams.toString();
  const search = useSyncExternalStore(
    subscribeUrl,
    () => (typeof window === "undefined" ? fallback : window.location.search.replace(/^\?/, "")),
    () => fallback,
  );
  return useMemo(() => new URLSearchParams(search), [search]);
}

/** The date filter in the address, for lists that filter in the browser. */
export function useDateFilter(presets: DatePreset[] = defaultPresets): DateFilter {
  return resolveDateFilter(useLiveSearchParams(), todayISO(), presets);
}

export type DateChoice = DatePreset | "day" | "range";

/**
 * The date filter in the address and how to change it, for a page that draws its own controls (e.g. inside a
 * Filter & sort panel): pick a preset, "day" or "range", or go to an exact day or range.
 */
export function useDateFilterControl(presets: DatePreset[] = defaultPresets, shallow = false) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLiveSearchParams();
  const today = todayISO();
  const filter = resolveDateFilter(params, today, presets);

  const go = (choice: Parameters<typeof withDateFilter>[1]) => {
    const query = withDateFilter(new URLSearchParams(params.toString()), choice, presets[0]).toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;
    if (shallow && typeof window !== "undefined") {
      // Browser-filtered screens update the address directly so changing dates does not re-fetch the server page.
      window.history.replaceState(window.history.state, "", nextUrl);
      window.dispatchEvent(new Event(URL_EVENT));
    } else {
      router.replace(nextUrl, { scroll: false });
    }
  };

  const pick = (choice: DateChoice) => {
    if (choice === "day") go({ on: filter.kind === "day" ? filter.from : today });
    else if (choice === "range") go({ from: filter.from || addDaysISO(today, -6), to: filter.to || today });
    else go({ preset: choice });
  };

  return { filter, today, go, pick };
}
