"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addTaskAction, removeTaskAction, setTaskDoneAction } from "@/app/(app)/personal/activities/actions";
import { Checkbox } from "@/components/ui/checkbox";
import { inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { DailyTask } from "@/lib/data";
import { formatShortDate } from "@/lib/format";

const time = (iso?: string) => (iso ? new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "");
const iconButton = "grid size-8 shrink-0 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-card-subtle hover:text-danger disabled:opacity-40";

/** Today's open and done tasks out of the owner's list (the Tasks tab's count). */
export function taskCount(tasks: DailyTask[], today: string) {
  const mine = tasks.filter((t) => t.date === today);
  return { done: mine.filter((t) => t.done).length, total: mine.length };
}

/** The Tasks tab of Activities: the owner's own jobs for today, added, ticked and removed here; earlier days below. */
export function TasksPanel({ tasks, today, compact = false }: { tasks: DailyTask[]; today: string; compact?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [draft, setDraft] = useState("");
  // Ticks show at once; the server confirms (or the tick goes back with a message).
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();

  const todays = tasks.filter((t) => t.date === today);
  const earlier = tasks.filter((t) => t.date !== today).slice(0, compact ? 5 : 15);
  const isDone = (t: DailyTask) => optimistic[t.id] ?? t.done;
  const count = todays.filter(isDone).length;
  const total = todays.length;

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
      const r = await setTaskDoneAction(id, next);
      if (!r.ok) {
        setOptimistic((o) => ({ ...o, [id]: !next }));
        toast(r.problem, "error");
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-ink-secondary">
        Today&apos;s tasks ·{" "}
        <span className={count === total && total > 0 ? "font-medium text-good" : undefined}>{total === 0 ? "nothing added yet" : count === total ? "all done" : `${count} of ${total} done`}</span>
      </p>

      {total > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-hairline" aria-hidden>
          <div className="h-full rounded-full bg-good transition-[width] duration-300" style={{ width: `${(count / total) * 100}%` }} />
        </div>
      )}

      <ul className={cn("divide-y divide-hairline rounded-2xl border border-hairline bg-card", compact && "text-[14px]")}>
        {todays.map((t) => {
          const checked = isDone(t);
          return (
            <li key={t.id} className="flex items-center gap-3 px-3 py-2.5">
              <Checkbox checked={checked} onChange={(e) => tick(t.id, e.target.checked)} aria-label={t.text} />
              <span className={cn("min-w-0 flex-1", checked && "text-ink-tertiary line-through")}>
                {t.text}
                {checked && t.doneAt && <span className="ml-2 text-[12px] text-ink-tertiary no-underline">{time(t.doneAt)}</span>}
              </span>
              <button
                type="button"
                className={iconButton}
                aria-label={`Remove ${t.text}`}
                disabled={pending}
                onClick={() => {
                  if (window.confirm(`Remove “${t.text}”?`)) run(() => removeTaskAction(t.id));
                }}
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </li>
          );
        })}
        {total === 0 && <li className="px-3 py-4 text-center text-[13px] text-ink-secondary">Nothing for today yet. Add one below.</li>}
      </ul>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) run(() => addTaskAction(draft), () => setDraft(""));
        }}
      >
        <input className={cn(inputClass, "h-10 flex-1 text-[14px]")} value={draft} maxLength={200} onChange={(e) => setDraft(e.target.value)} placeholder="What do you want to get done today?" aria-label="New task" />
        <button type="submit" disabled={pending || !draft.trim()} className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-accent px-3 text-[14px] font-medium text-white disabled:opacity-50">
          <Plus size={16} aria-hidden /> Add
        </button>
      </form>

      {earlier.length > 0 && (
        <div className="pt-2">
          <p className="mb-2 text-[13px] font-medium text-ink-secondary">Earlier</p>
          <ul className="divide-y divide-hairline rounded-2xl border border-hairline bg-card text-[14px]">
            {earlier.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className={cn("min-w-0 flex-1", t.done ? "text-ink-tertiary line-through" : "text-ink")}>{t.text}</span>
                <span className={cn("shrink-0 text-[12px]", t.done ? "text-good" : "text-warning")}>
                  {formatShortDate(t.date)} · {t.done ? "Done" : "Not done"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
