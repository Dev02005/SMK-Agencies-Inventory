"use client";

import { Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/filters";
import { Segmented } from "@/components/ui/segmented";
import { SubmitBar } from "@/components/ui/submit-bar";
import { useToast } from "@/components/ui/toast";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { usePartyTypes } from "@/components/party-types";
import { isBuyer, partyKindLabel } from "@/lib/party-kinds";
import type { Party } from "@/lib/data/types";
import { createArea, createParty, createPartyType, createRegion, editParty } from "../actions";

/**
 * New party, or (with `initial`) a party's details changed; a supplier keeps its kind. The party types come from the
 * saved list (Settings › Lists); the owner and office can add a new one here with "New type".
 */
export function PartyForm({
  staff,
  initial,
  canAddTypes = false,
  regions = [],
}: {
  staff: { id: string; name: string }[];
  initial?: Party;
  canAddTypes?: boolean;
  /** Saved regions, each with its areas (Settings › Lists); the party is placed in one region and one of its areas. */
  regions?: { name: string; areas: string[] }[];
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const partyTypes = usePartyTypes();
  const [kind, setKind] = useState<string>(initial?.kind ?? partyTypes[0]?.value ?? "customer");
  const [newType, setNewType] = useState<string | null>(null);
  const [addingType, startAddingType] = useTransition();
  const [name, setName] = useState(initial?.name ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [region, setRegion] = useState(initial?.region && regions.some((r) => r.name === initial.region) ? initial.region : "");
  const areas = regions.find((r) => r.name === region)?.areas ?? [];
  const [placing, startPlacing] = useTransition();

  /** Adds a region or an area typed in the list's search box, then picks it. */
  function addPlace(kind: "region" | "area", typed: string) {
    if (!typed.trim() || placing) return;
    startPlacing(async () => {
      const result = kind === "region" ? await createRegion(typed) : await createArea(region, typed);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast(result.added ? `${result.name} added` : `${result.name} is already there`);
      if (kind === "region") {
        setRegion(result.name);
        setPlace("");
      } else setPlace(result.name);
      router.refresh();
    });
  }
  const [mobile, setMobile] = useState(initial?.mobile ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [gstin, setGstin] = useState(initial?.gstin ?? "");
  const [creditLimit, setCreditLimit] = useState(initial?.creditLimit != null ? String(initial.creditLimit) : "");
  const [opening, setOpening] = useState(initial?.openingBalance ? String(Math.abs(initial.openingBalance)) : "");
  const [openingSide, setOpeningSide] = useState<"dr" | "cr">((initial?.openingBalance ?? 0) < 0 ? "cr" : "dr");
  const [assignedTo, setAssignedTo] = useState(initial?.assignedTo ?? "");
  // A supplier stays a supplier.
  const kindFixed = initial?.kind === "company" || initial?.kind === "lorry_owner";
  const [remarks, setRemarks] = useState("");

  const sellsToThem = isBuyer(kind);
  // The saved types, the party's own type if it has left the list, then Supplier.
  const kindOptions = [
    ...partyTypes,
    ...(initial && isBuyer(initial.kind) && !partyTypes.some((t) => t.value === initial.kind) ? [{ value: initial.kind, label: partyKindLabel(initial.kind) }] : []),
    { value: "company", label: "Supplier" },
  ];

  function addType() {
    const typed = newType?.trim() ?? "";
    if (!typed || addingType) return;
    startAddingType(async () => {
      const result = await createPartyType(typed);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast(result.added ? `${result.name} added to party types` : `${result.name} is already a party type`);
      const picked = partyTypes.find((t) => t.label.toLowerCase() === result.name.toLowerCase());
      setKind(picked?.value ?? result.name);
      setNewType(null);
      router.refresh();
    });
  }
  const mobileError = mobile && !/^\d{10}$/.test(mobile) ? "Enter a 10-digit mobile number." : null;
  const gstinError = gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(gstin) ? "This doesn't look like a GSTIN." : null;
  const missing = !name.trim()
    ? "Enter the party name."
    : sellsToThem && !creditLimit
      ? "Set a credit limit (0 for cash only)."
      : mobileError || gstinError;

  function save() {
    if (missing || pending) return;
    const amount = parseFloat(opening) || 0;
    startTransition(async () => {
      const input = {
        kind,
        name,
        place,
        region,
        mobile,
        email,
        gstin,
        creditLimit: sellsToThem ? parseFloat(creditLimit) || 0 : null,
        openingBalance: openingSide === "dr" ? amount : -amount,
        assignedTo,
      };
      const result = initial ? await editParty(initial.id, input) : await createParty(input);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast(initial ? `${name.trim()} updated` : `${name.trim()} added`);
      router.refresh();
      router.push(`/parties/${result.id}`);
    });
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
        {!kindFixed && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] font-medium text-ink">Party type</p>
              {canAddTypes && (
                <Link href="/settings/lists" className="inline-flex items-center gap-1 text-[13px] font-medium text-link hover:underline">
                  <Settings2 size={14} aria-hidden />
                  Manage types
                </Link>
              )}
            </div>
            <FilterChips
              label="Party type"
              value={kind}
              onChange={setKind}
              options={kindOptions.some((o) => o.value === kind) ? kindOptions : [...kindOptions, { value: kind, label: partyKindLabel(kind) }]}
            />
            {canAddTypes &&
              (newType === null ? (
                <button type="button" onClick={() => setNewType("")} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-hairline px-4 text-[14px] text-ink-secondary hover:text-ink">
                  <Plus size={15} aria-hidden />
                  New type
                </button>
              ) : (
                <div className="flex gap-2">
                  <label htmlFor={`${id}-type`} className="sr-only">
                    New party type
                  </label>
                  <input
                    id={`${id}-type`}
                    autoFocus
                    className={inputClass}
                    value={newType}
                    maxLength={30}
                    placeholder="Like Plumber or Engineer"
                    autoCapitalize="words"
                    onChange={(e) => setNewType(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addType();
                      } else if (e.key === "Escape") setNewType(null);
                    }}
                  />
                  <Button type="button" onClick={addType} disabled={!newType.trim() || addingType}>
                    {addingType ? "Adding…" : "Add"}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setNewType(null)}>
                    Cancel
                  </Button>
                </div>
              ))}
          </div>
        )}
        <Field label="Party name" htmlFor={`${id}-name`}>
          <input id={`${id}-name`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Region" htmlFor={`${id}-region`} hint={regions.length ? undefined : "Add regions and their areas in Settings › Lists"}>
            <Select
              id={`${id}-region`}
              label="Region"
              value={region}
              onChange={(next) => {
                setRegion(next);
                // The area belongs to the region: keep it only if the new region has it.
                if (!(regions.find((r) => r.name === next)?.areas ?? []).some((a) => a.toLowerCase() === place.toLowerCase())) setPlace(next ? "" : place);
              }}
              options={[{ value: "", label: "No region" }, ...regions.map((r) => ({ value: r.name, label: r.name, hint: `${r.areas.length} areas` }))]}
              searchable
              action={canAddTypes ? { label: "Add region", onPick: (typed) => addPlace("region", typed) } : undefined}
            />
          </Field>
          <Field label={region ? `Area in ${region}` : "Village / town"} htmlFor={`${id}-place`}>
            {region ? (
              <Select
                id={`${id}-place`}
                label={`Area in ${region}`}
                value={place}
                onChange={setPlace}
                options={[
                  ...areas.map((a) => ({ value: a, label: a })),
                  ...(place && !areas.some((a) => a === place) ? [{ value: place, label: place, hint: "Not in this region's list" }] : []),
                ]}
                placeholder="Choose the area…"
                searchable
                action={canAddTypes ? { label: `Add area to ${region}`, onPick: (typed) => addPlace("area", typed) } : undefined}
              />
            ) : (
              <input id={`${id}-place`} className={inputClass} value={place} onChange={(e) => setPlace(e.target.value)} />
            )}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mobile number" htmlFor={`${id}-mobile`} error={mobileError} hint="Used for calls and WhatsApp reminders">
            <AffixInput
              id={`${id}-mobile`}
              prefix="+91"
              inputMode="numeric"
              maxLength={10}
              className="pl-14"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
            />
          </Field>
          <Field label="Email" htmlFor={`${id}-email`}>
            <input id={`${id}-email`} type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
        <Field label="GSTIN" htmlFor={`${id}-gstin`} error={gstinError}>
          <input
            id={`${id}-gstin`}
            className={cn(inputClass, "uppercase")}
            maxLength={15}
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase().trim())}
          />
        </Field>
      </section>

      <section className="surface space-y-4 p-5">
        {sellsToThem && (
          <Field label="Credit limit" htmlFor={`${id}-limit`} hint="Sales above this need the owner's approval">
            <AffixInput id={`${id}-limit`} prefix="₹" inputMode="decimal" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
          </Field>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_140px] items-end gap-3">
          <Field label="Opening balance" htmlFor={`${id}-opening`}>
            <AffixInput id={`${id}-opening`} prefix="₹" inputMode="decimal" placeholder="0" value={opening} onChange={(e) => setOpening(e.target.value)} />
          </Field>
          <Segmented
            label="Opening balance side"
            value={openingSide}
            onChange={setOpeningSide}
            className="mb-1"
            options={[
              { value: "dr", label: "Dr" },
              { value: "cr", label: "Cr" },
            ]}
          />
        </div>
        <p className="-mt-2 text-[13px] text-ink-secondary">Dr = they owe us. Cr = we owe them.</p>
        {sellsToThem && (
          <Field label="Staff in charge" htmlFor={`${id}-staff`}>
            <Select
              id={`${id}-staff`}
              label="Staff in charge"
              value={assignedTo}
              onChange={setAssignedTo}
              options={[{ value: "", label: "Office (no staff member)" }, ...staff.map((s) => ({ value: s.id, label: s.name }))]}
            />
          </Field>
        )}
        <Field label="Remarks" htmlFor={`${id}-remarks`}>
          <textarea id={`${id}-remarks`} rows={3} className={cn(inputClass, "h-auto py-3")} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </Field>
      </section>

      <SubmitBar label={pending ? "Saving…" : initial ? "Save changes" : "Save party"} disabled={Boolean(missing) || pending} hint={missing} onSubmit={save} />
    </form>
  );
}
