"use client";

import { useId, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { filledLines, ItemLines, toNumber, type ItemLine } from "@/components/forms/item-lines";
import { Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { cn } from "@/lib/cn";
import type { Order, Party, Product } from "@/lib/data/types";
import { partyOptions } from "@/lib/party-options";
import { createOrderAction, updateOrderAction } from "../actions";

export function OrderForm({
  parties,
  products,
  godowns,
  today,
  initial,
}: {
  parties: Pick<Party, "id" | "name" | "place" | "kind">[];
  products: Product[];
  /** Where it can be loaded from; that godown's in-charges see the order. */
  godowns: { id: string; name: string; own?: boolean; productIds?: string[]; linkAllProducts?: boolean }[];
  today: string;
  /** Editing a saved order: the form starts with it and saves the changes (number, status and bills stay). */
  initial?: Order;
}) {
  const id = useId();
  const toast = useToast();
  const [partyId, setPartyId] = useState(initial?.partyId ?? "");
  const [source, setSource] = useState<"staff" | "phone" | "sub_dealer">(initial?.source ?? "phone");
  const [deliverBy, setDeliverBy] = useState(initial ? (initial.deliverBy ?? "") : today);
  const [destination, setDestination] = useState(initial?.destination ?? "");
  const [godownId, setGodownId] = useState(initial?.godownId ?? (godowns.length === 1 ? godowns[0].id : ""));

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
  const [remarks, setRemarks] = useState(initial?.remarks ?? "");

  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const missing = !partyId
    ? "Choose the party."
    : !godownId
      ? "Choose the godown it is loaded from."
      : filledLines(lines).length === 0
        ? "Enter a quantity."
        : null;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const validLines = filledLines(lines).map((l) => ({ productId: l.productId, qty: toNumber(l.qty) }));
    if (initial) {
      const result = await updateOrderAction(initial.id, {
        partyId,
        date: initial.date,
        source,
        takenBy: initial.takenBy,
        deliverBy: deliverBy || undefined,
        destination: destination || undefined,
        godownId: godownId || undefined,
        lines: validLines,
        saleIds: initial.saleIds,
        remarks: remarks || undefined,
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
      source,
      takenBy: "u-owner",
      deliverBy: deliverBy || undefined,
      destination: destination || undefined,
      godownId: godownId || undefined,
      lines: validLines,
      saleIds: [],
      status: "new",
      remarks: remarks || undefined,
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
        <Field label="Party" htmlFor={`${id}-party`}>
          <Select
            id={`${id}-party`}
            label="Party"
            placeholder="Choose a party"
            value={partyId}
            onChange={(v) => {
              setPartyId(v);
              setDestination(parties.find((p) => p.id === v)?.place ?? "");
            }}
            options={partyOptions(parties)}
          />
        </Field>
        <Segmented
          label="Order came"
          value={source}
          onChange={setSource}
          options={[
            { value: "phone", label: "By phone" },
            { value: "staff", label: "Via staff" },
            { value: "sub_dealer", label: "Sub-dealer" },
          ]}
        />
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
