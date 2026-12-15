"use client";

import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { ProductCategory } from "@/lib/data";
import { addCategoryAction, deleteCategoryAction, moveCategoryAction, renameCategoryAction, setCategoryShownAction } from "../actions";

type Result = { ok: boolean; problem?: string };

const iconButton = "grid size-9 shrink-0 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-card-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";

/** The categories in the order customers see them: add, rename, move up or down, show or hide, delete when empty. */
export function CategoriesManager({ categories }: { categories: ProductCategory[] }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  const run = (work: () => Promise<Result>, message: string, after?: () => void) =>
    start(async () => {
      const result = await work();
      if (!result.ok) {
        toast(result.problem ?? "Couldn't save the change", "error");
        return;
      }
      toast(message);
      after?.();
      router.refresh();
    });

  return (
    <div className="space-y-4">
      <SectionCard title="Add a category">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) run(() => addCategoryAction(name), `${name.trim()} added`, () => setName(""));
          }}
        >
          <label htmlFor={`${id}-name`} className="sr-only">
            New category
          </label>
          <input id={`${id}-name`} className={cn(inputClass, "sm:flex-1")} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Like Tiles or Sanitary" />
          <Button type="submit" icon={Plus} disabled={pending || !name.trim()}>
            Add category
          </Button>
        </form>
      </SectionCard>

      <SectionCard title={`Categories (${categories.length})`}>
        <p className="-mt-1 mb-2 text-[13px] text-ink-secondary">Customers see them in this order. A hidden category keeps all its products off their page.</p>
        {categories.length === 0 ? (
          <p className="py-2 text-[14px] text-ink-secondary">No categories yet.</p>
        ) : (
          <ol className="divide-y divide-hairline">
            {categories.map((c, i) => (
              <li key={c.name} className={cn("flex flex-wrap items-center gap-3 py-3", pending && "opacity-70")}>
                <span className="w-6 shrink-0 text-center text-[13px] tabular-nums text-ink-tertiary">{i + 1}</span>
                {editing === c.name ? (
                  <form
                    className="flex min-w-0 flex-1 items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(() => renameCategoryAction(c.name, newName), `Renamed to ${newName.trim()}`, () => setEditing(null));
                    }}
                  >
                    <label htmlFor={`${id}-rename`} className="sr-only">
                      New name for {c.label}
                    </label>
                    <input id={`${id}-rename`} className={cn(inputClass, "h-10 flex-1 text-[15px]")} value={newName} maxLength={40} onChange={(e) => setNewName(e.target.value)} autoFocus />
                    <button type="submit" className={iconButton} aria-label="Save name" disabled={pending || !newName.trim()}>
                      <Check size={17} aria-hidden />
                    </button>
                    <button type="button" className={iconButton} aria-label="Cancel" onClick={() => setEditing(null)}>
                      <X size={17} aria-hidden />
                    </button>
                  </form>
                ) : (
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold text-ink">{c.label}</span>
                      <Chip tone={c.shown ? "good" : "neutral"}>{c.shown ? "Shown" : "Hidden"}</Chip>
                    </p>
                    <Link href="/customer-app" className="text-[13px] text-ink-secondary hover:text-link">
                      {c.count} {c.count === 1 ? "product" : "products"}
                    </Link>
                  </div>
                )}
                {editing !== c.name && (
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button type="button" className={iconButton} aria-label={`Move ${c.label} up`} disabled={pending || i === 0} onClick={() => run(() => moveCategoryAction(c.name, -1), `${c.label} moved up`)}>
                      <ArrowUp size={17} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label={`Move ${c.label} down`}
                      disabled={pending || i === categories.length - 1}
                      onClick={() => run(() => moveCategoryAction(c.name, 1), `${c.label} moved down`)}
                    >
                      <ArrowDown size={17} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label={c.shown ? `Hide ${c.label} from customers` : `Show ${c.label} to customers`}
                      title={c.shown ? "Hide from customers" : "Show to customers"}
                      disabled={pending}
                      onClick={() => run(() => setCategoryShownAction(c.name, !c.shown), c.shown ? `${c.label} hidden from customers` : `${c.label} shown to customers`)}
                    >
                      {c.shown ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                    </button>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label={`Rename ${c.label}`}
                      title="Rename"
                      disabled={pending}
                      onClick={() => {
                        setEditing(c.name);
                        setNewName(c.label);
                      }}
                    >
                      <Pencil size={16} aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={cn(iconButton, "hover:text-danger")}
                      aria-label={`Delete ${c.label}`}
                      title={c.count > 0 ? "Move or delete its products first" : "Delete"}
                      disabled={pending}
                      onClick={() => {
                        if (window.confirm(`Delete the category ${c.label}?`)) run(() => deleteCategoryAction(c.name), `${c.label} deleted`);
                      }}
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </SectionCard>
    </div>
  );
}
