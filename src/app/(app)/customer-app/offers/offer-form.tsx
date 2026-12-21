"use client";

import { CalendarDays, ChevronDown, Gift, IndianRupee, PenLine, Percent, Star, X, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Offer, OfferKind } from "@/lib/data/types";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { offerConditions, offerText, productsSummary, type OfferCatalogueItem } from "@/lib/offers";
import { saveOfferAction } from "./actions";
import { ProductsPicker } from "./products-picker";

export type OfferParty = { id: string; name: string; place?: string };

type Who = "all" | "kinds" | "parties";

const numberOrEmpty = (n?: number) => (n === undefined ? "" : String(n));
const parse = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** Adds days to a YYYY-MM-DD date. */
function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function monthEnd(date: string) {
  const d = new Date(`${date}T00:00:00`);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, "0")}-${String(last.getDate()).padStart(2, "0")}`;
}
const daysBetween = (from: string, to: string) => Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000) + 1;
const weekday = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short" });

/** The five kinds of offer, as big tiles: what each gives and a quick choice of values. */
const kindTiles: { kind: OfferKind; label: string; hint: string; icon: LucideIcon; quick?: number[] }[] = [
  { kind: "percent", label: "% off", hint: "e.g. 5% off the bill", icon: Percent, quick: [2, 3, 5, 10] },
  { kind: "amount", label: "₹ off", hint: "e.g. ₹500 off", icon: IndianRupee, quick: [100, 250, 500, 1000] },
  { kind: "free_item", label: "Item free", hint: "e.g. 1 bag free", icon: Gift },
  { kind: "points", label: "Extra points", hint: "Loyalty points", icon: Star, quick: [10, 25, 50, 100] },
  { kind: "custom", label: "Something else", hint: "Write it in words", icon: PenLine },
];

/** One numbered step of the form. */
function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="surface space-y-4 p-5">
      <header className="flex items-start gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-bold text-white">{n}</span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold leading-7 text-ink">{title}</h2>
          {hint && <p className="text-[13px] text-ink-secondary">{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

/** A round choice button (quick values, start day, how long). */
function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full border px-3.5 text-[13.5px] transition-colors",
        on ? "border-accent bg-accent-soft font-semibold text-accent" : "border-hairline bg-card text-ink-secondary hover:border-accent/50 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Customer app › Offers & points › Add or Edit an offer (owner), in plain steps: what customers get, on which products
 * (category, brand, type), how long it runs, who can use it, any limits, then its name (filled in for you). A preview
 * beside it shows the offer as customers will see it.
 */
export function OfferForm({
  products,
  partyTypes,
  parties,
  today,
  initial,
  startKind,
}: {
  products: OfferCatalogueItem[];
  partyTypes: { value: string; label: string }[];
  parties: OfferParty[];
  today: string;
  initial?: Offer;
  startKind?: OfferKind;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [kind, setKind] = useState<OfferKind>(initial?.kind ?? startKind ?? "percent");
  const [value, setValue] = useState(numberOrEmpty(initial?.value));
  const [freeItem, setFreeItem] = useState(initial?.freeItem ?? "");
  const [details, setDetails] = useState(initial?.details ?? "");
  const [allProducts, setAllProducts] = useState(!initial?.productIds?.length);
  const [productIds, setProductIds] = useState<string[]>(initial?.productIds ?? []);
  const [from, setFrom] = useState(initial?.from ?? today);
  const [to, setTo] = useState(initial?.to ?? addDays(today, 6));
  const [who, setWho] = useState<Who>(initial?.partyIds?.length ? "parties" : initial?.kinds?.length ? "kinds" : "all");
  const [kinds, setKinds] = useState<string[]>(initial?.kinds ?? []);
  const [partyIds, setPartyIds] = useState<string[]>(initial?.partyIds ?? []);
  const [minQty, setMinQty] = useState(numberOrEmpty(initial?.minQty));
  const [minValue, setMinValue] = useState(numberOrEmpty(initial?.minValue));
  const [maxUses, setMaxUses] = useState(numberOrEmpty(initial?.maxUses));
  const [perCustomer, setPerCustomer] = useState(numberOrEmpty(initial?.perCustomer));
  const [rulesOpen, setRulesOpen] = useState(Boolean(initial?.minQty || initial?.minValue || initial?.maxUses || initial?.perCustomer));
  const [shown, setShown] = useState(initial?.shown ?? true);
  // The name fills itself in from the choices until the owner types their own.
  const [title, setTitle] = useState(initial?.title ?? "");
  const [ownTitle, setOwnTitle] = useState(Boolean(initial));
  const [saving, setSaving] = useState(false);

  const toggle = (list: string[], item: string) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const tile = kindTiles.find((t) => t.kind === kind) ?? kindTiles[0];
  const needsValue = kind === "percent" || kind === "amount" || kind === "points";
  const v = parse(value);
  const chosenIds = allProducts ? [] : productIds;
  const productsLine = chosenIds.length ? productsSummary(chosenIds, products) : "";
  const gives = offerText({ kind, value: v, freeItem: freeItem.trim(), title: "" });
  const missingValue = (needsValue && !v) || (kind === "free_item" && !freeItem.trim());
  const suggested =
    kind === "custom" || (needsValue && !v) || (kind === "free_item" && !freeItem.trim()) ? "" : `${gives} ${productsLine ? `on ${productsLine}` : "on every order"}`.slice(0, 80);
  const name = ownTitle ? title : suggested;
  const days = to >= from ? daysBetween(from, to) : 0;

  const missing =
    needsValue && !v
      ? kind === "percent"
        ? "Enter the percent off."
        : kind === "amount"
          ? "Enter the rupees off."
          : "Enter the extra points."
      : kind === "percent" && v !== undefined && v > 100
        ? "The percent can't be more than 100."
        : kind === "points" && v !== undefined && !Number.isInteger(v)
          ? "Enter the points as a whole number."
          : kind === "free_item" && !freeItem.trim()
            ? "Say what is given free."
            : kind === "custom" && !details.trim()
              ? "Write what the customer gets."
              : !allProducts && productIds.length === 0
                ? "Pick the products, or choose all products."
                : to < from
                  ? "The last day is before the first day."
                  : who === "kinds" && kinds.length === 0
                    ? "Tick the party types."
                    : who === "parties" && partyIds.length === 0
                      ? "Add the customers."
                      : !name.trim()
                        ? "Give the offer a name."
                        : null;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const result = await saveOfferAction(
      {
        title: name,
        kind,
        value: needsValue ? v : undefined,
        freeItem,
        details,
        from,
        to,
        productIds: chosenIds,
        minQty: parse(minQty),
        minValue: parse(minValue),
        kinds: who === "kinds" ? kinds : [],
        partyIds: who === "parties" ? partyIds : [],
        maxUses: parse(maxUses),
        perCustomer: parse(perCustomer),
        shown,
      },
      initial?.id,
    );
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast(initial ? `“${name.trim()}” saved` : `“${name.trim()}” added`);
    router.push("/customer-app/offers");
    router.refresh();
  }

  const whoLine =
    who === "parties"
      ? partyIds.length === 0
        ? "No customer added yet"
        : partyIds.length === 1
        ? `Only ${parties.find((p) => p.id === partyIds[0])?.name ?? "1 customer"}`
        : `Only ${partyIds.length} chosen customers`
      : who === "kinds"
        ? kinds.length
          ? `Only ${kinds.map((k) => partyTypes.find((t) => t.value === k)?.label ?? k).join(", ")}`
          : "No party type ticked yet"
        : "Every customer";
  const conditions = offerConditions({ productIds: chosenIds, minQty: parse(minQty), minValue: parse(minValue), to: to >= from ? to : from }, () => productsLine);
  const lengths = [
    { label: "1 day", to: from },
    { label: "3 days", to: addDays(from, 2) },
    { label: "7 days", to: addDays(from, 6) },
    { label: "15 days", to: addDays(from, 14) },
    { label: "30 days", to: addDays(from, 29) },
    { label: "Till month end", to: monthEnd(from) },
  ];

  return (
    <form
      className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <Step n={1} title="What do customers get?">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="What customers get">
            {kindTiles.map((t) => {
              const on = t.kind === kind;
              return (
                <button
                  key={t.kind}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    if (t.kind !== kind) setValue("");
                    setKind(t.kind);
                  }}
                  className={cn(
                    "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-colors",
                    on ? "border-accent bg-accent-soft ring-1 ring-accent" : "border-hairline bg-card hover:border-accent/50",
                  )}
                >
                  <span className={cn("grid size-8 place-items-center rounded-full", on ? "bg-accent text-white" : "bg-card-subtle text-ink-secondary")}>
                    <t.icon size={16} strokeWidth={2} aria-hidden />
                  </span>
                  <span className="text-[14.5px] font-semibold text-ink">{t.label}</span>
                  <span className="text-[12px] leading-tight text-ink-secondary">{t.hint}</span>
                </button>
              );
            })}
          </div>

          {needsValue && (
            <div className="flex flex-wrap items-end gap-3">
              <Field label={kind === "percent" ? "Percent off" : kind === "amount" ? "Rupees off" : "Extra points"} htmlFor={`${id}-value`} className="w-[180px]">
                <AffixInput
                  id={`${id}-value`}
                  prefix={kind === "amount" ? "₹" : undefined}
                  suffix={kind === "percent" ? "%" : kind === "points" ? "pts" : undefined}
                  inputMode={kind === "points" ? "numeric" : "decimal"}
                  placeholder={kind === "percent" ? "5" : kind === "amount" ? "500" : "50"}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </Field>
              <div className="flex flex-wrap gap-2 pb-0.5">
                {tile.quick?.map((q) => (
                  <Pill key={q} on={v === q} onClick={() => setValue(String(q))}>
                    {kind === "percent" ? `${q}%` : kind === "amount" ? formatINR(q) : `${q} pts`}
                  </Pill>
                ))}
              </div>
            </div>
          )}
          {kind === "points" && <p className="-mt-2 text-[13px] text-ink-secondary">Added to the customer&apos;s points when they place the order (taken back if it is cancelled).</p>}
          {kind === "free_item" && (
            <Field label="What is free" htmlFor={`${id}-free`}>
              <input id={`${id}-free`} className={inputClass} maxLength={80} placeholder="e.g. 1 bag of PPC cement for every 50 bags" value={freeItem} onChange={(e) => setFreeItem(e.target.value)} />
            </Field>
          )}
          <Field
            label={kind === "custom" ? "What the customer gets" : "Details (optional)"}
            htmlFor={`${id}-details`}
            hint={kind === "custom" ? "Shown to customers as written" : "Terms or how it is given, shown under the offer"}
          >
            <textarea
              id={`${id}-details`}
              rows={2}
              maxLength={500}
              className={cn(inputClass, "h-auto py-3 text-[16px]")}
              placeholder={kind === "custom" ? "e.g. Free unloading on orders above 200 bags" : "e.g. Taken off on your bill"}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </Field>
        </Step>

        <Step n={2} title="On which products?" hint="Pick a category, then the brands, then the types.">
          <Segmented
            label="Which products"
            className="w-full max-w-[380px]"
            value={allProducts ? "all" : "some"}
            onChange={(x) => setAllProducts(x === "all")}
            options={[
              { value: "all", label: "All products" },
              { value: "some", label: "Choose products" },
            ]}
          />
          {allProducts ? (
            <p className="text-[13.5px] text-ink-secondary">The offer counts on everything in the order.</p>
          ) : (
            <>
              <ProductsPicker products={products} value={productIds} onChange={setProductIds} />
              <p className="rounded-xl border border-hairline px-3 py-2.5 text-[13.5px] text-ink">
                {productIds.length === 0 ? (
                  <span className="text-ink-secondary">Nothing picked yet.</span>
                ) : (
                  <>
                    <span className="font-semibold">{productIds.length} picked:</span> {productsLine}{" "}
                    <button type="button" onClick={() => setProductIds([])} className="ml-1 text-accent hover:underline">
                      Clear
                    </button>
                  </>
                )}
              </p>
            </>
          )}
        </Step>

        <Step n={3} title="How long does it run?">
          <div className="space-y-2">
            <p className="text-[13px] font-medium text-ink-secondary">Starts</p>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "Today", day: today },
                { label: "Tomorrow", day: addDays(today, 1) },
              ].map((s) => (
                <Pill
                  key={s.label}
                  on={from === s.day}
                  onClick={() => {
                    setTo(addDays(s.day, Math.max(1, days) - 1));
                    setFrom(s.day);
                  }}
                >
                  {s.label}
                </Pill>
              ))}
              <div className="w-[190px]">
                <DatePicker
                  id={`${id}-from`}
                  label="First day"
                  size="sm"
                  value={from}
                  onChange={(d) => {
                    setTo(addDays(d, Math.max(1, days) - 1));
                    setFrom(d);
                  }}
                />
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-[13px] font-medium text-ink-secondary">Runs for</p>
            <div className="flex flex-wrap items-center gap-2">
              {lengths.map((q) => (
                <Pill key={q.label} on={to === q.to} onClick={() => setTo(q.to)}>
                  {q.label}
                </Pill>
              ))}
              <span className="text-[13px] text-ink-secondary">or last day</span>
              <div className="w-[190px]">
                <DatePicker id={`${id}-to`} label="Last day" size="sm" value={to} min={from} onChange={setTo} />
              </div>
            </div>
          </div>
          <p className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2.5 text-[14px] text-ink">
            <CalendarDays size={16} className="shrink-0 text-accent" aria-hidden />
            {days > 0 ? (
              <span>
                <span className="font-semibold">
                  {days} {days === 1 ? "day" : "days"}
                </span>
                : {weekday(from)} {formatDate(from)}
                {days > 1 && ` to ${weekday(to)} ${formatDate(to)}`}. Customers see it till the end of the last day.
              </span>
            ) : (
              <span className="text-danger">The last day is before the first day.</span>
            )}
          </p>
        </Step>

        <Step n={4} title="Who can use it?">
          <Segmented
            label="Who can use it"
            className="w-full max-w-[460px]"
            value={who}
            onChange={setWho}
            options={[
              { value: "all", label: "Everyone" },
              { value: "kinds", label: "Party types" },
              { value: "parties", label: "Chosen customers" },
            ]}
          />
          {who === "all" && <p className="text-[13.5px] text-ink-secondary">Every customer, dealer and sub-dealer sees it, and visitors who aren&apos;t signed in.</p>}
          {who === "kinds" && (
            <div className="flex flex-wrap gap-2">
              {partyTypes.map((t) => (
                <label
                  key={t.value}
                  className={cn(
                    "flex h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[14px]",
                    kinds.includes(t.value) ? "border-accent bg-accent-soft text-accent" : "border-hairline bg-card text-ink",
                  )}
                >
                  <Checkbox size="sm" checked={kinds.includes(t.value)} onChange={() => setKinds((l) => toggle(l, t.value))} />
                  {t.label}
                </label>
              ))}
            </div>
          )}
          {who === "parties" && (
            <div className="space-y-3">
              <Select
                label="Add a customer"
                placeholder="Add a customer"
                value=""
                onChange={(pid) => pid && setPartyIds((l) => (l.includes(pid) ? l : [...l, pid]))}
                options={parties.filter((p) => !partyIds.includes(p.id)).map((p) => ({ value: p.id, label: p.name, hint: p.place }))}
                searchable
              />
              {partyIds.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {partyIds.map((pid) => {
                    const p = parties.find((x) => x.id === pid);
                    return (
                      <li key={pid} className="flex h-9 items-center gap-1 rounded-full border border-hairline bg-card-subtle pl-3.5 pr-1 text-[14px] text-ink">
                        {p?.name ?? "Customer no longer listed"}
                        <button
                          type="button"
                          aria-label={`Take ${p?.name ?? "this customer"} off the offer`}
                          onClick={() => setPartyIds((l) => l.filter((x) => x !== pid))}
                          className="grid size-7 place-items-center rounded-full text-ink-secondary hover:bg-hairline hover:text-ink"
                        >
                          <X size={14} aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </Step>

        <section className="surface overflow-hidden">
          <button type="button" onClick={() => setRulesOpen((o) => !o)} aria-expanded={rulesOpen} className="flex w-full items-center gap-3 p-5 text-left">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-bold text-white">5</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold text-ink">Limits (optional)</span>
              <span className="block text-[13px] text-ink-secondary">
                {[
                  parse(minQty) ? `at least ${formatNumber(parse(minQty) ?? 0)} units` : "",
                  parse(minValue) ? `order of ${formatINR(parse(minValue) ?? 0)}+` : "",
                  parse(maxUses) ? `${formatNumber(parse(maxUses) ?? 0)} orders in all` : "",
                  parse(perCustomer) ? `${formatNumber(parse(perCustomer) ?? 0)} per customer` : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || "Least order, and how many times it can be used. None set."}
              </span>
            </span>
            <ChevronDown size={18} className={cn("shrink-0 text-ink-secondary transition-transform", rulesOpen && "rotate-180")} aria-hidden />
          </button>
          {rulesOpen && (
            <div className="space-y-4 border-t border-hairline p-5">
              <p className="text-[13px] text-ink-secondary">Leave a box empty for no limit. Each order the offer is chosen on counts once; cancelled orders don&apos;t.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Order at least" htmlFor={`${id}-minqty`} hint={allProducts ? "Units in the order (bags, tonnes…)" : "Units of the chosen products"}>
                  <AffixInput id={`${id}-minqty`} suffix="units" inputMode="decimal" placeholder="No minimum" value={minQty} onChange={(e) => setMinQty(e.target.value)} />
                </Field>
                <Field label="Order value at least" htmlFor={`${id}-minvalue`}>
                  <AffixInput id={`${id}-minvalue`} prefix="₹" inputMode="decimal" placeholder="No minimum" value={minValue} onChange={(e) => setMinValue(e.target.value)} />
                </Field>
                <Field label="Used on this many orders in all" htmlFor={`${id}-max`} hint="It stops after that">
                  <AffixInput id={`${id}-max`} suffix="orders" inputMode="numeric" placeholder="No limit" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
                </Field>
                <Field label="Times each customer can use it" htmlFor={`${id}-per`}>
                  <AffixInput id={`${id}-per`} suffix="orders" inputMode="numeric" placeholder="No limit" value={perCustomer} onChange={(e) => setPerCustomer(e.target.value)} />
                </Field>
              </div>
            </div>
          )}
        </section>

        <Step n={6} title="Name it" hint={ownTitle ? "Your own name." : "Filled in from your choices; change it if you like."}>
          <Field label="Offer name" htmlFor={`${id}-title`} hint="Customers see this as the heading">
            <input
              id={`${id}-title`}
              className={inputClass}
              maxLength={80}
              placeholder={kind === "custom" ? "e.g. Free unloading this week" : "e.g. Diwali cement offer"}
              value={name}
              onChange={(e) => {
                setOwnTitle(true);
                setTitle(e.target.value);
              }}
            />
          </Field>
          {ownTitle && suggested && name !== suggested && (
            <button type="button" onClick={() => setOwnTitle(false)} className="-mt-2 text-[13px] text-accent hover:underline">
              Use “{suggested}”
            </button>
          )}
          <Switch label="Show on the customer app" hint={shown ? "Customers see it while it runs" : "Hidden: nobody sees or uses it"} checked={shown} onChange={setShown} />
        </Step>
      </div>

      {/* How customers will see it, kept in view on a computer. */}
      <aside className="space-y-2 lg:sticky lg:top-4">
        <p className="text-[12.5px] font-semibold uppercase tracking-[0.4px] text-ink-secondary">How customers see it</p>
        <div className="rounded-2xl border border-[#fed7aa] bg-gradient-to-br from-[#fff7ed] to-white p-4">
          <p className="text-[15px] font-bold text-[#0f172a]">{name.trim() || "Offer name"}</p>
          {kind !== "custom" &&
            (missingValue ? (
              <p className="mt-0.5 text-[14px] text-[#94a3b8]">Enter what it gives in step 1</p>
            ) : (
              <p className="mt-0.5 text-[18px] font-extrabold text-[#ea580c]">{gives}</p>
            ))}
          {details.trim() && <p className="mt-1 text-[13px] text-[#334155]">{details.trim()}</p>}
          <p className="mt-1.5 text-[12.5px] text-[#64748b]">{conditions.join(" · ")}</p>
        </div>
        <ul className="space-y-1 rounded-xl border border-hairline bg-card p-3 text-[13px] text-ink-secondary">
          <li>
            <span className="font-medium text-ink">When:</span> {days > 0 ? `${days} ${days === 1 ? "day" : "days"}, from ${formatDate(from)}` : "–"}
          </li>
          <li>
            <span className="font-medium text-ink">For:</span> {whoLine}
          </li>
          <li>
            <span className="font-medium text-ink">Shown:</span> {shown ? "Yes" : "No, hidden"}
          </li>
        </ul>
        {/* The save button under the preview on a computer; fixed at the bottom on a phone. */}
        <div className="pt-1 [&>div:first-child]:flex-col-reverse [&>div:first-child]:items-stretch [&>div:first-child]:gap-2 [&>div:first-child_p]:text-center">
          <SubmitBar label={initial ? "Save changes" : "Add offer"} disabled={Boolean(missing) || saving} hint={missing} summary={{ label: "Customers get", value: kind === "custom" ? name || "–" : missingValue ? "–" : gives }} onSubmit={save} />
        </div>
      </aside>
    </form>
  );
}
