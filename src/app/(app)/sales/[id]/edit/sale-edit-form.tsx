"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { FirmPicker, type FirmChoice } from "@/components/forms/firm-picker";
import { filledLines, ItemLines, toNumber, type ItemLine } from "@/components/forms/item-lines";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Godown, Party, Product, Sale, TransportMode } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { partyOptions } from "@/lib/party-options";
import { DestinationField } from "../../new/destination-field";
import { updateSaleAction } from "../../actions";

export type EditParty = Pick<Party, "id" | "name" | "place" | "kind"> & { mobile?: string };

/**
 * Edit a saved bill or a sale waiting for approval. The owner changes everything on the bill, prices included; the
 * office (a waiting sale only) changes the party, date, godown, items, destination and remarks. Saving redoes the
 * godown stock: never more than the godown holds, counting back what this sale took.
 */
export function SaleEditForm({
  sale,
  pricing,
  firms,
  parties,
  products,
  godowns,
  stock,
  destinations,
}: {
  sale: Sale;
  /** The owner: rates, charges, discount and bill no. are on the form. */
  pricing: boolean;
  firms: FirmChoice[];
  parties: EditParty[];
  products: Product[];
  godowns: Godown[];
  /** What each godown holds now, with this sale's own items already counted back at its godown. */
  stock: { godownId: string; productId: string; qty: number }[];
  destinations: string[];
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const saved = sale.status === "saved";
  const [firmId, setFirmId] = useState(sale.firmId ?? firms[0]?.id ?? "");
  const [partyId, setPartyId] = useState(sale.partyId);
  const [billNo, setBillNo] = useState(sale.billNo ? String(sale.billNo) : "");
  const [billDate, setBillDate] = useState(sale.billDate);
  const [godownId, setGodownId] = useState(sale.godownId ?? godowns[0]?.id ?? "");
  const [lines, setLines] = useState<ItemLine[]>(() =>
    sale.lines.map((l, i) => ({ key: i + 1, productId: l.productId, qty: String(l.qty), rate: l.rate > 0 ? String(l.rate) : "" })),
  );
  const [transportMode, setTransportMode] = useState<TransportMode>(sale.transportMode);
  const [transportCharge, setTransportCharge] = useState(sale.transportCharge ? String(sale.transportCharge) : "");
  const [otherCharge, setOtherCharge] = useState(sale.otherCharge ? String(sale.otherCharge) : "");
  const [discount, setDiscount] = useState(sale.discountAmount ? String(sale.discountAmount) : "");
  const [destination, setDestination] = useState(sale.destination ?? "");
  const [remarks, setRemarks] = useState(sale.remarks ?? "");
  const [saving, setSaving] = useState(false);

  const held = (productId: string) => stock.find((s) => s.godownId === godownId && s.productId === productId)?.qty ?? 0;
  const filled = filledLines(lines);
  const subtotal = filled.reduce((s, l) => s + toNumber(l.qty) * toNumber(l.rate), 0);
  const charges = transportMode === "EX" ? 0 : toNumber(transportCharge);
  const total = Math.max(0, subtotal - toNumber(discount) + charges + toNumber(otherCharge));
  const over = [...new Set(filled.map((l) => l.productId))].find(
    (pid) => filled.filter((l) => l.productId === pid).reduce((s, l) => s + toNumber(l.qty), 0) > held(pid),
  );
  const missing = !partyId
    ? "Choose the party."
    : !godownId
      ? "Choose the godown."
      : filled.length === 0
        ? "Enter the quantity for at least one item."
        : over
          ? `${products.find((p) => p.id === over)?.name ?? "An item"}: only ${held(over)} at this godown.`
          : pricing && saved && !(Number(billNo) > 0 && Number.isInteger(Number(billNo)))
            ? "Enter the bill no."
            : pricing && saved && filled.some((l) => !(toNumber(l.rate) > 0))
              ? "Enter the rate for every item."
              : null;

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const result = await updateSaleAction(sale.id, {
      firmId,
      partyId,
      billNo: saved ? Number(billNo) : undefined,
      billDate,
      godownId,
      transportMode,
      transportCharge: charges,
      otherCharge: toNumber(otherCharge),
      discountAmount: toNumber(discount),
      destination: destination.trim() || undefined,
      remarks: remarks.trim() || undefined,
      lines: filled.map((l) => ({ productId: l.productId, qty: toNumber(l.qty), rate: toNumber(l.rate) })),
    });
    setSaving(false);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    toast(saved ? `Bill #${result.sale.billNo} updated` : "Sale updated");
    router.push(`/sales/${sale.id}`);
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
      {pricing && firms.length > 1 && (
        <section className="space-y-2">
          <h2 className="px-1 text-[15px] font-semibold text-ink">Billed from which firm?</h2>
          <FirmPicker label="Billed from which firm" firms={firms} value={firmId} onChange={setFirmId} />
        </section>
      )}
      <section className="surface space-y-4 p-5">
        <Field label="Party" htmlFor={`${id}-party`}>
          <Select id={`${id}-party`} label="Party" value={partyId} onChange={setPartyId} options={partyOptions(parties)} searchable />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          {saved && (
            <Field label="Bill no." htmlFor={`${id}-bill`} hint={pricing ? "Must not be used by another bill" : undefined}>
              {pricing ? (
                <input id={`${id}-bill`} inputMode="numeric" className={cn(inputClass, "tabular-nums")} value={billNo} onChange={(e) => setBillNo(e.target.value.replace(/\D/g, "").slice(0, 7))} />
              ) : (
                <output className={cn(inputClass, "flex items-center bg-card-subtle font-semibold tabular-nums")}>#{sale.billNo}</output>
              )}
            </Field>
          )}
          <Field label="Bill date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Bill date" value={billDate} onChange={setBillDate} />
          </Field>
          <Field label="Loaded from" htmlFor={`${id}-godown`}>
            <Select id={`${id}-godown`} label="Loaded from" value={godownId} onChange={setGodownId} options={godowns.map((g) => ({ value: g.id, label: g.name }))} />
          </Field>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Items</h2>
        <ItemLines lines={lines} onChange={setLines} products={products} withRate={pricing} />
        {filled.length > 0 && (
          <p className="mt-3 text-[13px] text-ink-secondary">
            At this godown:{" "}
            {[...new Set(filled.map((l) => l.productId))]
              .map((pid) => `${products.find((p) => p.id === pid)?.name ?? "Item"} ${held(pid)}`)
              .join(" · ")}
          </p>
        )}
      </section>

      <section className="surface space-y-4 p-5">
        <Segmented
          label="Delivery"
          value={transportMode}
          onChange={setTransportMode}
          options={[
            { value: "FOR", label: "FOR (our vehicle)" },
            { value: "EX", label: "EX (customer's)" },
            { value: "RENT", label: "RENT" },
          ]}
        />
        <DestinationField value={destination} onChange={setDestination} destinations={destinations} />
        {pricing && (
          <div className="grid gap-4 sm:grid-cols-3">
            {transportMode !== "EX" && (
              <Field label="Transport charge" htmlFor={`${id}-transport`}>
                <AffixInput id={`${id}-transport`} prefix="₹" inputMode="decimal" placeholder="0" value={transportCharge} onChange={(e) => setTransportCharge(e.target.value)} />
              </Field>
            )}
            <Field label="Other charges" htmlFor={`${id}-other`}>
              <AffixInput id={`${id}-other`} prefix="₹" inputMode="decimal" placeholder="0" value={otherCharge} onChange={(e) => setOtherCharge(e.target.value)} />
            </Field>
            <Field label="Discount" htmlFor={`${id}-discount`}>
              <AffixInput id={`${id}-discount`} prefix="₹" inputMode="decimal" placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </Field>
          </div>
        )}
        <Field label="Remarks" htmlFor={`${id}-remarks`}>
          <textarea id={`${id}-remarks`} rows={3} className={cn(inputClass, "h-auto py-3")} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </Field>
      </section>

      <SubmitBar
        label={saving ? "Saving…" : "Save changes"}
        disabled={Boolean(missing) || saving}
        hint={missing}
        summary={pricing ? { label: "Bill total", value: formatINR(total) } : undefined}
        onSubmit={save}
      />
    </form>
  );
}
