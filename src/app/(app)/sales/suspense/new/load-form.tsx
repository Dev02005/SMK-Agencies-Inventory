"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ProductPicker } from "@/components/forms/product-picker";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Product } from "@/lib/data/types";
import { formatNumber } from "@/lib/format";
import { unitLabel } from "@/lib/sales";
import { createLoadAction } from "../actions";
import { confirmRemove } from "@/lib/confirm";

type VehicleOption = { id: string; label: string; number: string; hint?: string; driverId?: string; driver?: { name: string; mobile?: string } };
type Line = { key: number; productId: string; qty: string };

const num = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);

/**
 * Sales › Suspense loads › New: what goes on the vehicle (like filling a cart), from which godown, on which of our
 * vehicles or which rented one, and who drives. No buyer and no prices yet: those come when the load is billed.
 */
export function LoadForm({
  today,
  godowns,
  products,
  stock,
  ownVehicles,
  rentedVehicles,
  drivers,
}: {
  today: string;
  godowns: { id: string; name: string }[];
  products: Product[];
  stock: { godownId: string; productId: string; qty: number }[];
  ownVehicles: VehicleOption[];
  rentedVehicles: VehicleOption[];
  drivers: { id: string; name: string; mobile?: string }[];
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [godownId, setGodownId] = useState(godowns[0]?.id ?? "");
  const [rented, setRented] = useState(ownVehicles.length === 0 && rentedVehicles.length > 0);
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverMobile, setDriverMobile] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const has = (productId: string) => stock.find((s) => s.godownId === godownId && s.productId === productId)?.qty ?? 0;
  const inGodown = products.filter((p) => has(p.id) > 0);
  const vehicles = rented ? rentedVehicles : ownVehicles;
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const unitOf = (pid: string) => {
    const unit = products.find((p) => p.id === pid)?.unit ?? "bag";
    return unitLabel[unit] ?? unit;
  };

  const filled = lines.filter((l) => l.productId && num(l.qty) > 0);
  const tooMuch = filled.find((l) => num(l.qty) > has(l.productId));
  const missing = !godownId
    ? "Choose the godown."
    : !vehicle
      ? "Choose the vehicle."
      : filled.length === 0
        ? "Add at least one item with a quantity."
        : tooMuch
          ? `The godown has only ${formatNumber(has(tooMuch.productId))} ${unitOf(tooMuch.productId)} of ${products.find((p) => p.id === tooMuch.productId)?.name ?? "that item"}.`
          : null;
  const totalQty = filled.reduce((s, l) => s + num(l.qty), 0);

  function chooseVehicle(next: string) {
    setVehicleId(next);
    const v = vehicles.find((x) => x.id === next);
    if (rented) {
      setDriverName(v?.driver?.name ?? "");
      setDriverMobile(v?.driver?.mobile ?? "");
    } else if (v?.driverId) setDriverId(v.driverId);
  }

  function chooseGodown(next: string) {
    setGodownId(next);
    // Items the new godown doesn't have are taken off.
    setLines((ls) => ls.filter((l) => stock.some((s) => s.godownId === next && s.productId === l.productId && s.qty > 0)));
  }

  async function save() {
    if (missing || saving || !vehicle) return;
    setSaving(true);
    const ownDriver = drivers.find((d) => d.id === driverId);
    const result = await createLoadAction({
      date,
      godownId,
      vehicleId: vehicle.id,
      vehicleNo: vehicle.number || vehicle.label,
      rented,
      driver: rented
        ? driverName.trim()
          ? { name: driverName.trim(), mobile: driverMobile.trim() || undefined }
          : undefined
        : ownDriver
          ? { name: ownDriver.name, mobile: ownDriver.mobile }
          : undefined,
      lines: filled.map((l) => ({ productId: l.productId, qty: num(l.qty) })),
      note: note.trim() || undefined,
    });
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Load saved. Bill it from Suspense loads when you know who takes it.");
    router.push("/sales/suspense");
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
      <section className="surface space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor={`${id}-date`}>
            <DatePicker id={`${id}-date`} label="Date" value={date} onChange={setDate} />
          </Field>
          <Field label="Loaded from" htmlFor={`${id}-godown`}>
            <Select id={`${id}-godown`} label="Loaded from" value={godownId} onChange={chooseGodown} options={godowns.map((g) => ({ value: g.id, label: g.name }))} />
          </Field>
        </div>
        {/* Same choice as on a sale: FOR is our own vehicle, Rent a rented one. */}
        <Segmented
          label="Transport mode"
          options={[
            { value: "FOR", label: "FOR" },
            { value: "RENT", label: "Rent" },
          ]}
          value={rented ? "RENT" : "FOR"}
          onChange={(v) => {
            setRented(v === "RENT");
            setVehicleId("");
            setDriverId("");
            setDriverName("");
            setDriverMobile("");
          }}
        />
        <p className="text-[13px] text-ink-secondary">{rented ? "Loaded on a rented vehicle, with its own driver." : "Loaded on our own vehicle, with our driver."}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={rented ? "Rented vehicle" : "Our vehicle"} htmlFor={`${id}-vehicle`} hint={vehicles.length === 0 ? "None in Fleet yet: add it under Fleet first." : undefined}>
            <Select
              id={`${id}-vehicle`}
              label={rented ? "Rented vehicle" : "Our vehicle"}
              placeholder="Choose a vehicle"
              value={vehicleId}
              onChange={chooseVehicle}
              searchable
              options={vehicles.map((v) => ({ value: v.id, label: v.label, hint: v.hint }))}
            />
          </Field>
          {rented ? (
            <>
              <Field label="Driver's name" htmlFor={`${id}-dname`}>
                <input id={`${id}-dname`} className={inputClass} value={driverName} onChange={(e) => setDriverName(e.target.value)} />
              </Field>
              <Field label="Driver's mobile" htmlFor={`${id}-dmob`}>
                <input id={`${id}-dmob`} inputMode="tel" className={inputClass} value={driverMobile} onChange={(e) => setDriverMobile(e.target.value)} />
              </Field>
            </>
          ) : (
            <Field label="Driver" htmlFor={`${id}-driver`}>
              <Select
                id={`${id}-driver`}
                label="Driver"
                placeholder="Choose our driver"
                value={driverId}
                onChange={setDriverId}
                options={drivers.map((d) => ({ value: d.id, label: d.name }))}
              />
            </Field>
          )}
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">What goes on the vehicle</h2>
        {inGodown.length === 0 && <p className="mt-2 text-[14px] text-ink-secondary">This godown has nothing in stock.</p>}
        <ul className="divide-y divide-hairline">
          {lines.map((line, index) => (
            <li key={line.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_170px_auto]">
              <div className="col-span-2 sm:col-span-1">
                <ProductPicker
                  label={`Item ${index + 1}`}
                  products={inGodown}
                  value={line.productId}
                  onChange={(v) => setLines((ls) => ls.map((l) => (l.key === line.key ? { ...l, productId: v } : l)))}
                />
              </div>
              <Field label="Quantity" htmlFor={`${id}-q-${line.key}`} hint={line.productId ? `${formatNumber(has(line.productId))} in the godown` : undefined}>
                <AffixInput
                  id={`${id}-q-${line.key}`}
                  inputMode="decimal"
                  suffix={unitOf(line.productId)}
                  value={line.qty}
                  className={cn(num(line.qty) > has(line.productId) && "text-danger")}
                  onChange={(e) => setLines((ls) => ls.map((l) => (l.key === line.key ? { ...l, qty: e.target.value } : l)))}
                />
              </Field>
              <button
                type="button"
                aria-label={`Remove item ${index + 1}`}
                onClick={() => confirmRemove(`item ${index + 1}`) && setLines((ls) => ls.filter((l) => l.key !== line.key))}
                className="mb-1.5 grid size-9 place-items-center rounded-full text-ink-secondary hover:bg-hairline"
              >
                <X size={17} strokeWidth={2} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <Button
          variant="secondary"
          className="mt-3 gap-1.5"
          disabled={inGodown.length === 0}
          onClick={() => {
            const taken = new Set(lines.map((l) => l.productId));
            const first = inGodown.find((p) => !taken.has(p.id)) ?? inGodown[0];
            setLines((ls) => [...ls, { key: nextKey, productId: first?.id ?? "", qty: "" }]);
            setNextKey((k) => k + 1);
          }}
        >
          <Plus size={18} strokeWidth={2.25} aria-hidden />
          Add item
        </Button>
      </section>

      <section className="surface p-5">
        <Field label="Note" htmlFor={`${id}-note`} hint="Where it's going, who might take it">
          <textarea id={`${id}-note`} rows={3} className={cn(inputClass, "h-auto py-3 text-[16px]")} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </section>

      <SubmitBar label="Save load" disabled={Boolean(missing) || saving} hint={missing} summary={{ label: "On the vehicle", value: `${formatNumber(totalQty)} in all` }} onSubmit={save} />
    </form>
  );
}
