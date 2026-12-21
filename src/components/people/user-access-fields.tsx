"use client";

import { Briefcase, Check, ChevronDown, Crown, Landmark, ShieldCheck, Store, Truck, Users, Warehouse } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ACCESS_MODULES, defaultPathsForRole } from "@/lib/access";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/data/types";
import { roleLabels } from "@/lib/labels";

const GROUPS = ["Sales", "Inventory", "Money", "Customers", "Team", "Insights & Private", "Settings"] as const;

/** The main work a person does: it decides their screens. Their title is only how they're addressed. */
export const ROLE_CHOICES: { value: Role; label: string; says: string; icon: typeof Briefcase }[] = [
  { value: "office", label: roleLabels.office, says: "Bills, receipts, expenses, banks and reports", icon: Briefcase },
  { value: "field", label: roleLabels.field, says: "Sells, takes orders, collects cash from customers", icon: Users },
  { value: "godown", label: roleLabels.godown, says: "Godown sales, purchases and stock of their godowns", icon: Warehouse },
  { value: "driver", label: roleLabels.driver, says: "Drives our lorry or van", icon: Truck },
  { value: "owner", label: "Admin (full access)", says: "Sees and changes everything", icon: Crown },
];

/** Step: what this person mainly does, as cards that say what each one opens. */
export function RolePicker({ role, onChange }: { role: Role | null; onChange: (role: Role) => void }) {
  return (
    <div role="radiogroup" aria-label="Main work" className="grid gap-2 sm:grid-cols-2">
      {ROLE_CHOICES.map((r) => {
        const on = role === r.value;
        const Icon = r.icon;
        return (
          <button
            key={r.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(r.value)}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors",
              on ? "border-accent bg-accent-soft" : "border-hairline bg-card hover:border-ink-tertiary",
            )}
          >
            <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl", on ? "bg-accent text-white" : "bg-card-subtle text-ink-secondary")}>
              <Icon size={16} strokeWidth={2} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className={cn("block text-[14.5px] font-semibold", on ? "text-accent" : "text-ink")}>{r.label}</span>
              <span className="block text-[12.5px] leading-snug text-ink-secondary">{r.says}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A titled part of the form, numbered so the order reads at a glance. */
export function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline gap-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-semibold text-white">{n}</span>
        <div>
          <h3 className="text-[15.5px] font-semibold text-ink">{title}</h3>
          {hint && <p className="text-[12.5px] text-ink-secondary">{hint}</p>}
        </div>
      </div>
      <div className="pl-0 sm:pl-8">{children}</div>
    </section>
  );
}

/** A yes/no line for one extra responsibility, with what it means. */
function Toggle({ on, onChange, icon: Icon, label, says }: { on: boolean; onChange: () => void; icon: typeof Briefcase; label: string; says: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onChange}
      className={cn(
        "flex w-full cursor-pointer items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors",
        on ? "border-good/50 bg-good-soft/60" : "border-hairline bg-card hover:border-ink-tertiary",
      )}
    >
      <Icon size={18} strokeWidth={1.9} className={on ? "text-good" : "text-ink-tertiary"} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium text-ink">{label}</span>
        <span className="block text-[12.5px] text-ink-secondary">{says}</span>
      </span>
      <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-good" : "bg-hairline")} aria-hidden>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow-xs transition-[left]", on ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );
}

/**
 * What a person looks after and which screens they open, shown only for what applies: godowns once they handle stock,
 * purchases or godown sales; a vehicle for a driver; sub-dealer mapping once they open Parties; banks once they open
 * Receipts. The full list of screens stays folded until asked for. Shared by Add person and People › Edit.
 */
export function UserAccessFields({
  role,
  accessPaths,
  onChangeAccess,
  godowns = [],
  assignedGodownIds = [],
  onChangeGodowns,
  vehicle,
  firstStep = 3,
}: {
  role: Role;
  /** Undefined/null = use the role's default screens; string[] = custom explicit allowlist. */
  accessPaths: string[] | null;
  onChangeAccess: (next: string[] | null) => void;
  godowns?: { id: string; name: string }[];
  assignedGodownIds?: string[];
  onChangeGodowns?: (ids: string[]) => void;
  /** The vehicle picker, for a driver (only where vehicles are known). */
  vehicle?: ReactNode;
  /** The number of the first step shown here. */
  firstStep?: number;
}) {
  const defaultPaths = useMemo(() => defaultPathsForRole(role), [role]);
  const isCustom = accessPaths !== null;
  const active = useMemo(() => new Set(accessPaths ?? defaultPaths), [accessPaths, defaultPaths]);
  const [showScreens, setShowScreens] = useState(false);
  const admin = role === "owner";

  function setPath(path: string, on: boolean) {
    const next = new Set(accessPaths ?? defaultPaths);
    if (on) next.add(path);
    else next.delete(path);
    onChangeAccess([...next]);
  }

  function toggleGodown(godownId: string) {
    if (!onChangeGodowns) return;
    onChangeGodowns(assignedGodownIds.includes(godownId) ? assignedGodownIds.filter((id) => id !== godownId) : [...assignedGodownIds, godownId]);
  }

  // Each detail shows only when it applies to what they can open.
  const handlesGodowns = !admin && onChangeGodowns && godowns.length > 0 && (role === "godown" || active.has("/stock") || active.has("/purchases") || active.has("/sales"));
  const opensParties = active.has("/parties");
  const opensReceipts = active.has("/money");
  const details = Boolean(handlesGodowns || vehicle || (!admin && (opensParties || opensReceipts)));

  const screenNames = ACCESS_MODULES.filter((m) => active.has(m.path)).map((m) => m.label);

  return (
    <div className="space-y-6">
      {admin ? (
        <p className="flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-[13.5px] text-ink">
          <ShieldCheck size={17} className="shrink-0 text-accent" aria-hidden />
          An admin sees and changes everything, approves expenses and handles the banks. Nothing more to choose.
        </p>
      ) : (
        details && (
          <Step n={firstStep} title="What they look after" hint="Only what applies to their work.">
            <div className="space-y-4">
              {vehicle}

              {handlesGodowns && (
                <div className="space-y-2">
                  <p className="text-[13.5px] font-medium text-ink">Which godowns?</p>
                  <div className="flex flex-wrap gap-2">
                    {godowns.map((g) => {
                      const selected = assignedGodownIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => toggleGodown(g.id)}
                          aria-pressed={selected}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                            selected ? "border-accent bg-accent-soft text-accent" : "border-hairline bg-card text-ink-secondary hover:text-ink",
                          )}
                        >
                          {selected && <Check size={13} strokeWidth={2.5} aria-hidden />}
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[12.5px] text-ink-secondary">
                    {assignedGodownIds.length === 0
                      ? "None picked: they see every godown."
                      : `They see only ${assignedGodownIds.length === 1 ? "this godown" : `these ${assignedGodownIds.length} godowns`}.`}
                  </p>
                </div>
              )}

              {opensReceipts && (
                <Toggle
                  on={active.has("/money/banks")}
                  onChange={() => setPath("/money/banks", !active.has("/money/banks"))}
                  icon={Landmark}
                  label="Handles banks"
                  says={active.has("/money/banks") ? "Records bank receipts and payments." : "Records cash only; banks stay with the admin."}
                />
              )}

              {opensParties && (
                <Toggle
                  on={active.has("/people/mapping")}
                  onChange={() => setPath("/people/mapping", !active.has("/people/mapping"))}
                  icon={Store}
                  label="Manages sub-dealers"
                  says="Allots sub-dealer parties to themselves (sub-dealer mapping)."
                />
              )}
            </div>
          </Step>
        )
      )}

      {!admin && (
        <Step n={details ? firstStep + 1 : firstStep} title="Screens they open" hint={isCustom ? "Changed for this person." : `The usual for ${roleLabels[role]}.`}>
          <div className="rounded-2xl border border-hairline bg-card-subtle/60">
            <button
              type="button"
              onClick={() => setShowScreens((s) => !s)}
              aria-expanded={showScreens}
              className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-ink">
                  {active.size} {active.size === 1 ? "screen" : "screens"}
                </span>
                <span className="block truncate text-[12.5px] text-ink-secondary">{screenNames.join(", ") || "None"}</span>
              </span>
              <span className="shrink-0 text-[13px] font-medium text-link">{showScreens ? "Done" : "Change screens"}</span>
              <ChevronDown size={16} className={cn("shrink-0 text-ink-tertiary transition-transform", showScreens && "rotate-180")} aria-hidden />
            </button>

            {showScreens && (
              <div className="space-y-3 border-t border-hairline p-3.5">
                <div className="flex flex-wrap items-center justify-end gap-3 text-[12.5px]">
                  {isCustom && (
                    <button type="button" onClick={() => onChangeAccess(null)} className="cursor-pointer font-medium text-link hover:underline">
                      Back to the usual for {roleLabels[role]}
                    </button>
                  )}
                  <button type="button" onClick={() => onChangeAccess([])} className="cursor-pointer font-medium text-ink-secondary hover:underline">
                    Clear all
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {GROUPS.map((group) => {
                    const items = ACCESS_MODULES.filter((m) => m.group === group);
                    if (items.length === 0) return null;
                    return (
                      <div key={group} className="space-y-1 rounded-xl border border-hairline bg-card p-2.5">
                        <p className="px-1 text-[11.5px] font-semibold uppercase tracking-wide text-ink-tertiary">{group}</p>
                        {items.map((m) => {
                          const checked = active.has(m.path);
                          return (
                            <label key={m.path} title={m.hint} className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-[13px] hover:bg-card-subtle">
                              <input type="checkbox" checked={checked} onChange={() => setPath(m.path, !checked)} className="size-3.5 rounded border-divider text-accent focus:ring-accent" />
                              <span className={checked ? "font-medium text-ink" : "text-ink-secondary"}>{m.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Step>
      )}
    </div>
  );
}
