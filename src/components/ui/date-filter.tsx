"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useSyncExternalStore } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { FilterChips } from "@/components/ui/filters";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { defaultPresets, presetLabels, resolveDateFilter, withDateFilter, type DateFilter, type DatePreset } from "@/lib/date-filter";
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

type Choice = DatePreset | "day" | "range";

/**
 * All dates · Today · Last 7 days · This month · Pick a day · From – to. The choice goes into the address
 * (see lib/date-filter), so the page and its download both follow it.
 */
export function DateFilterBar({ presets = defaultPresets, compact = false, shallow = false }: { presets?: DatePreset[]; compact?: boolean; shallow?: boolean }) {
  return (
    <Suspense fallback={compact ? <DatesSelect presets={presets} value={presets[0]} onChange={() => {}} /> : <Chips presets={presets} value={presets[0]} onChange={() => {}} />}>
      <LiveDateFilter presets={presets} compact={compact} shallow={shallow} />
    </Suspense>
  );
}

/** The same choices as one dropdown button, for a toolbar with other filters beside it. */
function DatesSelect({ presets, value, onChange }: { presets: DatePreset[]; value: Choice; onChange: (choice: Choice) => void }) {
  return (
    <Select
      label="Dates"
      aria-label="Dates"
      size="pill"
      className={cn("sm:w-44", value !== presets[0] && "border-accent/50 bg-accent-soft text-accent")}
      value={value}
      onChange={(v) => onChange(v as Choice)}
      options={[
        ...presets.map((p) => ({ value: p, label: presetLabels[p] })),
        { value: "day", label: "Pick a day" },
        { value: "range", label: "From – to" },
      ]}
    />
  );
}

function Chips({ presets, value, onChange }: { presets: DatePreset[]; value: Choice; onChange: (choice: Choice) => void }) {
  return (
    <FilterChips<Choice>
      label="Dates"
      value={value}
      onChange={onChange}
      options={[...presets.map((p) => ({ value: p, label: presetLabels[p] })), { value: "day", label: "Pick a day" }, { value: "range", label: "From – to" }]}
    />
  );
}

export type DateChoice = Choice;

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

  const pick = (choice: Choice) => {
    if (choice === "day") go({ on: filter.kind === "day" ? filter.from : today });
    else if (choice === "range") go({ from: filter.from || addDaysISO(today, -6), to: filter.to || today });
    else go({ preset: choice });
  };

  return { filter, today, go, pick };
}

function LiveDateFilter({ presets, compact, shallow }: { presets: DatePreset[]; compact: boolean; shallow: boolean }) {
  const { filter, go, pick } = useDateFilterControl(presets, shallow);

  if (compact) {
    // One button; a picked day or range shows its dates in it, with the calendars right beside.
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <DatesSelect presets={presets} value={filter.kind} onChange={pick} />
        {filter.kind === "day" && (
          <div className="w-40">
            <DatePicker size="pill" label="Day" value={filter.from} onChange={(on) => on && go({ on })} />
          </div>
        )}
        {filter.kind === "range" && (
          <>
            <div className="w-40">
              <DatePicker size="pill" label="From" value={filter.from} max={filter.to || undefined} onChange={(from) => go({ from, to: filter.to })} />
            </div>
            <span className="text-[14px] text-ink-secondary">to</span>
            <div className="w-40">
              <DatePicker size="pill" label="To" value={filter.to} min={filter.from || undefined} onChange={(to) => go({ from: filter.from, to })} />
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-2">
      <Chips presets={presets} value={filter.kind} onChange={pick} />
      {filter.kind === "day" && (
        <div className="flex items-center gap-2 text-[14px] text-ink-secondary">
          Day
          <div className="w-44">
            <DatePicker size="pill" label="Day" value={filter.from} onChange={(on) => on && go({ on })} />
          </div>
        </div>
      )}
      {filter.kind === "range" && (
        <div className="flex flex-wrap items-center gap-2 text-[14px] text-ink-secondary">
          <div className="flex items-center gap-2">
            From
            <div className="w-44">
              <DatePicker size="pill" label="From" value={filter.from} max={filter.to || undefined} onChange={(from) => go({ from, to: filter.to })} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            to
            <div className="w-44">
              <DatePicker size="pill" label="To" value={filter.to} min={filter.from || undefined} onChange={(to) => go({ from: filter.from, to })} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
