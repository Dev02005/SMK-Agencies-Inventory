"use client";

import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { ExpenseHeadItem } from "@/lib/data";
import { createExpenseHeadAction, deleteExpenseHeadAction, renameExpenseHeadAction } from "./actions";
import { confirmRemove } from "@/lib/confirm";

export function ExpenseHeadsManager({ initial }: { initial: ExpenseHeadItem[] }) {
  const inputId = useId();
  const router = useRouter();
  const toast = useToast();

  const [heads, setHeads] = useState<ExpenseHeadItem[]>(initial);
  const [newLabel, setNewLabel] = useState("");
  const [editingValue, setEditingValue] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [pending, startTransition] = useTransition();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newLabel.trim()) return;
    startTransition(async () => {
      const res = await createExpenseHeadAction(newLabel);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      const created: ExpenseHeadItem = { ...res.item, count: 0 };
      setHeads((prev) => {
        const otherAt = prev.findIndex((h) => h.value === "other");
        return otherAt >= 0 ? [...prev.slice(0, otherAt), created, ...prev.slice(otherAt)] : [...prev, created];
      });
      setNewLabel("");
      toast(`Added "${created.label}"`);
      router.refresh();
    });
  }

  function handleSaveRename(value: string) {
    if (!editLabel.trim()) return;
    startTransition(async () => {
      const res = await renameExpenseHeadAction(value, editLabel);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setHeads((prev) => prev.map((h) => (h.value === value ? { ...h, label: res.item.label } : h)));
      setEditingValue(null);
      toast(`Renamed to "${res.item.label}"`);
      router.refresh();
    });
  }

  function handleDelete(item: ExpenseHeadItem) {
    if (!confirmRemove(`the expense head "${item.label}"`, true)) return;
    startTransition(async () => {
      const res = await deleteExpenseHeadAction(item.value);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setHeads((prev) => prev.filter((h) => h.value !== item.value));
      toast(`Removed "${item.label}"`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <SectionCard title="Add expense head">
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2.5">
          <label htmlFor={inputId} className="sr-only">
            Expense head name
          </label>
          <input
            id={inputId}
            className={`${inputClass} min-w-0 flex-1`}
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            maxLength={40}
            placeholder="Like Tea & snacks, Weighbridge, Godown maintenance"
          />
          <Button type="submit" icon={Plus} disabled={pending || newLabel.trim().length < 2}>
            Add head
          </Button>
        </form>
        <p className="mt-2 text-[13px] text-ink-secondary">
          New heads appear at once in Money › Expenses. Unused heads can be deleted; &ldquo;Other&rdquo; always stays.
        </p>
      </SectionCard>

      <SectionCard title={`Saved heads (${heads.length})`}>
        <ul className="divide-y divide-hairline">
          {heads.map((h) => {
            const isEditing = editingValue === h.value;
            const inUse = (h.count ?? 0) > 0;
            const locked = h.value === "other" || inUse;
            return (
              <li key={h.value} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                {isEditing ? (
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      className={`${inputClass} h-9 flex-1`}
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      maxLength={40}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSaveRename(h.value);
                        } else if (e.key === "Escape") {
                          setEditingValue(null);
                        }
                      }}
                    />
                    <Button type="button" size="sm" icon={Check} disabled={pending} onClick={() => handleSaveRename(h.value)}>
                      Save
                    </Button>
                    <Button type="button" size="sm" variant="ghost" icon={X} onClick={() => setEditingValue(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <span className="text-[15px] font-medium text-ink">{h.label}</span>
                      {inUse && (
                        <Chip>
                          {h.count} {h.count === 1 ? "entry" : "entries"}
                        </Chip>
                      )}
                      {h.value === "other" && <Chip tone="neutral">Default fallback</Chip>}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        icon={Pencil}
                        disabled={pending}
                        aria-label={`Rename ${h.label}`}
                        onClick={() => {
                          setEditingValue(h.value);
                          setEditLabel(h.label);
                        }}
                      >
                        Rename
                      </Button>
                      {!locked && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          icon={Trash2}
                          disabled={pending}
                          aria-label={`Delete ${h.label}`}
                          className="text-danger hover:bg-danger-soft"
                          onClick={() => handleDelete(h)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </SectionCard>
    </div>
  );
}
