"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, Suspense, useContext, useState, type ReactNode } from "react";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { useDateFilterControl, type DateChoice } from "@/components/ui/date-filter";
import { cn } from "@/lib/cn";
import { presetLabels, type DatePreset } from "@/lib/date-filter";

/**
 * One "Filter & sort" button that opens every filter and sort order of a list in a single panel (a bottom sheet on
 * phones). The button counts how many are changed from the defaults; the panel ends with Clear all and Done.
 */
export function FilterSortButton({
  active,
  onClear,
  result = "Done",
  children,
}: {
  /** How many filters or sorts differ from the defaults. */
  active: number;
  onClear: () => void;
  /** What Done says, e.g. "Show 12 bills". */
  result?: string;
  children: ReactNode;
}) {
  const popover = usePopover({ width: 380, height: 560 });
  const { triggerRef, open, show, close } = popover;
  // One section open at a time; all start closed, each showing what is picked in it.
  const [openSection, setOpenSection] = useState<string | null>(null);
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (open) close();
          else {
            setOpenSection(null);
            show();
          }
        }}
        className={cn(
          "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[14px] font-medium transition-colors",
          active > 0 ? "border-accent/50 bg-accent-soft text-accent" : "border-divider bg-card text-ink hover:border-ink-tertiary",
        )}
      >
        <SlidersHorizontal size={16} strokeWidth={2} aria-hidden />
        Filter & sort
        {active > 0 && <span className="grid size-5 place-items-center rounded-full bg-accent text-[12px] font-semibold text-white">{active}</span>}
      </button>
      <PopoverPanel popover={popover} title="Filter & sort">
        <Accordion.Provider value={{ openSection, setOpenSection }}>
          <div className="min-h-0 flex-1 divide-y divide-hairline overflow-y-auto overscroll-contain px-4 py-1">{children}</div>
        </Accordion.Provider>
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-hairline px-5 py-3">
          <button type="button" onClick={onClear} disabled={active === 0} className="cursor-pointer text-[14px] font-medium text-link disabled:cursor-default disabled:text-ink-tertiary">
            Clear all
          </button>
          <button type="button" onClick={() => close()} className="h-10 cursor-pointer rounded-full bg-accent px-5 text-[14px] font-semibold text-white hover:bg-accent-hover">
            {result}
          </button>
        </div>
      </PopoverPanel>
    </>
  );
}

const Accordion = createContext<{ openSection: string | null; setOpenSection: (title: string | null) => void }>({ openSection: null, setOpenSection: () => {} });

