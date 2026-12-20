"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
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
import { offerKinds, offerText } from "@/lib/offers";
import { saveOfferAction } from "./actions";

export type OfferProduct = { id: string; name: string; group: string };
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

/**
 * Customer app › Offers › Add or Edit (owner). Everything about an offer is the owner's choice: what it gives (% or ₹
 * off, an item free, extra points, or anything in words), the days it runs, the products and how much in one order,
 * who can use it (everyone, some party types, or chosen customers), and how many times in all and per customer.
 */
export function OfferForm({
  products,
  partyTypes,
  parties,
  today,
  initial,
}: {
  products: OfferProduct[];
  partyTypes: { value: string; label: string }[];
  parties: OfferParty[];
  today: string;
  initial?: Offer;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [kind, setKind] = useState<OfferKind>(initial?.kind ?? "percent");
  const [value, setValue] = useState(numberOrEmpty(initial?.value));
  const [freeItem, setFreeItem] = useState(initial?.freeItem ?? "");
  const [details, setDetails] = useState(initial?.details ?? "");
  const [from, setFrom] = useState(initial?.from ?? today);
  const [to, setTo] = useState(initial?.to ?? addDays(today, 6));
  const [anyProduct, setAnyProduct] = useState(!initial?.productIds?.length);
  const [productIds, setProductIds] = useState<string[]>(initial?.productIds ?? []);
  const [minQty, setMinQty] = useState(numberOrEmpty(initial?.minQty));
  const [minValue, setMinValue] = useState(numberOrEmpty(initial?.minValue));
  const [who, setWho] = useState<Who>(initial?.partyIds?.length ? "parties" : initial?.kinds?.length ? "kinds" : "all");
  const [kinds, setKinds] = useState<string[]>(initial?.kinds ?? []);
  const [partyIds, setPartyIds] = useState<string[]>(initial?.partyIds ?? []);
  const [maxUses, setMaxUses] = useState(numberOrEmpty(initial?.maxUses));
  const [perCustomer, setPerCustomer] = useState(numberOrEmpty(initial?.perCustomer));
  const [shown, setShown] = useState(initial?.shown ?? true);
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => [...new Set(products.map((p) => p.group))], [products]);
  const toggle = (list: string[], item: string) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  const needsValue = kind === "percent" || kind === "amount" || kind === "points";
  const v = parse(value);
  const missing = !title.trim()
    ? "Give the offer a name."
    : needsValue && !v
      ? "Enter what the offer gives."
      : kind === "percent" && v !== undefined && v > 100
        ? "The percent can't be more than 100."
        : kind === "points" && v !== undefined && !Number.isInteger(v)
          ? "Enter the points as a whole number."
          : kind === "free_item" && !freeItem.trim()
            ? "Say what is given free."
            : kind === "custom" && !details.trim()
              ? "Write what the customer gets."
              : to < from
                ? "The last day is before the first day."
                : !anyProduct && productIds.length === 0
                  ? "Tick the products, or choose any product."
                  : who === "kinds" && kinds.length === 0
                    ? "Tick the party types."
                    : who === "parties" && partyIds.length === 0
                      ? "Add the customers."
                      : null;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const result = await saveOfferAction(
      {
        title,
        kind,
        value: needsValue ? v : undefined,
        freeItem,
        details,
        from,
        to,
        productIds: anyProduct ? [] : productIds,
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
    toast(initial ? `“${title.trim()}” saved` : `“${title.trim()}” added`);
    router.push("/customer-app/offers");
    router.refresh();
  }

  const preview = title.trim() ? offerText({ kind, value: v, freeItem: freeItem.trim(), title: title.trim() }) : "–";

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <section className="surface space-y-4 p-5">
        <h2 className="text-[16px] font-semibold text-ink">The offer</h2>
        <Field label="Offer name" htmlFor={`${id}-title`} hint="Customers see this as the heading">
          <input id={`${id}-title`} className={inputClass} maxLength={80} placeholder="e.g. Diwali cement offer" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What they get" htmlFor={`${id}-kind`}>
            <Select id={`${id}-kind`} label="What they get" value={kind} onChange={(k) => setKind(k as OfferKind)} options={offerKinds} />
          </Field>
          {kind === "percent" && (
            <Field label="Percent off" htmlFor={`${id}-value`}>
              <AffixInput id={`${id}-value`} suffix="%" inputMode="decimal" placeholder="5" value={value} onChange={(e) => setValue(e.target.value)} />
            </Field>
          )}
          {kind === "amount" && (
            <Field label="Rupees off" htmlFor={`${id}-value`}>
              <AffixInput id={`${id}-value`} prefix="₹" inputMode="decimal" placeholder="500" value={value} onChange={(e) => setValue(e.target.value)} />
            </Field>
          )}
          {kind === "points" && (
            <Field label="Extra loyalty points" htmlFor={`${id}-value`} hint="Added when the order is placed">
              <AffixInput id={`${id}-value`} suffix="pts" inputMode="numeric" placeholder="50" value={value} onChange={(e) => setValue(e.target.value)} />
            </Field>
          )}
          {kind === "free_item" && (
            <Field label="What is free" htmlFor={`${id}-free`}>
              <input id={`${id}-free`} className={inputClass} maxLength={80} placeholder="e.g. 1 bag of PPC cement" value={freeItem} onChange={(e) => setFreeItem(e.target.value)} />
            </Field>
          )}
        </div>
        <Field
          label={kind === "custom" ? "What the customer gets" : "Details (optional)"}
          htmlFor={`${id}-details`}
          hint={kind === "custom" ? "Shown to customers as written" : "Terms or how it is given, shown under the offer"}
        >
          <textarea
            id={`${id}-details`}
            rows={3}
            maxLength={500}
            className={cn(inputClass, "h-auto py-3 text-[16px]")}
            placeholder={kind === "custom" ? "e.g. Free unloading on orders above 200 bags" : "e.g. Taken off on your bill"}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </Field>
      </section>

      <section className="surface space-y-4 p-5">
        <h2 className="text-[16px] font-semibold text-ink">When it runs</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First day" htmlFor={`${id}-from`}>
            <DatePicker id={`${id}-from`} label="First day" value={from} onChange={setFrom} />
          </Field>
          <Field label="Last day" htmlFor={`${id}-to`} hint="Customers see it till the end of this day">
            <DatePicker id={`${id}-to`} label="Last day" value={to} min={from} onChange={setTo} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "One day", to: from },
            { label: "7 days", to: addDays(from, 6) },
            { label: "15 days", to: addDays(from, 14) },
            { label: "30 days", to: addDays(from, 29) },
            { label: "Till month end", to: monthEnd(from) },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => setTo(q.to)}
              className={cn(
                "h-9 rounded-full border px-3.5 text-[13.5px] transition-colors",
                to === q.to ? "border-accent bg-accent-soft font-medium text-accent" : "border-hairline bg-card text-ink-secondary hover:text-ink",
              )}
            >
              {q.label}
            </button>
          ))}
        </div>
      </section>

      <section className="surface space-y-4 p-5">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Conditions in one order</h2>
          <p className="text-[13px] text-ink-secondary">Leave a box empty for no condition.</p>
        </div>
        <Switch label="Any product" hint={anyProduct ? "Every product counts" : "Only the ticked products count"} checked={anyProduct} onChange={setAnyProduct} />
        {!anyProduct && (
          <div className="max-h-[320px] space-y-3 overflow-y-auto rounded-xl border border-hairline p-3">
            {groups.map((g) => (
              <fieldset key={g}>
                <legend className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.4px] text-ink-secondary">{g}</legend>
                <div className="grid gap-1 sm:grid-cols-2">
                  {products
                    .filter((p) => p.group === g)
                    .map((p) => (
                      <label key={p.id} className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[14.5px] text-ink hover:bg-card-subtle">
                        <Checkbox checked={productIds.includes(p.id)} onChange={() => setProductIds((l) => toggle(l, p.id))} />
                        <span className="min-w-0 truncate">{p.name}</span>
                      </label>
                    ))}
                </div>
              </fieldset>
            ))}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="At least this many" htmlFor={`${id}-minqty`} hint={anyProduct ? "Units in the order (bags, tonnes…)" : "Units of the ticked products"}>
            <AffixInput id={`${id}-minqty`} suffix="units" inputMode="decimal" placeholder="No minimum" value={minQty} onChange={(e) => setMinQty(e.target.value)} />
          </Field>
          <Field label="Order value at least" htmlFor={`${id}-minvalue`}>
            <AffixInput id={`${id}-minvalue`} prefix="₹" inputMode="decimal" placeholder="No minimum" value={minValue} onChange={(e) => setMinValue(e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="surface space-y-4 p-5">
        <h2 className="text-[16px] font-semibold text-ink">Who can use it</h2>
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
      </section>

      <section className="surface space-y-4 p-5">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">How many times</h2>
          <p className="text-[13px] text-ink-secondary">Each order the offer is chosen on counts once (cancelled orders don&apos;t). Leave empty for no limit.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="In all" htmlFor={`${id}-max`} hint="The offer stops once this many orders use it">
            <AffixInput id={`${id}-max`} suffix="orders" inputMode="numeric" placeholder="No limit" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
          </Field>
          <Field label="Per customer" htmlFor={`${id}-per`}>
            <AffixInput id={`${id}-per`} suffix="orders" inputMode="numeric" placeholder="No limit" value={perCustomer} onChange={(e) => setPerCustomer(e.target.value)} />
          </Field>
        </div>
        <Switch label="Show on the customer app" hint={shown ? "Customers see it while it runs" : "Hidden: nobody sees or uses it"} checked={shown} onChange={setShown} />
      </section>

      <SubmitBar label={initial ? "Save changes" : "Add offer"} disabled={Boolean(missing) || saving} hint={missing} summary={{ label: "Customers get", value: preview }} onSubmit={save} />
    </form>
  );
}
