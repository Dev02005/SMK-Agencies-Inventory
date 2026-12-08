"use client";

import { SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, Suspense, useContext, useState, type ReactNode } from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { useDateFilterControl, type DateChoice } from "@/components/ui/date-filter";
import { cn } from "@/lib/cn";
import { presetLabels, withDateFilter, type DatePreset } from "@/lib/date-filter";
import { addDaysISO } from "@/lib/format";

/**
 * A choice picked in the panel but not applied yet. `apply` changes the page's own state; `url` changes the address
 * (all address changes are made in one step, so two of them never undo each other).
 */
type Staged = { value: unknown; apply?: () => void; url?: (params: URLSearchParams) => URLSearchParams };
const Staging = createContext<{ staged: Record<string, Staged>; stage: (key: string, s: Staged) => void } | null>(null);

/**
 * One "Filter & sort" button that opens every filter and sort order of a list in a single panel (a bottom sheet on
 * phones). Every choice is in view; tapping one only marks it, and Apply changes the list in one go. Closing the
 * panel without Apply leaves the list as it was. The button counts how many differ from the defaults.
 */
export function FilterSortButton({
  active,
  onClear,
  children,
}: {
  /** How many filters or sorts differ from the defaults. */
  active: number;
  onClear: () => void;
  /** Kept for callers; the panel's button always says Apply now. */
  result?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const popover = usePopover({ width: 400, height: 600 });
  const { triggerRef, open, show, close } = popover;
  const [staged, setStaged] = useState<Record<string, Staged>>({});
  const pending = Object.keys(staged).length;

  function apply() {
    const entries = Object.values(staged);
    const before = window.location.search.replace(/^\?/, "");
    let next = new URLSearchParams(before);
    for (const e of entries) if (e.url) next = e.url(next);
    for (const e of entries) e.apply?.();
    const q = next.toString();
    if (q !== before) router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    setStaged({});
    close();
  }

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
            setStaged({});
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
        <Staging.Provider value={{ staged, stage: (key, s) => setStaged((all) => ({ ...all, [key]: s })) }}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pt-1 pb-5">{children}</div>
        </Staging.Provider>
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-hairline px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setStaged({});
              onClear();
            }}
            disabled={active === 0 && pending === 0}
            className="cursor-pointer text-[14px] font-medium text-link disabled:cursor-default disabled:text-ink-tertiary"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={pending === 0}
            className="h-10 cursor-pointer rounded-full bg-accent px-6 text-[14px] font-semibold text-white transition-opacity hover:bg-accent-hover disabled:cursor-default disabled:opacity-45"
          >
            Apply
          </button>
        </div>
      </PopoverPanel>
    </>
  );
}

/** A group of choices in the panel: its title, then the choices, always in view. `changed` marks it as not the default. */
export function FilterSection({ title, changed, children }: { title: string; summary?: string; changed?: boolean; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2.5 flex items-center gap-2 text-[14px] font-semibold text-ink">
        {title}
        {changed && <span className="size-1.5 rounded-full bg-accent" aria-label="changed" />}
      </h3>
      {children}
    </section>
  );
}

/**
 * Pill choices that wrap onto more lines. Inside the panel a tap only marks the choice (Apply makes it count);
 * elsewhere it changes at once.
 */
export function Choices<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[] }) {
  const staging = useContext(Staging);
  const shown = (staging?.staged[label]?.value as T | undefined) ?? value;
  const choose = (v: T) => {
    if (!staging) return onChange(v);
    staging.stage(label, { value: v, apply: () => onChange(v) });
  };
  return <Pills label={label} value={shown} onPick={choose} options={options} />;
}

function Pills<T extends string>({ label, value, onPick, options }: { label: string; value: T; onPick: (value: T) => void; options: { value: T; label: string }[] }) {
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
            onClick={() => onPick(o.value)}
            className={cn(
              "min-h-9 cursor-pointer rounded-full px-3.5 py-1.5 text-left text-[14px] leading-[20px] transition-colors",
              selected ? "bg-accent font-medium text-white" : "border border-hairline bg-card text-ink-secondary hover:border-ink-tertiary hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

type DatesStage = { kind: DateChoice; from: string; to: string };

/** The list's dates (kept in the address). A picked day or range shows its calendars right under the choices. */
export function DatesSection({ presets }: { presets: DatePreset[] }) {
  const { filter, today, go, pick } = useDateFilterControl(presets);
  const staging = useContext(Staging);
  const current: DatesStage = (staging?.staged.dates?.value as DatesStage | undefined) ?? { kind: filter.kind, from: filter.from, to: filter.to };

  const stage = (next: DatesStage) => {
    if (!staging) {
      if (next.kind === "day") go({ on: next.from });
      else if (next.kind === "range") go({ from: next.from, to: next.to });
      else pick(next.kind);
      return;
    }
    const choice = next.kind === "day" ? { on: next.from } : next.kind === "range" ? { from: next.from, to: next.to } : { preset: next.kind as DatePreset };
    staging.stage("dates", { value: next, url: (params) => withDateFilter(params, choice, presets[0]) });
  };
  const choose = (kind: DateChoice) => {
    if (kind === "day") stage({ kind, from: current.kind === "day" && current.from ? current.from : today, to: "" });
    else if (kind === "range") stage({ kind, from: current.from || addDaysISO(today, -6), to: current.to || today });
    else stage({ kind, from: "", to: "" });
  };

  return (
    <FilterSection title="Dates" changed={filter.kind !== presets[0]}>
      <Pills<DateChoice>
        label="Dates"
        value={current.kind}
        onPick={choose}
        options={[...presets.map((p) => ({ value: p as DateChoice, label: presetLabels[p] })), { value: "day", label: "Pick a day" }, { value: "range", label: "From – to" }]}
      />
      {current.kind === "day" && (
        <div className="mt-3 text-[13px] text-ink-secondary">
          Day
          <DatePicker label="Day" className="mt-1" value={current.from} onChange={(v) => v && stage({ ...current, from: v })} />
        </div>
      )}
      {current.kind === "range" && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="text-[13px] text-ink-secondary">
            From
            <DatePicker label="From" className="mt-1" value={current.from} max={current.to || undefined} onChange={(v) => stage({ ...current, from: v })} />
          </div>
          <div className="text-[13px] text-ink-secondary">
            To
            <DatePicker label="To" className="mt-1" value={current.to} min={current.from || undefined} onChange={(v) => stage({ ...current, to: v })} />
          </div>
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
  const clearOwn = () => {
    if (changed.length === 0) return;
    const next = new URLSearchParams(params.toString());
    for (const f of filters) next.delete(f.param);
    replace(next);
  };
  const sections = filters.map((f) => {
    const value = valueOf(f);
    return (
      <FilterSection key={f.param} title={f.title} changed={value !== f.options[0].value}>
        <UrlChoices filter={f} value={value} />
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

/** An address filter's choices: in the panel a tap marks it, and Apply writes it to the address with the others. */
function UrlChoices({ filter: f, value }: { filter: UrlFilter; value: string }) {
  const staging = useContext(Staging);
  const shown = (staging?.staged[`url:${f.param}`]?.value as string | undefined) ?? value;
  return (
    <Pills
      label={f.title}
      value={shown}
      onPick={(v) =>
        staging?.stage(`url:${f.param}`, {
          value: v,
          url: (params) => {
            const next = new URLSearchParams(params);
            if (v === f.options[0].value) next.delete(f.param);
            else next.set(f.param, v);
            return next;
          },
        })
      }
      options={f.options}
    />
  );
}
