"use client";

import { useMemo } from "react";
import { ACCESS_MODULES, defaultPathsForRole } from "@/lib/access";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/data/types";
import { roleLabels } from "@/lib/labels";

const GROUPS = ["Sales", "Inventory", "Money", "Customers", "Team", "Insights & Private", "Settings"] as const;
const COMBINE_ROLES: Role[] = ["office", "field", "godown", "owner"];

/**
 * Shared editor for godown assignments and multi-role / per-screen access overrides, reused in both
 * Add User modal and the People › [id] StaffEditor.
 */
export function UserAccessFields({
  role,
  accessPaths,
  onChangeAccess,
  godowns = [],
  assignedGodownIds = [],
  onChangeGodowns,
}: {
  role: Role;
  /** Undefined/null = use the role's default screens; string[] = custom explicit allowlist. */
  accessPaths: string[] | null;
  onChangeAccess: (next: string[] | null) => void;
  godowns?: { id: string; name: string }[];
  assignedGodownIds?: string[];
  onChangeGodowns?: (ids: string[]) => void;
}) {
  const defaultPaths = useMemo(() => defaultPathsForRole(role), [role]);
  const isCustom = accessPaths !== null;
  const activeSet = useMemo(() => new Set(accessPaths ?? defaultPaths), [accessPaths, defaultPaths]);

  function toggleGodown(godownId: string) {
    if (!onChangeGodowns) return;
    if (assignedGodownIds.includes(godownId)) onChangeGodowns(assignedGodownIds.filter((id) => id !== godownId));
    else onChangeGodowns([...assignedGodownIds, godownId]);
  }

  function togglePath(path: string) {
    const current = new Set(accessPaths ?? defaultPaths);
    if (current.has(path)) current.delete(path);
    else current.add(path);
    onChangeAccess([...current]);
  }

  const hasMapping = activeSet.has("/people/mapping");

  function toggleMappingPermission() {
    togglePath("/people/mapping");
  }

  function toggleCombineRole(extraRole: Role) {
    const rolePaths = defaultPathsForRole(extraRole);
    const current = new Set(accessPaths ?? defaultPaths);
    const hasAll = rolePaths.length > 0 && rolePaths.every((p) => current.has(p));
    if (hasAll && extraRole !== role) {
      // Remove only paths unique to extraRole (keep primary role's defaults).
      const primary = new Set(defaultPaths);
      for (const p of rolePaths) {
        if (!primary.has(p)) current.delete(p);
      }
    } else {
      for (const p of rolePaths) current.add(p);
    }
    onChangeAccess([...current]);
  }

  const showGodowns = Boolean(
    onChangeGodowns &&
      godowns.length > 0 &&
      (role === "godown" || activeSet.has("/stock") || activeSet.has("/purchases") || assignedGodownIds.length > 0),
  );

  return (
    <div className="space-y-4">
      {showGodowns && (
        <div className="space-y-2">
          <p className="text-[13px] font-medium text-ink-secondary">Assigned godowns (sees only these godowns when assigned)</p>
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
                    "cursor-pointer rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
                    selected ? "border-accent bg-accent-soft text-accent" : "border-hairline bg-card text-ink-secondary hover:text-ink",
                  )}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-hairline bg-card-subtle/60 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-medium text-ink">Sub-dealer mapping permission</p>
            <p className="text-[12px] text-ink-tertiary">Not enabled by default — allocate only to employees who manage sub-dealer parties</p>
          </div>
          <button
            type="button"
            onClick={toggleMappingPermission}
            aria-pressed={hasMapping}
            className={cn(
              "cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors",
              hasMapping ? "border-good/50 bg-good-soft text-good" : "border-hairline bg-card text-ink-secondary hover:text-ink",
            )}
          >
            {hasMapping ? "✓ Sub-dealer mapping enabled" : "+ Grant sub-dealer mapping"}
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-medium text-ink-secondary">Multi-role &amp; screen access</p>
            <p className="text-[12px] text-ink-tertiary">Combine multiple roles or pick exact screens for this person</p>
          </div>
          <div className="inline-flex rounded-full border border-hairline bg-card-subtle p-0.5 text-[12px]">
            <button
              type="button"
              onClick={() => onChangeAccess(null)}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 font-medium transition-colors",
                !isCustom ? "bg-card text-ink shadow-xs" : "text-ink-secondary hover:text-ink",
              )}
            >
              Role default ({defaultPaths.length})
            </button>
            <button
              type="button"
              onClick={() => onChangeAccess(accessPaths ?? defaultPaths)}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 font-medium transition-colors",
                isCustom ? "bg-card text-accent shadow-xs" : "text-ink-secondary hover:text-ink",
              )}
            >
              Multiple / custom ({activeSet.size})
            </button>
          </div>
        </div>

        {/* One-tap combine multiple roles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[12px] text-ink-secondary">Combine access from:</span>
          {COMBINE_ROLES.map((r) => {
            const rolePaths = defaultPathsForRole(r);
            const included = rolePaths.length > 0 && rolePaths.every((p) => activeSet.has(p));
            return (
              <button
                key={r}
                type="button"
                onClick={() => toggleCombineRole(r)}
                aria-pressed={included}
                className={cn(
                  "cursor-pointer rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors",
                  included
                    ? "border-accent/50 bg-accent-soft text-accent"
                    : "border-hairline bg-card text-ink-secondary hover:border-ink-tertiary hover:text-ink",
                )}
              >
                {included ? "✓ " : "+ "}
                {r === "owner" ? "All admin screens" : roleLabels[r]}
              </button>
            );
          })}
        </div>

        {isCustom ? (
          <div className="space-y-3 rounded-xl border border-hairline bg-card-subtle/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-ink-secondary">
                Selected <span className="font-semibold text-ink">{activeSet.size}</span> of {ACCESS_MODULES.length} screens
              </span>
              <div className="flex gap-3">
                <button type="button" onClick={() => onChangeAccess(ACCESS_MODULES.map((m) => m.path))} className="cursor-pointer font-medium text-link hover:underline">
                  Select all
                </button>
                <button type="button" onClick={() => onChangeAccess(defaultPaths)} className="cursor-pointer font-medium text-link hover:underline">
                  Reset to {roleLabels[role]}
                </button>
                <button type="button" onClick={() => onChangeAccess([])} className="cursor-pointer font-medium text-ink-secondary hover:underline">
                  Clear
                </button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {GROUPS.map((group) => {
                const items = ACCESS_MODULES.filter((m) => m.group === group);
                return (
                  <div key={group} className="space-y-1.5 rounded-lg border border-hairline bg-card p-2.5">
                    <p className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-tertiary">{group}</p>
                    <div className="space-y-1">
                      {items.map((m) => {
                        const checked = activeSet.has(m.path);
                        return (
                          <label key={m.path} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-[13px] hover:bg-card-subtle">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePath(m.path)}
                              className="size-3.5 rounded border-divider text-accent focus:ring-accent"
                            />
                            <span className={checked ? "font-medium text-ink" : "text-ink-secondary"}>{m.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="rounded-xl bg-card-subtle px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-secondary">
            Using <span className="font-medium text-ink">{roleLabels[role]}</span> defaults ({defaultPaths.length} screens). Click{" "}
            <span className="font-medium text-ink">Multiple / custom</span> or tap any role chip above to add multiple access.
          </p>
        )}
      </div>
    </div>
  );
}
