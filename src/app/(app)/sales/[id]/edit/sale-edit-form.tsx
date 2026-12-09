"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { FirmPicker, type FirmChoice } from "@/components/forms/firm-picker";
import { filledLines, ItemLines, toNumber, type ItemLine } from "@/components/forms/item-lines";
import { chargesTotal, filledCharges, OtherCharges, toChargeRows, unnamedCharge, type OtherCharge } from "@/components/forms/other-charges";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Godown, Party, Product, Sale, TransportMode } from "@/lib/data/types";
import { formatINR } from "@/lib/format";
import { billChargeLines } from "@/lib/sales";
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
  ownVehicles,
  rentedVehicles,
  ownDrivers,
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
  /** FOR: our vehicles (each with its usual driver) and our drivers. RENT: rented vehicles with their own driver. */
  ownVehicles: { id: string; label: string; hint?: string; driverId?: string }[];
  rentedVehicles: { id: string; label: string; hint?: string; driver?: { name: string; mobile?: string } }[];
  ownDrivers: { id: string; name: string }[];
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
  // Each charge on the bill with its own name; an older bill's single amount comes in as "Other charges".
  const [billCharges, setBillCharges] = useState<OtherCharge[]>(() => toChargeRows(billChargeLines(sale)));
  const [discount, setDiscount] = useState(sale.discountAmount ? String(sale.discountAmount) : "");
  // The trip: vehicle and driver, rent freight per bag, and the vehicle's own costs (Toll…), never on the bill.
  const [vehicleId, setVehicleId] = useState(sale.vehicleId ?? "");
  const [driverId, setDriverId] = useState(sale.driverId ?? "");
  const [freightPerBag, setFreightPerBag] = useState(sale.freightPerBag ? String(sale.freightPerBag) : "");
  const [vehicleCosts, setVehicleCosts] = useState<OtherCharge[]>(() => toChargeRows(sale.vehicleCosts ?? []));
  const vehicleChoices = transportMode === "RENT" ? rentedVehicles : transportMode === "FOR" ? ownVehicles : [];
  const rentDriver = rentedVehicles.find((v) => v.id === vehicleId)?.driver;
  const [destination, setDestination] = useState(sale.destination ?? "");
  const [remarks, setRemarks] = useState(sale.remarks ?? "");
  const [saving, setSaving] = useState(false);

  const held = (productId: string) => stock.find((s) => s.godownId === godownId && s.productId === productId)?.qty ?? 0;
  const filled = filledLines(lines);
  const subtotal = filled.reduce((s, l) => s + toNumber(l.qty) * toNumber(l.rate), 0);
  const charges = transportMode === "EX" ? 0 : toNumber(transportCharge);
  const total = Math.max(0, subtotal - toNumber(discount) + charges + chargesTotal(billCharges));
  const bags = filled.filter((l) => products.find((p) => p.id === l.productId)?.unit === "bag").reduce((s, l) => s + toNumber(l.qty), 0);
  const freight = transportMode === "RENT" ? Math.round(toNumber(freightPerBag) * bags * 100) / 100 : 0;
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
          : pricing && unnamedCharge(billCharges)
            ? "Enter a name for each charge on the bill."
          : pricing && transportMode !== "EX" && unnamedCharge(vehicleCosts)
            ? "Enter a name for each vehicle cost."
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
      otherCharge: chargesTotal(billCharges),
      ...(pricing ? { charges: filledCharges(billCharges) } : {}),
      discountAmount: toNumber(discount),
      destination: destination.trim() || undefined,
      remarks: remarks.trim() || undefined,
      lines: filled.map((l) => ({ productId: l.productId, qty: toNumber(l.qty), rate: toNumber(l.rate) })),
      vehicleId: vehicleChoices.some((v) => v.id === vehicleId) ? vehicleId : undefined,
      driverId: transportMode === "FOR" ? driverId || undefined : undefined,
      freightPerBag: transportMode === "RENT" ? toNumber(freightPerBag) || undefined : undefined,
      vehicleCosts: transportMode === "EX" ? [] : filledCharges(vehicleCosts),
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
        <div className="grid gap-4 sm:grid-cols-2">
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
          onChange={(mode) => {
            setTransportMode(mode);
            // A vehicle belongs to one kind of delivery: ours for FOR, rented for RENT.
            if (!(mode === "RENT" ? rentedVehicles : mode === "FOR" ? ownVehicles : []).some((v) => v.id === vehicleId)) setVehicleId("");
          }}
          options={[
            { value: "FOR", label: "FOR (our vehicle)" },
            { value: "EX", label: "EX (customer's)" },
            { value: "RENT", label: "RENT" },
          ]}
        />
        {transportMode !== "EX" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={transportMode === "RENT" ? "Rented vehicle" : "Our vehicle"} htmlFor={`${id}-vehicle`}>
              <Select
                id={`${id}-vehicle`}
                label={transportMode === "RENT" ? "Rented vehicle" : "Our vehicle"}
                value={vehicleId}
                onChange={(next) => {
                  setVehicleId(next);
                  const usual = ownVehicles.find((v) => v.id === next)?.driverId;
                  if (transportMode === "FOR" && usual) setDriverId(usual);
                }}
                options={[{ value: "", label: "Not set" }, ...vehicleChoices.map((v) => ({ value: v.id, label: v.label, hint: v.hint }))]}
              />
            </Field>
            {transportMode === "FOR" ? (
              <Field label="Driver" htmlFor={`${id}-driver`}>
                <Select id={`${id}-driver`} label="Driver" value={driverId} onChange={setDriverId} options={[{ value: "", label: "Not set" }, ...ownDrivers.map((d) => ({ value: d.id, label: d.name }))]} />
              </Field>
            ) : (
              <Field label="Driver" htmlFor={`${id}-rent-driver`} hint={vehicleId ? (rentDriver ? "Comes with the rented vehicle" : "No driver saved for this vehicle") : "Filled in when you choose the vehicle"}>
                <output id={`${id}-rent-driver`} className={cn(inputClass, "flex items-center bg-card-subtle", !rentDriver && "text-ink-tertiary")}>
                  {rentDriver?.name ?? "—"}
                </output>
              </Field>
            )}
            {pricing && transportMode === "RENT" && (
              <Field
                label="Freight per bag"
                htmlFor={`${id}-freight`}
                hint={freight > 0 ? `${bags} bags × ${formatINR(toNumber(freightPerBag))} = ${formatINR(freight)} to the vehicle · not on the bill` : "Paid to the rented vehicle, not on the bill"}
              >
                <AffixInput id={`${id}-freight`} prefix="₹" suffix="/ bag" inputMode="decimal" placeholder="0" value={freightPerBag} onChange={(e) => setFreightPerBag(e.target.value)} />
              </Field>
            )}
          </div>
        )}
        {pricing && transportMode !== "EX" && (
          <OtherCharges value={vehicleCosts} onChange={setVehicleCosts} title="Vehicle costs" hint="Toll, Hamali and the like for this trip. Ours, not on the bill." />
        )}
        <DestinationField value={destination} onChange={setDestination} destinations={destinations} />
        {pricing && (
          <div className="grid gap-4 sm:grid-cols-2">
            {transportMode !== "EX" && (
              <Field label="Transport charge" htmlFor={`${id}-transport`}>
                <AffixInput id={`${id}-transport`} prefix="₹" inputMode="decimal" placeholder="0" value={transportCharge} onChange={(e) => setTransportCharge(e.target.value)} />
              </Field>
            )}
            <Field label="Discount" htmlFor={`${id}-discount`}>
              <AffixInput id={`${id}-discount`} prefix="₹" inputMode="decimal" placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </Field>
          </div>
        )}
        {pricing && <OtherCharges value={billCharges} onChange={setBillCharges} title="Charges on the bill" hint="Added to the bill total. Name each one, like Hamali or Loading." />}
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
