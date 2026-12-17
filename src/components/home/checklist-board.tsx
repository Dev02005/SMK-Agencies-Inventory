"use client";

import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addActivityAction, moveActivityAction, removeActivityAction, renameActivityAction, setActivityDoneAction } from "@/app/(app)/personal/activities/actions";
import { Checkbox } from "@/components/ui/checkbox";
import { inputClass } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { Cadence, ChecklistView, DailyTask } from "@/lib/data";
import { TasksPanel, taskCount } from "./tasks-panel";

const labels: Record<Cadence, string> = { daily: "Daily", monthly: "Monthly", quarterly: "Quarterly" };
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Today, 15 Dec" · "December 2026" · "Oct – Dec 2026": what a tick counts for. */
function periodLabel(cadence: Cadence, period: string) {
  if (cadence === "daily") return `Today, ${Number(period.slice(8, 10))} ${months[Number(period.slice(5, 7)) - 1]}`;
  if (cadence === "monthly") return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${period}-01T00:00:00Z`));
  const q = Number(period.slice(-1));
  return `${months[(q - 1) * 3]} – ${months[(q - 1) * 3 + 2]} ${period.slice(0, 4)}`;
}

const time = (iso?: string) => (iso ? new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "");
const iconButton = "grid size-8 shrink-0 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-card-subtle hover:text-ink disabled:opacity-40";

/**
 * The owner's own checklist: Daily, Monthly and Quarterly, each item ticked for this day, month or quarter (ticks start
 * fresh with the next one). Edit list adds, renames, moves and deletes items. With `tasks`, a Tasks tab joins them: the
 * owner's own one-off jobs for today.
 */
export function ChecklistBoard({
  lists,
  tasks,
  today = "",
  initial = "daily",
  compact = false,
}: {
  lists: ChecklistView[];
  tasks?: DailyTask[];
  today?: string;
  initial?: Cadence | "tasks";
  compact?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [cadence, setCadence] = useState<Cadence | "tasks">(tasks || initial !== "tasks" ? initial : "daily");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; text: string } | null>(null);
  // Ticks show at once; the server confirms (or the tick goes back with a message).
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();

  const list = lists.find((l) => l.cadence === cadence) ?? lists[0];
  const tasksTab = tasks ? taskCount(tasks, today) : null;
  const isDone = (i: ChecklistView["items"][number]) => optimistic[i.id] ?? i.done;
  const doneCount = (l: ChecklistView) => l.items.filter(isDone).length;

  const run = (work: () => Promise<{ ok: boolean; problem?: string }>, after?: () => void) =>
    start(async () => {
      const r = await work();
      if (!r.ok) toast(r.problem ?? "Couldn't save that", "error");
      else after?.();
      router.refresh();
    });

  function tick(id: string, next: boolean) {
    setOptimistic((o) => ({ ...o, [id]: next }));
    start(async () => {
      const r = await setActivityDoneAction(id, next);
      if (!r.ok) {
        setOptimistic((o) => ({ ...o, [id]: !next }));
        toast(r.problem, "error");
      }
      router.refresh();
    });
  }

  if (!list) return null;
  const total = list.items.length;
  const count = doneCount(list);

  const tabs = (
    <Segmented<Cadence | "tasks">
      label="Activities"
      value={cadence}
      onChange={(c) => {
        setCadence(c);
        setRenaming(null);
        setEditing(false);
      }}
      options={[
        ...lists.map((l) => ({ value: l.cadence, label: `${labels[l.cadence]} ${doneCount(l)}/${l.items.length}` })),
        ...(tasksTab && tasks ? [{ value: "tasks" as const, label: `Tasks ${tasksTab.done}/${tasksTab.total}` }] : []),
      ]}
    />
  );

  if (cadence === "tasks" && tasks)
    return (
      <div className="space-y-3">
        {tabs}
        <TasksPanel tasks={tasks} today={today} compact={compact} />
      </div>
    );

  return (
    <div className="space-y-3">
      {tabs}

      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] text-ink-secondary">
          {periodLabel(list.cadence, list.period)} · <span className={count === total && total > 0 ? "font-medium text-good" : undefined}>{total === 0 ? "nothing in this list" : count === total ? "all done" : `${count} of ${total} done`}</span>
        </p>
        <button
          type="button"
          onClick={() => {
            setEditing((e) => !e);
            setRenaming(null);
          }}
          className="shrink-0 text-[13px] font-medium text-link hover:underline"
        >
          {editing ? "Done editing" : "Edit list"}
        </button>
      </div>

      {total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-hairline" aria-hidden>
          <div className="h-full rounded-full bg-good transition-[width] duration-300" style={{ width: `${(count / total) * 100}%` }} />
        </div>
      )}

      <ul className={cn("divide-y divide-hairline rounded-2xl border border-hairline bg-card", compact && "text-[14px]")}>
        {list.items.map((item, n) => {
          const checked = isDone(item);
          if (editing && renaming?.id === item.id)
            return (
              <li key={item.id} className="flex items-center gap-2 px-3 py-2">
                <input
                  className={cn(inputClass, "h-9 flex-1 text-[14px]")}
                  value={renaming.text}
                  maxLength={80}
                  autoFocus
                  aria-label="Activity"
                  onChange={(e) => setRenaming({ id: item.id, text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") run(() => renameActivityAction(item.id, renaming.text), () => setRenaming(null));
                    if (e.key === "Escape") setRenaming(null);
                  }}
                />
                <button type="button" className={iconButton} aria-label="Save" disabled={pending || !renaming.text.trim()} onClick={() => run(() => renameActivityAction(item.id, renaming.text), () => setRenaming(null))}>
                  <Check size={16} aria-hidden />
                </button>
                <button type="button" className={iconButton} aria-label="Cancel" onClick={() => setRenaming(null)}>
                  <X size={16} aria-hidden />
                </button>
              </li>
            );
          return (
            <li key={item.id} className="flex items-center gap-3 px-3 py-2.5">
              {editing ? (
                <span className="w-5 shrink-0 text-center text-[12px] tabular-nums text-ink-tertiary">{n + 1}</span>
              ) : (
                <Checkbox checked={checked} onChange={(e) => tick(item.id, e.target.checked)} aria-label={item.text} />
              )}
              <span className={cn("min-w-0 flex-1", !editing && checked && "text-ink-tertiary line-through")}>
                {item.text}
                {!editing && checked && item.doneAt && list.cadence === "daily" && <span className="ml-2 text-[12px] text-ink-tertiary no-underline">{time(item.doneAt)}</span>}
              </span>
              {editing && (
                <span className="flex shrink-0 items-center">
                  <button type="button" className={iconButton} aria-label={`Move ${item.text} up`} disabled={pending || n === 0} onClick={() => run(() => moveActivityAction(item.id, -1))}>
                    <ArrowUp size={15} aria-hidden />
                  </button>
                  <button type="button" className={iconButton} aria-label={`Move ${item.text} down`} disabled={pending || n === total - 1} onClick={() => run(() => moveActivityAction(item.id, 1))}>
                    <ArrowDown size={15} aria-hidden />
                  </button>
                  <button type="button" className={iconButton} aria-label={`Rename ${item.text}`} onClick={() => setRenaming({ id: item.id, text: item.text })}>
                    <Pencil size={14} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={cn(iconButton, "hover:text-danger")}
                    aria-label={`Delete ${item.text}`}
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm(`Delete “${item.text}” from the ${labels[list.cadence].toLowerCase()} list?`)) run(() => removeActivityAction(item.id));
                    }}
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </span>
              )}
            </li>
          );
        })}
        {total === 0 && <li className="px-3 py-4 text-center text-[13px] text-ink-secondary">Nothing here yet. Add one below.</li>}
      </ul>

      {editing && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) run(() => addActivityAction(list.cadence, draft), () => setDraft(""));
          }}
        >
          <input className={cn(inputClass, "h-10 flex-1 text-[14px]")} value={draft} maxLength={80} onChange={(e) => setDraft(e.target.value)} placeholder={`New ${labels[list.cadence].toLowerCase()} activity`} aria-label={`New ${labels[list.cadence].toLowerCase()} activity`} />
          <button type="submit" disabled={pending || !draft.trim()} className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-accent px-3 text-[14px] font-medium text-white disabled:opacity-50">
            <Plus size={16} aria-hidden /> Add
          </button>
        </form>
      )}
    </div>
  );
}
