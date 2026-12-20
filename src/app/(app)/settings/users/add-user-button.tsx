"use client";

import { Plus, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { UserAccessFields } from "@/components/people/user-access-fields";
import { Button } from "@/components/ui/button";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/filters";
import { useToast } from "@/components/ui/toast";
import type { Role } from "@/lib/data/types";
import { roleLabels } from "@/lib/labels";
import { typedMobile } from "@/lib/mobile";
import { createUserAction } from "./actions";

const roleChoices: { value: Role; label: string; defaultDesignation: string }[] = [
  { value: "office", label: roleLabels.office, defaultDesignation: "Office staff" },
  { value: "field", label: roleLabels.field, defaultDesignation: "Sales & collection" },
  { value: "godown", label: roleLabels.godown, defaultDesignation: "Godown in-charge" },
  { value: "driver", label: roleLabels.driver, defaultDesignation: "Driver" },
  { value: "labour", label: `${roleLabels.labour} (no sign-in)`, defaultDesignation: "Labour" },
  { value: "owner", label: "Admin (full access)", defaultDesignation: "Admin" },
];

const defaultDesignationFor = (role: Role) => roleChoices.find((r) => r.value === role)?.defaultDesignation ?? "Staff";

/** Shared Add user / Add person button + modal dialog for Settings › Users & roles and Records › People. */
export function AddUserButton({
  label = "Add user",
  godowns = [],
}: {
  label?: string;
  godowns?: { id: string; name: string }[];
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("office");
  const [designation, setDesignation] = useState(defaultDesignationFor("office"));
  const [customDesignation, setCustomDesignation] = useState(false);
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [godownIds, setGodownIds] = useState<string[]>([]);
  const [accessPaths, setAccessPaths] = useState<string[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  function reset() {
    setName("");
    setRole("office");
    setDesignation(defaultDesignationFor("office"));
    setCustomDesignation(false);
    setMobile("");
    setEmail("");
    setGodownIds([]);
    setAccessPaths(null);
    setProblem(null);
  }

  function close() {
    setOpen(false);
    reset();
  }

  function pickRole(next: Role) {
    setRole(next);
    if (!customDesignation) {
      setDesignation(defaultDesignationFor(next));
    }
    if (next !== "godown") setGodownIds([]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setProblem(null);
    startTransition(async () => {
      const res = await createUserAction({ name, role, designation, mobile, email, godownIds, accessPaths });
      if (!res.ok) {
        setProblem(res.problem);
        return;
      }
      toast(`${res.user.fullName} added`);
      close();
      router.refresh();
    });
  }

  return (
    <>
      <Button type="button" icon={Plus} onClick={() => setOpen(true)}>
        {label}
      </Button>

      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
        aria-labelledby={`${id}-title`}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-[580px] overflow-y-auto rounded-2xl border border-hairline bg-card p-0 text-ink shadow-xl backdrop:bg-black/40"
      >
        <form onSubmit={submit} className="space-y-4 p-5 md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <UserPlus size={18} strokeWidth={2} aria-hidden />
              </span>
              <div>
                <h2 id={`${id}-title`} className="text-[18px] font-semibold tracking-[-0.3px] text-ink">
                  {label}
                </h2>
                <p className="text-[13px] text-ink-secondary">{role === "labour" ? "Labour is kept on the staff list and never signs in" : "Starts with default sign-in code 000000"}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="grid size-8 cursor-pointer place-items-center rounded-full text-ink-tertiary hover:bg-card-subtle hover:text-ink"
            >
              <X size={18} aria-hidden />
            </button>
          </div>

          <Field label="Full name" htmlFor={`${id}-name`}>
            <input
              id={`${id}-name`}
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ravi Kumar"
              maxLength={60}
              autoCapitalize="words"
              autoFocus
            />
          </Field>

          <FilterChips<Role>
            label="Role"
            value={role}
            onChange={pickRole}
            options={roleChoices.map((r) => ({ value: r.value, label: r.label }))}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Designation" htmlFor={`${id}-desig`}>
              <input
                id={`${id}-desig`}
                className={inputClass}
                value={designation}
                onChange={(e) => {
                  setDesignation(e.target.value);
                  setCustomDesignation(true);
                }}
                placeholder="e.g. Retail manager"
                maxLength={40}
                autoCapitalize="words"
              />
            </Field>
            <Field label="Mobile number" htmlFor={`${id}-mobile`}>
              <AffixInput
                id={`${id}-mobile`}
                prefix="+91"
                inputMode="numeric"
                autoComplete="off"
                placeholder="10-digit number"
                value={mobile}
                onChange={(e) => setMobile(typedMobile(e.target.value))}
              />
            </Field>
          </div>

          <Field label="Email (optional)" htmlFor={`${id}-email`}>
            <input
              id={`${id}-email`}
              type="email"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              maxLength={100}
            />
          </Field>

          {role !== "labour" && (
            <UserAccessFields
              role={role}
              accessPaths={accessPaths}
              onChangeAccess={setAccessPaths}
              godowns={godowns}
              assignedGodownIds={godownIds}
              onChangeGodowns={setGodownIds}
            />
          )}

          {problem && (
            <p role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-[13px] font-medium text-danger">
              {problem}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="plain" onClick={close} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || name.trim().length < 2 || mobile.length !== 10}>
              {pending ? "Adding…" : label}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
