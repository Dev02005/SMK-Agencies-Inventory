"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { FirmPicker, type FirmChoice } from "@/components/forms/firm-picker";
import { DamagedBagsInput, damagedFromDraft, damagedProblem, type DamagedDraft } from "@/components/forms/damaged-bags";
import { filledLines, ItemLines, toNumber, type ItemLine } from "@/components/forms/item-lines";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { useUserAccess } from "@/lib/roles";
import type { Godown, Product, Purchase } from "@/lib/data/types";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/format";
import { mobileOf, typedMobile } from "@/lib/mobile";
import { NewSupplier, type Supplier } from "./new-supplier";
import { createPurchaseAction, updatePurchaseAction } from "../actions";

/** Purchase invoice from a company, for one of the owner's firms; saving also brings the stock into the chosen godown. */
export function PurchaseForm({
  firms,
  companies,
  products,
  godowns,
  nextPurchaseNo,
  today,
  initial,
}: {
  /** The owner's firms: the purchase is booked in the one picked first. */
  firms: FirmChoice[];
  /** Suppliers; `brands` limits the items to what that company sells. */
  companies: { id: string; name: string; brands?: string[] }[];
  products: Product[];
  godowns: Godown[];
  nextPurchaseNo?: number;
  today: string;
  /** Editing a saved purchase: the form starts with it, keeps its receipt no. and saves the changes. */
  initial?: Purchase;
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  // With more than one firm nothing is picked, so the firm is always chosen on purpose.
  const [firmId, setFirmId] = useState(initial?.firmId ?? (firms.length === 1 ? firms[0].id : ""));
  // Suppliers added here join the list straight away.
  const [companyList, setCompanyList] = useState<Supplier[]>(companies);
  const [companyId, setCompanyId] = useState(initial?.companyId ?? companies[0]?.id ?? "");
  // What was typed in the company search when "New supplier" was picked; null while that form is closed.
  const [newSupplier, setNewSupplier] = useState<string | null>(null);
  const [invoiceNo, setInvoiceNo] = useState(initial?.invoiceNo ?? "");
  // Staff can't date a new purchase before today (the server checks it too); admins can.
  const { role } = useUserAccess();
  const [invoiceDate, setInvoiceDate] = useState(initial?.invoiceDate ?? today);
  const [lorryNo, setLorryNo] = useState(initial?.lorryNo ?? "");
  const [driverMobile, setDriverMobile] = useState(initial?.driverMobile ?? "");
  const [godownId, setGodownId] = useState(initial?.godownId ?? godowns[0]?.id ?? "");
  const offeredBy = (supplierId: string) => {
    const brands = companyList.find((c) => c.id === supplierId)?.brands;
    const theirs = brands?.length ? products.filter((p) => brands.includes(p.brand)) : [];
    return theirs.length ? theirs : products;
  };
  const offered = offeredBy(companyId);
  // No item picked for you: "Add item" asks the category, brand and item.
  const [lines, setLines] = useState<ItemLine[]>(() => (initial?.lines ?? []).map((l, i) => ({ key: i + 1, productId: l.productId, qty: String(l.qty), rate: "" })));
  // One total from the company's invoice instead of a rate per bag.
  const [invoiceValue, setInvoiceValue] = useState(initial ? String(initial.total) : "");
  const [damaged, setDamaged] = useState<DamagedDraft>(() =>
    Object.fromEntries((initial?.damaged ?? []).map((d) => [d.productId, { torn: d.torn ? String(d.torn) : "", clotted: d.clotted ? String(d.clotted) : "" }])),
  );
  const total = toNumber(invoiceValue);
  const missing = !firmId
    ? "Choose which firm this purchase is for."
    : !invoiceNo.trim()
    ? "Enter the company's invoice number."
    : mobileOf(driverMobile).length !== 10
    ? "Enter the driver's 10-digit mobile number."
    : filledLines(lines).length === 0
      ? "Enter the quantity for at least one item."
      : !(total > 0)
        ? "Enter the total invoice value."
        : damagedProblem(damaged, lines, products);

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const validLines = filledLines(lines);
    const input = {
      firmId,
      companyId,
      invoiceNo: invoiceNo.trim(),
      invoiceDate,
      receivedDate: invoiceDate,
      lorryNo: lorryNo.trim(),
      driverMobile: mobileOf(driverMobile),
      godownId,
      lines: validLines.map((l) => ({
        productId: l.productId,
        qty: toNumber(l.qty),
        rate: l.rate ? toNumber(l.rate) : undefined,
      })),
      total,
      damaged: damagedFromDraft(damaged, lines),
    };
    const result = initial ? await updatePurchaseAction(initial.id, input) : await createPurchaseAction(input);
    setSaving(false);
    if (!result.ok) {
      toast(result.error ?? "Failed to save purchase", "error");
      return;
    }
    if (initial) {
      toast(`Purchase Receipt #${result.purchase.purchaseNo} updated`);
      router.push(`/purchases/${initial.id}`);
      router.refresh();
      return;
    }
    toast(
      result.purchase.status === "pending_approval"
        ? `Purchase Receipt #${result.purchase.purchaseNo} sent to the admin for approval; the stock comes in once approved`
        : `Purchase Receipt #${result.purchase.purchaseNo} saved`,
    );
    setInvoiceNo("");
    setLorryNo("");
    setDriverMobile("");
    setLines([]);
    setInvoiceValue("");
    setDamaged({});
    router.push("/purchases");
    router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {firms.length > 1 && (
        <section className="space-y-2">
          <h2 className="px-1 text-[15px] font-semibold text-ink">Purchase for which firm?</h2>
          <FirmPicker label="Purchase for which firm" firms={firms} value={firmId} onChange={setFirmId} />
        </section>
      )}
      <section className="surface space-y-4 p-5">
        <Field label="Company" htmlFor={`${id}-company`} hint="The cement or steel company that sold it">
          <Select
            id={`${id}-company`}
            label="Company"
            value={companyId}
            onChange={(next) => {
              setCompanyId(next);
              // Start the items again for the new company.
              setLines([]);
            }}
            options={companyList.map((c) => ({ value: c.id, label: c.name, hint: c.brands?.join(", ") }))}
            searchable
            action={{ label: "New supplier", onPick: setNewSupplier }}
          />
        </Field>
        {newSupplier !== null && (
          <NewSupplier
            typed={newSupplier}
            brands={[...new Set(products.map((p) => p.brand))].sort((a, b) => a.localeCompare(b))}
            onCancel={() => setNewSupplier(null)}
            onDone={(s) => {
              setCompanyList((list) => (list.some((c) => c.id === s.id) ? list : [...list, s]));
              setCompanyId(s.id);
              setLines([]);
              setNewSupplier(null);
              toast(`${s.name} added as a supplier`);
            }}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Purchase receipt no." hint="Internal inward receipt">
            <output className={cn(inputClass, "flex items-center bg-card-subtle font-semibold tabular-nums text-ink")}>
              #{initial?.purchaseNo ?? nextPurchaseNo ?? 1}
            </output>
          </Field>
          <Field label="Company invoice no." htmlFor={`${id}-inv`} hint="Supplier's bill/invoice no.">
            <input
              id={`${id}-inv`}
              className={inputClass}
              placeholder="e.g. INV-10492"
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
            />
          </Field>
          <Field label="Company invoice date" htmlFor={`${id}-invdate`}>
            <DatePicker id={`${id}-invdate`} label="Company invoice date" value={invoiceDate} onChange={setInvoiceDate} min={initial || role === "owner" ? undefined : today} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Truck number" htmlFor={`${id}-lorry`}>
            <input
              id={`${id}-lorry`}
              className={inputClass}
              placeholder="AP 39 T 7781"
              value={lorryNo}
              onChange={(e) => setLorryNo(e.target.value.toUpperCase())}
            />
          </Field>
          <Field label="Driver number" htmlFor={`${id}-driver`}>
            <AffixInput
              id={`${id}-driver`}
              prefix="+91"
              inputMode="numeric"
              autoComplete="off"
              value={driverMobile}
              onChange={(e) => setDriverMobile(typedMobile(e.target.value))}
            />
          </Field>
          <Field label="Unload at" htmlFor={`${id}-godown`} hint="Its items go into this godown's stock">
            <Select id={`${id}-godown`} label="Unload at" value={godownId} onChange={setGodownId} options={godowns.map((g) => ({ value: g.id, label: g.name }))} />
          </Field>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Items</h2>
        <ItemLines lines={lines} onChange={setLines} products={offered} withRate={false} />
        <DamagedBagsInput lines={lines} products={products} value={damaged} onChange={setDamaged} />
        <div className="mt-4 border-t border-hairline pt-4">
          <Field label="Total invoice value" htmlFor={`${id}-value`} hint="The total on the company's invoice">
            <AffixInput id={`${id}-value`} prefix="₹" inputMode="decimal" placeholder="0" value={invoiceValue} onChange={(e) => setInvoiceValue(e.target.value)} />
          </Field>
        </div>
      </section>

      <SubmitBar
        label={saving ? "Saving…" : initial ? "Save changes" : "Save purchase"}
        disabled={Boolean(missing) || saving}
        hint={missing}
        summary={{ label: "Invoice value", value: formatINR(total) }}
        onSubmit={save}
      />
    </form>
  );
}
