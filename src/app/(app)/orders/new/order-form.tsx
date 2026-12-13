"use client";

import { useId, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { filledLines, ItemLines, toNumber, type ItemLine } from "@/components/forms/item-lines";
import { filledCharges, OtherCharges, toChargeRows, unnamedCharge, type OtherCharge } from "@/components/forms/other-charges";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { NewCustomer } from "@/app/(app)/sales/new/new-customer";
import type { SaleParty } from "@/app/(app)/sales/new/new-sale-form";
import { cn } from "@/lib/cn";
import type { Order, Product } from "@/lib/data/types";
import { typedMobile } from "@/lib/mobile";
import { partyOptions } from "@/lib/party-options";
import { createOrderAction, updateOrderAction } from "../actions";

/** Extracts saved "Cash: Name (10-digit mobile)" from remarks when editing a cash customer order. */
function splitCashRemarks(remarks?: string): { cashName: string; cashMobile: string; remarks: string } {
  if (!remarks) return { cashName: "", cashMobile: "", remarks: "" };
  const match = remarks.match(/(?:^|\s·\s)Cash:\s*(.+?)\s*\((\d{10})\)\s*$/);
  if (!match) return { cashName: "", cashMobile: "", remarks };
  const baseRemarks = remarks.slice(0, match.index).trim();
  return { cashName: match[1].trim(), cashMobile: match[2], remarks: baseRemarks };
}

export function OrderForm({
  parties,
  products,
  godowns,
  today,
  initial,
}: {
  parties: SaleParty[];
  products: Product[];
  /** Where it can be loaded from; that godown's in-charges see the order. */
  godowns: { id: string; name: string; own?: boolean; productIds?: string[]; linkAllProducts?: boolean }[];
  today: string;
  /** Editing a saved order: the form starts with it and saves the changes (number, status and bills stay). */
  initial?: Order;
}) {
  const id = useId();
  const toast = useToast();
  const initialCash = initial?.partyId === "cash" ? splitCashRemarks(initial.remarks) : { cashName: "", cashMobile: "", remarks: initial?.remarks ?? "" };
  const [partyList, setPartyList] = useState(parties);
  const [partyId, setPartyId] = useState(initial?.partyId ?? "");
  const [newCustomer, setNewCustomer] = useState<string | null>(null);
  const [beforeNew, setBeforeNew] = useState("");
  const [draft, setDraft] = useState({ name: "", mobile: "" });
  const [cashName, setCashName] = useState(initialCash.cashName);
  const [cashMobile, setCashMobile] = useState(initialCash.cashMobile);
  const [deliverBy, setDeliverBy] = useState(initial ? (initial.deliverBy ?? "") : today);
  const [destination, setDestination] = useState(initial?.destination ?? "");
  const [godownId, setGodownId] = useState(initial?.godownId ?? (godowns.length === 1 ? godowns[0].id : ""));

  const party = partyList.find((p) => p.id === partyId);
  const selectedGodown = godowns.find((g) => g.id === godownId);
  const allowedProducts = useMemo(() => {
    if (!selectedGodown) return products;
    if (selectedGodown.linkAllProducts) return products;
    if (selectedGodown.productIds && selectedGodown.productIds.length > 0) {
      const set = new Set(selectedGodown.productIds);
      const matched = products.filter((p) => set.has(p.id));
      if (matched.length > 0) return matched;
    }
    if (selectedGodown.own) return products;
    const nameLower = selectedGodown.name.toLowerCase();
    const matched = products.filter((p) => nameLower.includes(p.brand.toLowerCase()));
    return matched.length > 0 ? matched : products;
  }, [selectedGodown, products]);

  // No item picked for you: "Add item" asks the category, brand and item.
  const [lines, setLines] = useState<ItemLine[]>(() => (initial?.lines ?? []).map((l, i) => ({ key: i + 1, productId: l.productId, qty: String(l.qty), rate: "" })));
  const [remarks, setRemarks] = useState(initialCash.remarks);
  const [charges, setCharges] = useState<OtherCharge[]>(() => toChargeRows(initial?.charges));

  const router = useRouter();
  const [saving, setSaving] = useState(false);

  function openNewCustomer(typed: string) {
    const fromCash = party?.kind === "cash";
    setBeforeNew(partyId);
    setPartyId("");
    const name = typed.trim() || (fromCash ? cashName.trim() : "");
    setDraft({ name, mobile: fromCash ? cashMobile : "" });
    setNewCustomer(name);
  }

  function chooseParty(next: string, picked = partyList.find((p) => p.id === next)) {
    if (newCustomer !== null) {
      setNewCustomer(null);
      setBeforeNew("");
      if (picked?.kind === "cash") {
        if (draft.name.trim()) setCashName(draft.name.trim());
        if (draft.mobile) setCashMobile(draft.mobile);
      }
    }
    if (!destination || destination === (party?.place ?? "")) setDestination(picked?.place ?? "");
    setPartyId(next);
  }

  const missing = !party
    ? "Choose the party."
    : party.kind === "cash" && cashName.trim().length < 2
      ? "Enter the cash customer's name."
      : party.kind === "cash" && cashMobile.length !== 10
        ? "Enter the cash customer's 10-digit phone number."
        : !godownId
          ? "Choose the godown it is loaded from."
          : filledLines(lines).length === 0
            ? "Enter a quantity."
            : unnamedCharge(charges)
              ? "Give each additional charge a name."
              : null;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const validLines = filledLines(lines).map((l) => ({ productId: l.productId, qty: toNumber(l.qty) }));
    const combinedRemarks =
      party?.kind === "cash"
        ? [remarks.trim(), `Cash: ${cashName.trim()} (${cashMobile})`].filter(Boolean).join(" · ")
        : remarks.trim() || undefined;
    if (initial) {
      const result = await updateOrderAction(initial.id, {
        partyId,
        date: initial.date,
        // Who placed it never changes on edit (the server keeps it).
        source: initial.source,
        takenBy: initial.takenBy,
        deliverBy: deliverBy || undefined,
        destination: destination || undefined,
        godownId: godownId || undefined,
        lines: validLines,
        saleIds: initial.saleIds,
        remarks: combinedRemarks,
        charges: filledCharges(charges),
      });
      setSaving(false);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      toast(`Order #${result.order.orderNo} updated`);
      router.push(`/orders/${initial.id}`);
      router.refresh();
      return;
    }
    const result = await createOrderAction({
      partyId,
      date: today,
      // The server records who placed the order from the person signed in, and whether it waits for approval.
      source: "staff",
      takenBy: "",
      deliverBy: deliverBy || undefined,
      destination: destination || undefined,
      godownId: godownId || undefined,
      lines: validLines,
      saleIds: [],
      status: "new",
      remarks: combinedRemarks,
      charges: filledCharges(charges),
    });
    setSaving(false);
    if (!result.ok) {
      toast(result.error ?? "Failed to save order", "error");
      return;
    }
    toast(`Order #${result.order.orderNo} saved successfully`);
    router.push("/orders");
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
        <Field label="Party" htmlFor={`${id}-party`} hint="Search by name or mobile number">
          <Select
            id={`${id}-party`}
            label="Party"
            placeholder="Choose a party"
            value={partyId}
            onChange={chooseParty}
            options={partyOptions(partyList)}
            searchable
            action={{ label: "New customer", onPick: openNewCustomer }}
          />
        </Field>
        {newCustomer !== null && (
          <NewCustomer
            parties={partyList}
            typed={newCustomer}
            typedMobile={party?.kind === "cash" || partyList.find((p) => p.id === beforeNew)?.kind === "cash" ? cashMobile : undefined}
            onDraft={setDraft}
            onCancel={() => {
              setNewCustomer(null);
              if (beforeNew) setPartyId(beforeNew);
            }}
            onDone={(picked, added) => {
              if (added) setPartyList((list) => [...list, picked]);
              chooseParty(picked.id, picked);
              setNewCustomer(null);
              toast(added ? `${picked.name} added as a customer` : `Order for ${picked.name}`);
            }}
          />
        )}
        {party?.kind === "cash" && newCustomer === null && (
          <div className="grid gap-3 rounded-2xl bg-card-subtle p-4 sm:grid-cols-2">
            <Field label="Customer name" htmlFor={`${id}-cash-name`}>
              <input id={`${id}-cash-name`} className={inputClass} maxLength={60} autoCapitalize="words" value={cashName} onChange={(e) => setCashName(e.target.value)} />
            </Field>
            <Field label="Phone number" htmlFor={`${id}-cash-mobile`}>
              <AffixInput
                id={`${id}-cash-mobile`}
                prefix="+91"
                inputMode="numeric"
                autoComplete="off"
                value={cashMobile}
                onChange={(e) => setCashMobile(typedMobile(e.target.value))}
              />
            </Field>
          </div>
        )}
        <Field label="Load from" htmlFor={`${id}-godown`} hint="Only this godown's in-charges see the order">
          <Select id={`${id}-godown`} label="Load from" placeholder="Choose a godown" value={godownId} onChange={setGodownId} options={godowns.map((g) => ({ value: g.id, label: g.name }))} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Deliver by" htmlFor={`${id}-by`}>
            <DatePicker id={`${id}-by`} label="Deliver by" value={deliverBy} onChange={setDeliverBy} clearable />
          </Field>
          <Field label="Deliver to" htmlFor={`${id}-to`}>
            <input id={`${id}-to`} className={inputClass} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Village or site" />
          </Field>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Items</h2>
        <ItemLines lines={lines} onChange={setLines} products={allowedProducts} withRate={false} />
        <OtherCharges value={charges} onChange={setCharges} title="Additional charges" hint="Optional. Name each one, like Hamali, Loading or Transport." />
      </section>

      <section className="surface p-5">
        <Field label="Remarks" htmlFor={`${id}-remarks`}>
          <textarea id={`${id}-remarks`} rows={3} className={cn(inputClass, "h-auto py-3")} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Deliver before 10 am" />
        </Field>
      </section>

      <SubmitBar label={initial ? "Save changes" : "Save order"} disabled={Boolean(missing)} hint={missing} onSubmit={save} />
    </form>
  );
}
