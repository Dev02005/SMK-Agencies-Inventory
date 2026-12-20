"use client";

import { Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { chargesTotal, filledCharges, OtherCharges, toChargeRows, unnamedCharge, type OtherCharge } from "@/components/forms/other-charges";
import { ProductPicker } from "@/components/forms/product-picker";
import { Button } from "@/components/ui/button";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { cn } from "@/lib/cn";
import type { Product, Quotation } from "@/lib/data/types";
import { formatINR, formatNumber } from "@/lib/format";
import { toMT, unitLabel } from "@/lib/sales";
import { createQuotationAction, updateQuotationAction } from "../actions";
import { confirmRemove } from "@/lib/confirm";

type Client = { id: string; name: string; place?: string; gstin?: string; mobile?: string; email?: string };
type Line = { key: number; productId: string; qty: string; rate: string };

const num = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);

export function QuotationForm({
  clients,
  products,
  today,
  quoteNo,
  terms: defaultTerms,
  firms = [],
  initial,
}: {
  clients: Client[];
  products: Product[];
  today: string;
  quoteNo: string;
  terms: string[];
  /** The owner's firms: the quotation is from one of them (its letterhead and bank details). */
  firms?: { id: string; name: string; primary: boolean }[];
  /** Editing: the saved quotation, filled in. */
  initial?: Quotation;
}) {
  const id = useId();
  const toast = useToast();
  const [firmId, setFirmId] = useState(initial?.firmId ?? firms.find((f) => f.primary)?.id ?? firms[0]?.id ?? "");
  const [clientId, setClientId] = useState(initial?.partyId && clients.some((c) => c.id === initial.partyId) ? initial.partyId : "");
  const [clientName, setClientName] = useState(initial?.clientName ?? "");
  const [gstin, setGstin] = useState(initial?.clientGstin ?? "");
  const [site, setSite] = useState(initial?.site ?? "");
  const [contact, setContact] = useState(initial?.contact ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [date, setDate] = useState(initial?.date ?? today);
  // No item picked for you: "Add item" asks the category, brand and item.
  const [lines, setLines] = useState<Line[]>(
    () => initial?.lines.map((l, i) => ({ key: i + 1, productId: l.productId, qty: String(l.qty), rate: String(l.rate) })) ?? [],
  );
  const [nextKey, setNextKey] = useState((initial?.lines.length ?? 0) + 1);
  // Items added here, so they can be picked straight away.
  const [added, setAdded] = useState<Product[]>([]);
  const allProducts = [...products, ...added.filter((a) => !products.some((p) => p.id === a.id))];
  const [terms, setTerms] = useState((initial?.terms ?? defaultTerms).join("\n"));
  const [charges, setCharges] = useState<OtherCharge[]>(() => toChargeRows(initial?.charges));

  const product = (pid: string) => allProducts.find((p) => p.id === pid);
  const total = lines.reduce((s, l) => s + num(l.qty) * num(l.rate), 0) + chargesTotal(charges);
  const missing = !clientName.trim()
    ? "Choose or type the client's name."
    : !lines.some((l) => l.productId && num(l.qty) > 0)
      ? "Enter a quantity for at least one item."
      : unnamedCharge(charges)
        ? "Name every extra cost that has an amount."
        : null;

  const router = useRouter();
  const [saving, setSaving] = useState(false);

  function chooseClient(value: string) {
    setClientId(value);
    const c = clients.find((x) => x.id === value);
    setClientName(c?.name ?? "");
    setGstin(c?.gstin ?? "");
    setSite(c?.place ?? "");
    setContact(c?.mobile ?? "");
    setEmail(c?.email ?? "");
  }

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const validLines = lines
      .filter((l) => l.productId && num(l.qty) > 0)
      .map((l) => {
        const p = product(l.productId);
        // An item no longer in the list keeps the name it was saved with.
        const before = initial?.lines.find((x) => x.productId === l.productId);
        const unit = p?.unit ?? "bag";
        const unitTxt = unitLabel[unit] || unit;
        return {
          productId: l.productId,
          description: p?.name ?? before?.description ?? "Item",
          qty: num(l.qty),
          qtyLabel: `${formatNumber(num(l.qty))} ${unitTxt}${toMT(num(l.qty), unit) > 0 ? ` (${formatNumber(toMT(num(l.qty), unit), 3)} MT)` : ""}`,
          rate: num(l.rate),
        };
      });

    const input = {
      firmId: firmId || undefined,
      quoteNo,
      date,
      clientName: clientName.trim(),
      clientGstin: gstin.trim() || undefined,
      site: site.trim() || undefined,
      contact: contact.trim() || undefined,
      email: email.trim() || undefined,
      // Written first, sent after: it stays a draft until it goes on WhatsApp or into their account.
      status: initial?.status ?? ("draft" as const),
      partyId: clientId || undefined,
      lines: validLines,
      charges: filledCharges(charges).length > 0 ? filledCharges(charges) : undefined,
      terms: terms.split("\n").map((t) => t.trim()).filter(Boolean),
    };
    const result = initial ? await updateQuotationAction(initial.id, input) : await createQuotationAction(input);
    setSaving(false);
    if (!result.ok) {
      toast(result.error ?? "Failed to save quotation", "error");
      return;
    }
    toast(initial ? `Quotation ${quoteNo} updated` : `Quotation ${quoteNo} saved. Send it from here.`);
    router.push(`/quotations/${result.quotation.id}`);
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <section className="surface space-y-4 p-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quote no." htmlFor={`${id}-no`} hint="Numbered within the financial year">
            <input id={`${id}-no`} className={inputClass} value={quoteNo} readOnly />
          </Field>
          <Field label="Date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Date" value={date} onChange={setDate} />
          </Field>
        </div>
        {firms.length > 1 && (
          <Field label="Firm" htmlFor={`${id}-firm`} hint="Its name, GSTIN and bank go on the quotation">
            <Select id={`${id}-firm`} label="Firm" value={firmId} onChange={setFirmId} options={firms.map((f) => ({ value: f.id, label: f.name, hint: f.primary ? "Primary firm" : undefined }))} />
          </Field>
        )}
        <Field label="Existing party" htmlFor={`${id}-client`} hint="Or leave this and type a new client below">
          <Select
            id={`${id}-client`}
            label="Existing party"
            value={clientId}
            onChange={chooseClient}
            options={[{ value: "", label: "New client" }, ...clients.map((c) => ({ value: c.id, label: c.name, hint: c.place }))]}
          />
        </Field>
        <Field label="Client's name" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} className={inputClass} value={clientName} onChange={(e) => setClientName(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="GSTIN" htmlFor={`${id}-gstin`}>
            <input id={`${id}-gstin`} className={cn(inputClass, "uppercase")} value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Site address" htmlFor={`${id}-site`}>
            <input id={`${id}-site`} className={inputClass} value={site} onChange={(e) => setSite(e.target.value)} />
          </Field>
          <Field label="Contact no." htmlFor={`${id}-contact`}>
            <input id={`${id}-contact`} inputMode="tel" className={inputClass} value={contact} onChange={(e) => setContact(e.target.value)} />
          </Field>
          <Field label="E-mail" htmlFor={`${id}-email`}>
            <input id={`${id}-email`} type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Items</h2>
        <ul className="divide-y divide-hairline">
          {lines.map((line, index) => {
            const p = (line.productId ? product(line.productId) : null) ?? allProducts[0];
            const currentPid = line.productId || p?.id || "";
            return (
              <li key={line.key} className="grid grid-cols-2 items-end gap-3 py-4 sm:grid-cols-[150px_150px_minmax(0,1fr)]">
                <div className="col-span-2 sm:col-span-3">
                  <ProductPicker
                    label={`Item ${index + 1}`}
                    products={allProducts}
                    value={currentPid}
                    onChange={(v) => setLines((ls) => ls.map((l) => (l.key === line.key ? { ...l, productId: v, rate: "" } : l)))}
                    allowNew
                    onCreated={(created: Product) => setAdded((list) => [...list, created])}
                  />
                </div>
                {p && (
                  <>
                    <Field label="Quantity" htmlFor={`${id}-q-${line.key}`}>
                      <AffixInput
                        id={`${id}-q-${line.key}`}
                        inputMode="decimal"
                        suffix={unitLabel[p.unit] || p.unit}
                        value={line.qty}
                        onChange={(e) => setLines((ls) => ls.map((l) => (l.key === line.key ? { ...l, productId: currentPid, qty: e.target.value } : l)))}
                      />
                    </Field>
                    <Field label="Price" htmlFor={`${id}-r-${line.key}`}>
                      <AffixInput
                        id={`${id}-r-${line.key}`}
                        prefix="₹"
                        inputMode="decimal"
                        value={line.rate}
                        onChange={(e) => setLines((ls) => ls.map((l) => (l.key === line.key ? { ...l, productId: currentPid, rate: e.target.value } : l)))}
                      />
                    </Field>
                  </>
                )}
                <div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-1 sm:mb-3 sm:justify-end">
                  <span className="text-[15px] font-medium tabular-nums text-ink">{p ? formatINR(num(line.qty) * num(line.rate)) : ""}</span>
                  <button
                    type="button"
                    aria-label={`Remove item ${index + 1}`}
                    onClick={() => confirmRemove(`item ${index + 1}${p ? ` (${p.name})` : ""}`) && setLines((ls) => ls.filter((l) => l.key !== line.key))}
                    className="grid size-9 place-items-center rounded-full text-ink-secondary hover:bg-hairline"
                  >
                    <X size={17} strokeWidth={2} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <Button
          variant="secondary"
          className="mt-3 gap-1.5"
          onClick={() => {
            const defaultProduct = allProducts[0];
            setLines((ls) => [...ls, { key: nextKey, productId: defaultProduct?.id ?? "", qty: "", rate: "" }]);
            setNextKey((k) => k + 1);
          }}
        >
          <Plus size={18} strokeWidth={2.25} aria-hidden />
          Add item
        </Button>
        <div className="mt-4 border-t border-hairline pt-4">
          <OtherCharges value={charges} onChange={setCharges} title="Extra costs" hint="Optional. Name each one, like Loading or Transport. Added to the grand total." />
        </div>
        <div className="mt-4 flex items-baseline justify-between border-t border-hairline pt-4">
          <span className="text-[15px] text-ink-secondary">Grand total</span>
          <span className="text-[28px] font-semibold tabular-nums tracking-[-0.4px] text-ink">{formatINR(total)}</span>
        </div>
      </section>

      <section className="surface p-5">
        <Field label="Terms and conditions" htmlFor={`${id}-terms`} hint="One term per line; printed as a numbered list">
          <textarea id={`${id}-terms`} rows={4} className={cn(inputClass, "h-auto py-3 text-[16px]")} value={terms} onChange={(e) => setTerms(e.target.value)} />
        </Field>
      </section>

      <SubmitBar label={initial ? "Save changes" : "Save quotation"} disabled={Boolean(missing)} hint={missing} summary={{ label: "Grand total", value: formatINR(total) }} onSubmit={save} />
    </form>
  );
}
