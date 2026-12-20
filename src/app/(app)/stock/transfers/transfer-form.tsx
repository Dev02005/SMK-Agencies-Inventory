"use client";

import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ProductPicker } from "@/components/forms/product-picker";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Select, type SelectOption } from "@/components/ui/select";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Product } from "@/lib/data/types";
import { formatNumber } from "@/lib/format";
import { unitLabel } from "@/lib/sales";
import { createStockOutAction, createTransferAction, updateStockOutAction, updateTransferAction } from "./actions";
import { confirmRemove } from "@/lib/confirm";

type Line = { key: number; productId: string; qty: string };
const num = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);

/** What an existing record held, to open it for editing. */
export type TransferFormInitial = {
  id: string;
  number: number;
  date: string;
  godownId: string;
  /** Self transfer: the receiving godown. */
  to?: string;
  status?: "in_transit" | "received";
  receivedOn?: string;
  /** Carry forward: a saved party, or a typed name. */
  partyId?: string;
  toName?: string;
  place?: string;
  vehicle?: string;
  lines: { productId: string; qty: number }[];
  note?: string;
};

/**
 * Stock › Transfers › New (or Edit). `self`: our stock moved from one of our godowns to another; it leaves at once
 * and joins the other godown when received. `others` (Carry forward): stock carried to someone else, bag count only; it leaves
 * the count for good, with no bill and no money.
 */