/** A group of choices in the panel: a row with its title and what is picked; tapping it opens it and closes the others. */
export function FilterSection({ title, summary, changed, children }: { title: string; summary?: string; changed?: boolean; children: ReactNode }) {
  const { openSection, setOpenSection } = useContext(Accordion);
  const expanded = openSection === title;
  const bodyId = `filter-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section aria-label={title}>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={() => setOpenSection(expanded ? null : title)}
        className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-lg px-1 text-left"
      >
        <span className="shrink-0 text-[15px] font-semibold text-ink">{title}</span>
        <span className={cn("min-w-0 flex-1 truncate text-right text-[14px]", changed ? "font-medium text-accent" : "text-ink-secondary")}>{summary}</span>
        <ChevronDown size={18} strokeWidth={2} className={cn("shrink-0 text-ink-tertiary transition-transform", expanded && "rotate-180")} aria-hidden />
      </button>
      {expanded && (
        <div id={bodyId} className="animate-pop-in px-1 pb-4">
          {children}
        </div>
      )}
    </section>
  );
}

/** Pill choices that wrap onto more lines (no sideways scrolling inside the panel). */
export function Choices<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-9 cursor-pointer rounded-full px-3.5 py-1.5 text-left text-[14px] leading-[20px] transition-colors",
              selected ? "bg-accent-soft font-medium text-accent ring-1 ring-accent/30" : "border border-hairline bg-card text-ink-secondary hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const dateInput =
  "h-10 w-full rounded-xl border border-divider bg-card px-3 text-[15px] text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";

/**
 * The list's dates (kept in the address, like the date chips elsewhere). The day and range use the device's own
 * date input, so its calendar never closes the panel.
 */
export function DatesSection({ presets }: { presets: DatePreset[] }) {
  const { filter, go, pick } = useDateFilterControl(presets);
  return (
    <FilterSection title="Dates" summary={filter.kind === "all" || filter.kind === "today" ? presetLabels[filter.kind] : filter.label} changed={filter.kind !== presets[0]}>
      <Choices<DateChoice>
        label="Dates"
        value={filter.kind}
        onChange={pick}
        options={[...presets.map((p) => ({ value: p as DateChoice, label: presetLabels[p] })), { value: "day", label: "Pick a day" }, { value: "range", label: "From – to" }]}
      />
      {filter.kind === "day" && (
        <label className="mt-3 block text-[13px] text-ink-secondary">
          Day
          <input type="date" className={cn(dateInput, "mt-1")} value={filter.from} onChange={(e) => e.target.value && go({ on: e.target.value })} />
        </label>
      )}
      {filter.kind === "range" && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="block text-[13px] text-ink-secondary">
            From
            <input type="date" className={cn(dateInput, "mt-1")} value={filter.from} max={filter.to || undefined} onChange={(e) => go({ from: e.target.value, to: filter.to })} />
          </label>
          <label className="block text-[13px] text-ink-secondary">
            To
            <input type="date" className={cn(dateInput, "mt-1")} value={filter.to} min={filter.from || undefined} onChange={(e) => go({ from: filter.from, to: e.target.value })} />
          </label>
        </div>
      )}
    </FilterSection>
  );
}

/**
 * Filter & sort for a list whose other filters live in the page's own state: the dates come first (when `presets`
 * is given) and count towards the badge; Clear all also puts the dates back.
 */
export function ListFilterSort({
  presets,
  active = 0,
  onClear,
  result,
  children,
}: {
  presets?: DatePreset[];
  active?: number;
  onClear?: () => void;
  result?: string;
  children?: ReactNode;
}) {
  if (!presets) {
    return (
      <FilterSortButton active={active} onClear={() => onClear?.()} result={result}>
        {children}
      </FilterSortButton>
    );
  }
  return (
    <Suspense fallback={<FilterSortButton active={active} onClear={() => {}} result={result}>{children}</FilterSortButton>}>
      <DatedFilterSort presets={presets} active={active} onClear={onClear} result={result}>
        {children}
      </DatedFilterSort>
    </Suspense>
  );
}

function DatedFilterSort({ presets, active, onClear, result, children }: { presets: DatePreset[]; active: number; onClear?: () => void; result?: string; children?: ReactNode }) {
  const { filter, go } = useDateFilterControl(presets);
  const datesChanged = filter.kind !== presets[0];
  return (
    <FilterSortButton
      active={active + (datesChanged ? 1 : 0)}
      onClear={() => {
        onClear?.();
        if (datesChanged) go({ preset: presets[0] });
      }}
      result={result}
    >
      <DatesSection presets={presets} />
      {children}
    </FilterSortButton>
  );
}

/** A filter or sort kept in the address (for server-drawn lists). The first option is the default and is left out of the address. */
export type UrlFilter = { param: string; title: string; options: { value: string; label: string }[] };

/** Filter & sort for a server-drawn list: dates plus filters and sorts kept in the address. */
export function UrlFilterSort({ presets, filters = [], result }: { presets?: DatePreset[]; filters?: UrlFilter[]; result?: string }) {
  return (
    <Suspense fallback={<FilterSortButton active={0} onClear={() => {}} result={result}>{null}</FilterSortButton>}>
      <LiveUrlFilterSort presets={presets} filters={filters} result={result} />
    </Suspense>
  );
}

function LiveUrlFilterSort({ presets, filters, result }: { presets?: DatePreset[]; filters: UrlFilter[]; result?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const valueOf = (f: UrlFilter) => {
    const v = params.get(f.param);
    return f.options.some((o) => o.value === v) ? (v as string) : f.options[0].value;
  };
  const changed = filters.filter((f) => valueOf(f) !== f.options[0].value);
  const replace = (next: URLSearchParams) => {
    const q = next.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };
  const set = (f: UrlFilter, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value === f.options[0].value) next.delete(f.param);
    else next.set(f.param, value);
    replace(next);
  };
  const clearOwn = () => {
    if (changed.length === 0) return;
    const next = new URLSearchParams(params.toString());
    for (const f of filters) next.delete(f.param);
    replace(next);
  };
  const sections = filters.map((f) => {
    const value = valueOf(f);
    return (
      <FilterSection key={f.param} title={f.title} summary={f.options.find((o) => o.value === value)?.label} changed={value !== f.options[0].value}>
        <Choices label={f.title} value={value} onChange={(v) => set(f, v)} options={f.options} />
      </FilterSection>
    );
  });
  if (!presets) {
    return (
      <FilterSortButton active={changed.length} onClear={clearOwn} result={result}>
        {sections}
      </FilterSortButton>
    );
  }
  return <UrlDated presets={presets} changed={changed} filters={filters} params={params} replace={replace} result={result} sections={sections} />;
}

/** The dates and the address filters together; Clear all resets both in one step. */
function UrlDated({
  presets,
  changed,
  filters,
  params,
  replace,
  result,
  sections,
}: {
  presets: DatePreset[];
  changed: UrlFilter[];
  filters: UrlFilter[];
  params: URLSearchParams;
  replace: (next: URLSearchParams) => void;
  result?: string;
  sections: ReactNode;
}) {
  const { filter } = useDateFilterControl(presets);
  const datesChanged = filter.kind !== presets[0];
  return (
    <FilterSortButton
      active={changed.length + (datesChanged ? 1 : 0)}
      onClear={() => {
        const next = new URLSearchParams(params.toString());
        for (const f of filters) next.delete(f.param);
        for (const k of ["dates", "on", "from", "to"]) next.delete(k);
        replace(next);
      }}
      result={result}
    >
      <DatesSection presets={presets} />
      {sections}
    </FilterSortButton>
  );
}
