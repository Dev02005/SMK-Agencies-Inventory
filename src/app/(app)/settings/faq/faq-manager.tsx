"use client";

import { ArrowDown, ArrowUp, ChevronDown, HelpCircle, Plus, RotateCcw, Save, Search, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { FAQ_CATEGORIES, type FaqItem } from "@/lib/faq-about-types";
import { resetFaqsAction, saveFaqsAction } from "./actions";

export function FaqManager({ initialItems, canEdit }: { initialItems: FaqItem[]; canEdit: boolean }) {
  const toast = useToast();
  const [items, setItems] = useState<FaqItem[]>(initialItems);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");
  const [openIds, setOpenIds] = useState<string[]>(initialItems.slice(0, 2).map((x) => x.id));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const [adding, setAdding] = useState(false);
  const [draftQ, setDraftQ] = useState("");
  const [draftA, setDraftA] = useState("");
  const [draftCat, setDraftCat] = useState<string>(FAQ_CATEGORIES[0]);
  const [draftPortal, setDraftPortal] = useState(true);

  const [pending, startTransition] = useTransition();

  const categories = [...new Set([...FAQ_CATEGORIES, ...items.map((x) => x.category)])];
  const q = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (filterCat !== "all" && item.category !== filterCat) return false;
    if (!q) return true;
    return `${item.question} ${item.answer} ${item.category}`.toLowerCase().includes(q);
  });

  function toggleOpen(id: string) {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function persist(next: FaqItem[], successText: string) {
    startTransition(async () => {
      const res = await saveFaqsAction(next);
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setItems(res.items);
      setDirty(false);
      toast(successText);
    });
  }

  function handleAdd() {
    const question = draftQ.trim();
    const answer = draftA.trim();
    if (!question || !answer) {
      toast("Please enter both a question and an answer.", "error");
      return;
    }
    const created: FaqItem = {
      id: `faq-${Date.now().toString(36)}`,
      question,
      answer,
      category: draftCat.trim() || FAQ_CATEGORIES[0],
      shownInPortal: draftPortal,
    };
    const next = [...items, created];
    setItems(next);
    setOpenIds((prev) => [...prev, created.id]);
    setDraftQ("");
    setDraftA("");
    setDraftCat(FAQ_CATEGORIES[0]);
    setDraftPortal(true);
    setAdding(false);
    persist(next, "FAQ added and saved");
  }

  function updateItem(id: string, patch: Partial<FaqItem>) {
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    setDirty(true);
  }

  function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setItems(next);
    setDirty(true);
  }

  function removeItem(id: string) {
    const next = items.filter((x) => x.id !== id);
    setItems(next);
    if (editingId === id) setEditingId(null);
    persist(next, "FAQ removed");
  }

  function handleReset() {
    startTransition(async () => {
      const res = await resetFaqsAction();
      if (!res.ok) {
        toast(res.problem, "error");
        return;
      }
      setItems(res.items);
      setDirty(false);
      setEditingId(null);
      toast("Restored default FAQs");
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-tertiary" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions or answers..."
            aria-label="Search FAQs"
            className={`${inputClass} pl-9 pr-9`}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-ink-secondary hover:bg-black/[0.06]"
            >
              <X size={14} aria-hidden />
            </button>
          )}
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {dirty && (
              <Button type="button" onClick={() => persist(items, "FAQ changes saved")} disabled={pending} icon={Save}>
                {pending ? "Saving…" : "Save changes"}
              </Button>
            )}
            <Button
              type="button"
              variant={adding ? "secondary" : "primary"}
              onClick={() => setAdding((v) => !v)}
              disabled={pending}
              icon={adding ? X : Plus}
            >
              {adding ? "Cancel" : "Add FAQ"}
            </Button>
          </div>
        )}
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="FAQ categories">
        <button
          type="button"
          onClick={() => setFilterCat("all")}
          className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
            filterCat === "all" ? "bg-accent-soft text-accent" : "border border-hairline bg-card text-ink-secondary hover:text-ink"
          }`}
        >
          All ({items.length})
        </button>
        {categories.map((cat) => {
          const count = items.filter((x) => x.category === cat).length;
          if (count === 0 && filterCat !== cat) return null;
          const active = filterCat === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(active ? "all" : cat)}
              className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                active ? "bg-accent-soft text-accent" : "border border-hairline bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Add new FAQ form */}
      {canEdit && adding && (
        <SectionCard title="New FAQ">
          <div className="space-y-3.5">
            <p className="text-[13px] text-ink-secondary">Questions marked visible appear in the Customer App › Account tab.</p>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Topic / Category" htmlFor="new-faq-cat">
                <select id="new-faq-cat" value={draftCat} onChange={(e) => setDraftCat(e.target.value)} className={inputClass}>
                  {FAQ_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-[14px] text-ink">
                  <input
                    type="checkbox"
                    checked={draftPortal}
                    onChange={(e) => setDraftPortal(e.target.checked)}
                    className="size-4 accent-accent"
                  />
                  Show in Customer App
                </label>
              </div>
            </div>
            <Field label="Question" htmlFor="new-faq-q">
              <input
                id="new-faq-q"
                value={draftQ}
                onChange={(e) => setDraftQ(e.target.value)}
                placeholder="e.g. How do I check my pending balance?"
                className={inputClass}
              />
            </Field>
            <Field label="Answer" htmlFor="new-faq-a">
              <textarea
                id="new-faq-a"
                rows={3}
                value={draftA}
                onChange={(e) => setDraftA(e.target.value)}
                placeholder="Write a clear, helpful answer for customers and staff..."
                className={`${inputClass} h-auto py-2.5`}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setAdding(false)} disabled={pending}>
                Cancel
              </Button>
              <Button type="button" onClick={handleAdd} disabled={pending}>
                {pending ? "Saving…" : "Save FAQ"}
              </Button>
            </div>
          </div>
        </SectionCard>
      )}

      {/* FAQ list */}
      {filtered.length === 0 ? (
        <div className="surface px-5 py-10 text-center">
          <HelpCircle size={24} className="mx-auto text-ink-tertiary" aria-hidden />
          <p className="mt-2 text-[15px] font-medium text-ink">No matching FAQs</p>
          <p className="mt-0.5 text-[13px] text-ink-secondary">
            {q || filterCat !== "all" ? "Try clearing your search or category filter." : "Add your first FAQ to help customers and staff."}
          </p>
        </div>
      ) : (
        <ul className="surface divide-y divide-hairline overflow-hidden">
          {filtered.map((item) => {
            const globalIndex = items.findIndex((x) => x.id === item.id);
            const isOpen = openIds.includes(item.id);
            const isEditing = canEdit && editingId === item.id;
            return (
              <li key={item.id} className="p-4 sm:px-5">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Category" htmlFor={`edit-cat-${item.id}`}>
                        <select
                          id={`edit-cat-${item.id}`}
                          value={item.category}
                          onChange={(e) => updateItem(item.id, { category: e.target.value })}
                          className={inputClass}
                        >
                          {categories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <div className="flex items-end pb-2">
                        <label className="flex cursor-pointer items-center gap-2 text-[13.5px] text-ink">
                          <input
                            type="checkbox"
                            checked={item.shownInPortal}
                            onChange={(e) => updateItem(item.id, { shownInPortal: e.target.checked })}
                            className="size-4 accent-accent"
                          />
                          Show in Customer App
                        </label>
                      </div>
                    </div>
                    <Field label="Question" htmlFor={`edit-q-${item.id}`}>
                      <input
                        id={`edit-q-${item.id}`}
                        value={item.question}
                        onChange={(e) => updateItem(item.id, { question: e.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Answer" htmlFor={`edit-a-${item.id}`}>
                      <textarea
                        id={`edit-a-${item.id}`}
                        rows={3}
                        value={item.answer}
                        onChange={(e) => updateItem(item.id, { answer: e.target.value })}
                        className={`${inputClass} h-auto py-2.5`}
                      />
                    </Field>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        disabled={pending}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-danger hover:bg-danger-soft"
                      >
                        <Trash2 size={14} aria-hidden />
                        Delete
                      </button>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setEditingId(null)}
                          disabled={pending}
                        >
                          Done editing
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setEditingId(null);
                            persist(items, "FAQ saved");
                          }}
                          disabled={pending}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleOpen(item.id)}
                        aria-expanded={isOpen}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <ChevronDown
                          size={17}
                          className={`mt-1 shrink-0 text-ink-tertiary transition-transform ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                              {item.category}
                            </span>
                            {canEdit && !item.shownInPortal && (
                              <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
                                Hidden from Customer App
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[15px] font-semibold text-ink">{item.question}</p>
                        </div>
                      </button>

                      {canEdit && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveItem(globalIndex, -1)}
                            disabled={globalIndex <= 0 || pending}
                            aria-label="Move FAQ up"
                            className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-black/[0.05] disabled:opacity-35"
                          >
                            <ArrowUp size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(globalIndex, 1)}
                            disabled={globalIndex === -1 || globalIndex >= items.length - 1 || pending}
                            aria-label="Move FAQ down"
                            className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-black/[0.05] disabled:opacity-35"
                          >
                            <ArrowDown size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              if (!isOpen) toggleOpen(item.id);
                            }}
                            className="rounded-lg px-2.5 py-1 text-[12.5px] font-medium text-accent hover:bg-accent-soft"
                          >
                            Edit
                          </button>
                        </div>
                      )}
                    </div>

                    {isOpen && (
                      <p className="mt-2.5 whitespace-pre-line pl-7 text-[14px] leading-relaxed text-ink-secondary">
                        {item.answer}
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={pending}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink"
          >
            <RotateCcw size={14} aria-hidden />
            Restore default FAQs
          </button>
          {dirty && (
            <Button type="button" onClick={() => persist(items, "FAQ changes saved")} disabled={pending} icon={Save}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
