"use client";

import { Plus, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { RolePicker, Step, UserAccessFields } from "@/components/people/user-access-fields";
import { Button } from "@/components/ui/button";
import { AffixInput, Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { Role } from "@/lib/data/types";
import { roleLabels } from "@/lib/labels";
import { typedMobile } from "@/lib/mobile";
import { createUserAction } from "./actions";

/** A title to suggest (only shown as a hint): what they're called if the owner leaves it empty. */
const titleHint = (role: Role | null) => (role === "owner" ? "Admin" : role ? roleLabels[role] : "e.g. Account manager");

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
  // Nothing is chosen at first: the details for a main work show once it is picked.
  const [role, setRole] = useState<Role | null>(null);
  const [designation, setDesignation] = useState("");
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
    setRole(null);
    setDesignation("");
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
    if (next === role) return;
    setRole(next);
    // A new main work starts from its usual screens.
    setAccessPaths(null);
    if (next === "owner" || next === "driver") setGodownIds([]);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!role) {
      setProblem("Pick their main work.");
      return;
    }
    setProblem(null);
    startTransition(async () => {
      // An empty title becomes the main work's name on the server.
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
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-[640px] overflow-y-auto rounded-2xl border border-hairline bg-card p-0 text-ink shadow-xl backdrop:bg-black/40"
      >
        <form onSubmit={submit} className="space-y-6 p-5 md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <UserPlus size={18} strokeWidth={2} aria-hidden />
              </span>
              <div>
                <h2 id={`${id}-title`} className="text-[18px] font-semibold tracking-[-0.3px] text-ink">
                  {label}
                </h2>
                <p className="text-[13px] text-ink-secondary">Starts with default sign-in code 000000</p>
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

          <Step n={1} title="About them">
          <div className="space-y-4">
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

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title (optional)" htmlFor={`${id}-desig`} hint="Only how you address them.">
              <input
                id={`${id}-desig`}
                className={inputClass}
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder={titleHint(role)}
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

          </div>
          </Step>

          <Step n={2} title="Main work" hint="This decides what they can open.">
            <RolePicker role={role} onChange={pickRole} />
          </Step>

          {role && (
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
            <Button type="submit" disabled={pending || !role || name.trim().length < 2 || mobile.length !== 10}>
              {pending ? "Adding…" : label}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
