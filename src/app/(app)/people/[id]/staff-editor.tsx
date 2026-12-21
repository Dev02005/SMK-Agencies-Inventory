"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { RolePicker, Step, UserAccessFields } from "@/components/people/user-access-fields";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { defaultPathsForRole, hasMappingPermission } from "@/lib/access";
import type { Role } from "@/lib/data/types";
import { roleLabels } from "@/lib/labels";
import { typedMobile } from "@/lib/mobile";
import { updateStaff } from "./actions";

export type VehicleOption = { id: string; label: string; hint?: string };
export type GodownOption = { id: string; name: string };

/**
 * The owner's card on a person's profile: view & edit name, role, mobile, email, designation,
 * vehicle (drivers), assigned godowns, and per-user screen access overrides.
 */
export function StaffEditor({
  person,
  vehicles,
  godowns = [],
}: {
  person: {
    id: string;
    name: string;
    role: Role;
    mobile: string;
    email?: string;
    designation: string;
    vehicleId?: string;
    vehicleLabel?: string;
    godownIds?: string[];
    accessPaths?: string[];
    editable?: boolean;
  };
  /** Our own lorries and vans, with who drives each now (drivers only). */
  vehicles: VehicleOption[];
  godowns?: GodownOption[];
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(person.name);
  const [role, setRole] = useState<Role>(person.role);
  const [mobile, setMobile] = useState(person.mobile);
  const [email, setEmail] = useState(person.email ?? "");
  const [designation, setDesignation] = useState(person.designation);
  const [vehicleId, setVehicleId] = useState(person.vehicleId ?? "");
  const [godownIds, setGodownIds] = useState<string[]>(person.godownIds ?? []);
  const [accessPaths, setAccessPaths] = useState<string[] | null>(person.accessPaths ?? null);
  const [problem, setProblem] = useState<string>();
  const [pending, startTransition] = useTransition();

  const missing =
    name.trim().length < 2
      ? "Enter the name."
      : mobile.length !== 10
        ? "Enter the 10-digit mobile number."
        : designation.trim().length < 2
          ? "Enter their title, like Account manager."
          : undefined;

  function reset() {
    setName(person.name);
    setRole(person.role);
    setMobile(person.mobile);
    setEmail(person.email ?? "");
    setDesignation(person.designation);
    setVehicleId(person.vehicleId ?? "");
    setGodownIds(person.godownIds ?? []);
    setAccessPaths(person.accessPaths ?? null);
    setProblem(undefined);
  }

  function save() {
    if (missing || pending) return;
    startTransition(async () => {
      const result = await updateStaff(person.id, {
        name,
        role,
        mobile,
        email,
        designation,
        vehicleId: role === "driver" ? vehicleId : undefined,
        godownIds,
        accessPaths,
      });
      if (!result.ok) {
        setProblem(result.problem);
        return;
      }
      toast(`${name.trim()} updated.`);
      setEditing(false);
      router.refresh();
    });
  }

  const assignedGodownNames = godowns
    .filter((g) => (person.godownIds ?? []).includes(g.id))
    .map((g) => g.name)
    .join(", ");

  const accessSummary = person.accessPaths
    ? `Custom (${person.accessPaths.length} screens)`
    : `Role default (${defaultPathsForRole(person.role).length} screens)`;

  if (!editing) {
    return (
      <SectionCard
        title="Details, role & access"
        action={
          person.editable !== false ? (
            <Button variant="secondary" onClick={() => (reset(), setEditing(true))} className="gap-1.5">
              <Pencil size={16} strokeWidth={1.9} aria-hidden />
              Edit role &amp; access
            </Button>
          ) : undefined
        }
      >
        <dl className="grid gap-x-8 gap-y-2.5 text-[15px] sm:grid-cols-2">
          <Row label="Name" value={person.name} />
          <Row label="Role" value={roleLabels[person.role]} />
          <Row label="Mobile" value={person.mobile ? `+91 ${person.mobile}` : "Not set"} warn={person.mobile.length !== 10} />
          <Row label="Email" value={person.email || "Not set"} />
          <Row label="Title" value={person.designation} />
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-secondary">Screen access</dt>
            <dd>
              <Chip tone={person.accessPaths ? "accent" : "neutral"}>{accessSummary}</Chip>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-secondary">Sub-dealer mapping</dt>
            <dd>
              <Chip tone={hasMappingPermission(person) ? "good" : "neutral"}>
                {hasMappingPermission(person) ? "Enabled" : "Not allocated"}
              </Chip>
            </dd>
          </div>
          {person.role === "driver" && <Row label="Vehicle" value={person.vehicleLabel ?? "Not assigned"} warn={!person.vehicleLabel} />}
          {(person.role === "godown" || (person.godownIds?.length ?? 0) > 0) && (
            <Row label="Godowns" value={assignedGodownNames || "All godowns"} />
          )}
        </dl>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Edit details, role & access">
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Step n={1} title="About them">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor={`${id}-name`}>
            <input id={`${id}-name`} className={inputClass} maxLength={60} value={name} onChange={(e) => (setName(e.target.value), setProblem(undefined))} autoFocus />
          </Field>
          <Field label="Mobile number" htmlFor={`${id}-mobile`} hint="Also what they sign in with">
            <AffixInput
              id={`${id}-mobile`}
              prefix="+91"
              inputMode="numeric"
              autoComplete="off"
              value={mobile}
              onChange={(e) => (setMobile(typedMobile(e.target.value)), setProblem(undefined))}
            />
          </Field>
          <Field label="Title" htmlFor={`${id}-designation`} hint="Only how you address them. It doesn't change what they can open.">
            <input id={`${id}-designation`} className={inputClass} maxLength={40} placeholder="e.g. Account manager" value={designation} onChange={(e) => (setDesignation(e.target.value), setProblem(undefined))} />
          </Field>
          <Field label="Email (optional)" htmlFor={`${id}-email`}>
            <input id={`${id}-email`} type="email" className={inputClass} maxLength={100} value={email} onChange={(e) => (setEmail(e.target.value), setProblem(undefined))} />
          </Field>
        </div>
        </Step>

        <Step n={2} title="Main work" hint="This decides what they can open.">
          <RolePicker
            role={role}
            onChange={(next) => {
              if (next !== role) {
                setRole(next);
                // A new main work starts from its usual screens; details that no longer apply are cleared.
                setAccessPaths(null);
                if (next !== "driver") setVehicleId("");
                if (next === "owner" || next === "driver") setGodownIds([]);
              }
              setProblem(undefined);
            }}
          />
        </Step>

        <UserAccessFields
          role={role}
          vehicle={
            role === "driver" ? (
              <Field label="Which vehicle?" htmlFor={`${id}-vehicle`} hint="Sales fill in this driver when this vehicle is chosen">
                <Select
                  id={`${id}-vehicle`}
                  label="Vehicle"
                  placeholder="Not assigned"
                  value={vehicleId}
                  onChange={(next) => (setVehicleId(next), setProblem(undefined))}
                  options={[{ value: "", label: "Not assigned" }, ...vehicles.map((v) => ({ value: v.id, label: v.label, hint: v.hint }))]}
                />
              </Field>
            ) : undefined
          }
          accessPaths={accessPaths}
          onChangeAccess={(next) => {
            setAccessPaths(next);
            setProblem(undefined);
          }}
          godowns={godowns}
          assignedGodownIds={godownIds}
          onChangeGodowns={(ids) => {
            setGodownIds(ids);
            setProblem(undefined);
          }}
        />

        {(problem || missing) && <p className="text-[13px] text-danger">{problem ?? missing}</p>}
        <div className="flex items-center gap-4">
          <Button type="submit" disabled={Boolean(missing) || pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
          <Button variant="plain" disabled={pending} onClick={() => (reset(), setEditing(false))}>
            Cancel
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

function Row({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className={warn ? "text-warning" : "text-ink"}>{value}</dd>
    </div>
  );
}
