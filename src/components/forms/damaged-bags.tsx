"use client";

import { PackageX, X } from "lucide-react";
import { useId, useState } from "react";
import { filledLines, toNumber, type ItemLine } from "@/components/forms/item-lines";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import type { DamagedBags } from "@/lib/damaged-bags";
import type { Product } from "@/lib/data/types";
import { confirmRemove } from "@/lib/confirm";

/** What has been typed: torn and clotted per cement item. */
export type DamagedDraft = Record<string, { torn: string; clotted: string }>;

const whole = (v: string) => v.replace(/\D/g, "").slice(0, 6);

/** The draft as saved: only cement items still on the purchase, only rows with some damage. */
export function damagedFromDraft(draft: DamagedDraft, lines: ItemLine[]): DamagedBags {
  const onIt = new Set(filledLines(lines).map((l) => l.productId));
  return Object.entries(draft)
    .filter(([productId]) => onIt.has(productId))
    .map(([productId, d]) => ({ productId, torn: toNumber(d.torn), clotted: toNumber(d.clotted) }))
    .filter((d) => d.torn > 0 || d.clotted > 0);
}

/** A problem to show before saving (more damaged than came), or null. */
export function damagedProblem(draft: DamagedDraft, lines: ItemLine[], products: Product[]): string | null {
  for (const d of damagedFromDraft(draft, lines)) {
    const came = filledLines(lines)
      .filter((l) => l.productId === d.productId)
      .reduce((s, l) => s + toNumber(l.qty), 0);
    if (d.torn + d.clotted > came) return `${products.find((p) => p.id === d.productId)?.name ?? "An item"}: more damaged bags than the ${came} that came.`;
  }
  return null;
}

/**
 * Optional on a godown or lorry purchase: how many bags came torn and how many clotted, for each cement item on it.
 * Closed until "Add damaged bags" is tapped; removing it clears what was typed.
 */
export function DamagedBagsInput({
  lines,
  products,
  value,
  onChange,
}: {
  lines: ItemLine[];
  products: Product[];
  value: DamagedDraft;
  onChange: (next: DamagedDraft) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(() => Object.keys(value).length > 0);
  // Cement (bag) items on the purchase, each once.
  const bagItems = [...new Set(filledLines(lines).map((l) => l.productId))]
    .map((productId) => products.find((p) => p.id === productId))
    .filter((p): p is Product => Boolean(p && p.unit === "bag"));
  if (bagItems.length === 0) return null;

  const set = (productId: string, field: "torn" | "clotted", v: string) =>
    onChange({ ...value, [productId]: { torn: value[productId]?.torn ?? "", clotted: value[productId]?.clotted ?? "", [field]: whole(v) } });

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-dashed border-divider px-4 text-[14px] font-medium text-ink-secondary hover:border-ink-tertiary hover:text-ink"
      >
        <PackageX size={17} strokeWidth={1.9} aria-hidden />
        Add damaged bags (optional)
      </button>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-hairline bg-card-subtle p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-warning-soft text-warning">
          <PackageX size={17} strokeWidth={1.9} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold text-ink">Damaged bags</h3>
          <p className="text-[13px] text-ink-secondary">Optional. How many came torn, and how many clotted (set hard). In a godown they are kept apart as damaged stock.</p>
        </div>
        <button
          type="button"
          aria-label="Remove damaged bags"
          onClick={() => {
            if (!confirmRemove("the damaged bags")) return;
            onChange({});
            setOpen(false);
          }}
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-ink-secondary hover:bg-card hover:text-ink"
        >
          <X size={16} strokeWidth={2} aria-hidden />
        </button>
      </div>
      <div className="mt-3 space-y-3">
        {bagItems.map((p) => {
          const came = filledLines(lines)
            .filter((l) => l.productId === p.id)
            .reduce((s, l) => s + toNumber(l.qty), 0);
          const d = value[p.id] ?? { torn: "", clotted: "" };
          const over = toNumber(d.torn) + toNumber(d.clotted) > came;
          return (
            <div key={p.id} className="grid gap-2 sm:grid-cols-[1fr_120px_120px] sm:items-end">
              <p className="text-[15px] text-ink sm:pb-2.5">
                <span className="font-medium">{p.name}</span>
                <span className="text-ink-secondary"> · {came} bags came</span>
              </p>
              {(["torn", "clotted"] as const).map((field) => (
                <label key={field} className="block text-[13px] text-ink-secondary" htmlFor={`${id}-${p.id}-${field}`}>
                  {field === "torn" ? "Torn" : "Clotted"}
                  <input
                    id={`${id}-${p.id}-${field}`}
                    inputMode="numeric"
                    placeholder="0"
                    className={cn(inputClass, "mt-1 h-10 bg-card text-[15px] tabular-nums", over && "border-danger focus:border-danger")}
                    value={d[field]}
                    onChange={(e) => set(p.id, field, e.target.value)}
                  />
                </label>
              ))}
              {over && <p className="text-[13px] text-danger sm:col-span-3">More damaged bags than the {came} that came.</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