export function TransferForm({
  kind,
  today,
  fromGodowns,
  allGodowns,
  products,
  stock,
  parties,
  vehicles,
  canSetReceived,
  initial,
}: {
  kind: "self" | "others";
  today: string;
  /** Godowns the signed-in person may send from. */
  fromGodowns: { id: string; name: string }[];
  /** Every godown, for where a self transfer goes. */
  allGodowns: { id: string; name: string }[];
  products: Product[];
  stock: { godownId: string; productId: string; qty: number }[];
  parties: SelectOption[];
  vehicles: string[];
  /** The owner may record a self transfer as already received, and change that on edit. */
  canSetReceived: boolean;
  initial?: TransferFormInitial;
}) {
  const id = useId();
  const toast = useToast();
  const router = useRouter();
  const editing = Boolean(initial);
  const [date, setDate] = useState(initial?.date ?? today);
  const [godownId, setGodownId] = useState(initial?.godownId ?? fromGodowns[0]?.id ?? "");
  const [to, setTo] = useState(initial?.to ?? "");
  const [received, setReceived] = useState(initial?.status === "received");
  const [receivedOn, setReceivedOn] = useState(initial?.receivedOn ?? initial?.date ?? today);
  const [custom, setCustom] = useState(Boolean(initial && !initial.partyId && initial.toName));
  const [partyId, setPartyId] = useState(initial?.partyId ?? "");
  const [toName, setToName] = useState(initial?.partyId ? "" : (initial?.toName ?? ""));
  const [place, setPlace] = useState(initial?.place ?? "");
  const [vehicle, setVehicle] = useState(initial?.vehicle ?? "");
  const [lines, setLines] = useState<Line[]>(() => (initial?.lines ?? []).map((l, i) => ({ key: i + 1, productId: l.productId, qty: String(l.qty) })));
  const [nextKey, setNextKey] = useState((initial?.lines.length ?? 0) + 1);
  const [note, setNote] = useState(initial?.note ?? "");
  const [saving, setSaving] = useState(false);

  // On an edit, what this record already took from its godown is still counted as there.
  const has = (productId: string) =>
    (stock.find((s) => s.godownId === godownId && s.productId === productId)?.qty ?? 0) +
    (initial && initial.godownId === godownId ? initial.lines.filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0) : 0);
  const inGodown = products.filter((p) => has(p.id) > 0);
  const unitOf = (pid: string) => {
    const unit = products.find((p) => p.id === pid)?.unit ?? "bag";
    return unitLabel[unit] ?? unit;
  };
  const filled = lines.filter((l) => l.productId && num(l.qty) > 0);
  const tooMuch = filled.find((l) => num(l.qty) > has(l.productId));
  const missing = !godownId
    ? "Choose the godown it leaves from."
    : kind === "self" && !to
      ? "Choose the godown it goes to."
      : kind === "self" && to === godownId
        ? "Choose two different godowns."
        : kind === "others" && !(custom ? toName.trim() : partyId)
          ? custom
            ? "Type who it is carried to."
            : "Choose who it is carried to."
          : filled.length === 0
            ? "Add at least one item with a quantity."
            : tooMuch
              ? `The godown has only ${formatNumber(has(tooMuch.productId))} ${unitOf(tooMuch.productId)} of ${products.find((p) => p.id === tooMuch.productId)?.name ?? "that item"}.`
              : null;
  const totalQty = filled.reduce((s, l) => s + num(l.qty), 0);

  function chooseGodown(next: string) {
    setGodownId(next);
    if (to === next) setTo("");
  }

  async function save() {
    if (missing || saving) return;
    setSaving(true);
    const items = filled.map((l) => ({ productId: l.productId, qty: num(l.qty) }));
    const result =
      kind === "self"
        ? await (initial ? updateTransferAction.bind(null, initial.id) : createTransferAction)({
            date,
            from: godownId,
            to,
            vehicle: vehicle.trim(),
            lines: items,
            note: note.trim() || undefined,
            status: canSetReceived ? (received ? "received" : "in_transit") : undefined,
            receivedOn: canSetReceived && received ? receivedOn : undefined,
          })
        : await (initial ? updateStockOutAction.bind(null, initial.id) : createStockOutAction)({
            date,
            godownId,
            partyId: custom ? undefined : partyId,
            toName: custom ? toName.trim() : "",
            place: place.trim() || undefined,
            vehicle: vehicle.trim() || undefined,
            lines: items,
            note: note.trim() || undefined,
          });
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast(
      editing
        ? "Transfer saved."
        : kind === "self"
          ? received
            ? "Transfer saved and received."
            : "Transfer saved. Mark it received when it reaches the godown."
          : "Carried forward: the bags are out of the godown. No bill, no money.",
    );
    router.push(kind === "self" ? "/stock/transfers" : "/stock/transfers?kind=others");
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
          <Field label="From godown" htmlFor={`${id}-from`}>
            <Select id={`${id}-from`} label="From godown" value={godownId} onChange={chooseGodown} options={fromGodowns.map((g) => ({ value: g.id, label: g.name }))} />
          </Field>
        </div>

        {kind === "self" ? (
          <>
            <Field label="To godown" htmlFor={`${id}-to`} hint="One of our own godowns">
              <Select
                id={`${id}-to`}
                label="To godown"
                placeholder="Choose the godown"
                value={to}
                onChange={setTo}
                options={allGodowns.filter((g) => g.id !== godownId).map((g) => ({ value: g.id, label: g.name }))}
              />
            </Field>
            {canSetReceived && (
              <div className="space-y-3">
                <Segmented
                  label="Status"
                  options={[
                    { value: "in_transit", label: "On the way" },
                    { value: "received", label: "Received" },
                  ]}
                  value={received ? "received" : "in_transit"}
                  onChange={(v) => setReceived(v === "received")}
                />
                {received && (
                  <Field label="Received on" htmlFor={`${id}-recv`}>
                    <DatePicker id={`${id}-recv`} label="Received on" value={receivedOn} onChange={setReceivedOn} />
                  </Field>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2">
            {custom ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Carried to" htmlFor={`${id}-name`} hint="Name of the person or shop">
                  <input id={`${id}-name`} className={inputClass} maxLength={80} placeholder="e.g. Sri Sai Traders" value={toName} onChange={(e) => setToName(e.target.value)} />
                </Field>
                <Field label="Place" htmlFor={`${id}-place`}>
                  <input id={`${id}-place`} className={inputClass} maxLength={60} value={place} onChange={(e) => setPlace(e.target.value)} />
                </Field>
              </div>
            ) : (
              <Field label="Carried to" htmlFor={`${id}-party`} hint="Search by name or mobile number">
                <Select id={`${id}-party`} label="Carried to" placeholder="Choose a party" value={partyId} onChange={setPartyId} options={parties} searchable />
              </Field>
            )}
            <div className="flex items-center justify-between px-0.5 text-[12px]">
              <span className="text-ink-tertiary">Bag count only: no bill, and their balance does not change.</span>
              <button type="button" onClick={() => setCustom((c) => !c)} className="cursor-pointer font-medium text-link hover:underline">
                {custom ? "← Pick from parties" : "Type a name instead →"}
              </button>
            </div>
          </div>
        )}

        <Field label={kind === "self" ? "Vehicle" : "Vehicle (optional)"} htmlFor={`${id}-vehicle`} hint="Pick one of ours or type the number">
          <input id={`${id}-vehicle`} list={`${id}-vehicles`} className={inputClass} maxLength={40} value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
          <datalist id={`${id}-vehicles`}>
            {vehicles.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </Field>
      </section>

      <section className="surface p-5">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Items</h2>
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
                className="mb-1.5 grid size-9 cursor-pointer place-items-center rounded-full text-ink-secondary hover:bg-hairline"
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
        <Field label="Note" htmlFor={`${id}-note`} hint={kind === "self" ? "Why it's moving, who sent it" : "Why it is carried forward"}>
          <textarea id={`${id}-note`} rows={3} className={cn(inputClass, "h-auto py-3 text-[16px]")} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </section>

      <SubmitBar
        label={editing ? "Save changes" : "Save transfer"}
        disabled={Boolean(missing) || saving}
        hint={missing}
        summary={{ label: kind === "self" ? "Moving" : "Carrying", value: `${formatNumber(totalQty)} in all` }}
        onSubmit={save}
      />
    </form>
  );
}
