"use client";

import { ListChecks, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { formatShortDate, formatTime } from "@/lib/format";
import type { DailyTask } from "@/lib/data";
import { addMyDailyTaskAction, removeMyDailyTaskAction, setMyDailyTaskDoneAction } from "./actions";

export function DailyActivityBoard({ mine, today }: { mine: DailyTask[]; today: string }) {
  const todayTasks = mine.filter((t) => t.date === today);
  const earlier = mine.filter((t) => t.date !== today).slice(0, 15);

  return (
    <div className="space-y-4">
      <AddTask />

      <SectionCard title="Today's tasks" icon={ListChecks}>
        {todayTasks.length === 0 ? (
          <p className="text-[14px] text-ink-secondary">Nothing added for today yet.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {todayTasks.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
          </ul>
        )}
      </SectionCard>

      {earlier.length > 0 && (
        <SectionCard title="Earlier">
          <ul className="divide-y divide-hairline">
            {earlier.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                <span className="min-w-0 flex-1">
                  <span className={t.done ? "block text-ink-tertiary line-through" : "block text-ink"}>{t.text}</span>
                  <span className="text-[12px] text-ink-secondary">{formatShortDate(t.date)}</span>
                </span>
                {t.done ? <Chip tone="good">Done</Chip> : <Chip tone="warning">Open</Chip>}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}

function AddTask() {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);

  async function add() {
    if (pending || !text.trim()) return;
    setPending(true);
    const result = await addMyDailyTaskAction(text);
    setPending(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    setText("");
    router.refresh();
  }

  return (
    <SectionCard title="Add a task">
      <form
        className="flex items-center gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          id={`${id}-text`}
          className={inputClass}
          placeholder="What do you want to get done today?"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" disabled={pending || !text.trim()} className="shrink-0 gap-1.5">
          <Plus size={17} strokeWidth={2} aria-hidden />
          Add
        </Button>
      </form>
    </SectionCard>
  );
}

function TaskRow({ task }: { task: DailyTask }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    const result = await setMyDailyTaskDoneAction(task.id, !task.done);
    setPending(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    router.refresh();
  }

  async function remove() {
    setPending(true);
    const result = await removeMyDailyTaskAction(task.id);
    setPending(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    router.refresh();
  }

  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <label className="flex min-w-0 flex-1 items-center gap-3">
        <input
          type="checkbox"
          checked={task.done}
          onChange={toggle}
          disabled={pending}
          className="size-5 shrink-0 rounded border-divider text-accent focus:ring-accent/25"
        />
        <span className="min-w-0">
          <span className={task.done ? "block text-[15px] text-ink-tertiary line-through" : "block text-[15px] text-ink"}>{task.text}</span>
          {task.done && task.doneAt && <span className="block text-[12px] text-ink-secondary">Done at {formatTime(task.doneAt)}</span>}
        </span>
      </label>
      <Button size="sm" variant="plain" onClick={remove} disabled={pending} aria-label={`Remove task: ${task.text}`}>
        Remove
      </Button>
    </li>
  );
}
