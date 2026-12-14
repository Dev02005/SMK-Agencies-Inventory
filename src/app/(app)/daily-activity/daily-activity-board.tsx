"use client";

import { ListChecks, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { inputClass } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { formatShortDate, formatTime } from "@/lib/format";
import type { DailyTask } from "@/lib/data";
import { addDailyTaskAction, removeDailyTaskAction, setDailyTaskDoneAction } from "./actions";

export function DailyActivityBoard({
  mine,
  isOwner,
  all,
  staff,
  today,
}: {
  mine: DailyTask[];
  isOwner: boolean;
  all: DailyTask[];
  staff: { id: string; name: string }[];
  today: string;
}) {
  const todayTasks = mine.filter((t) => t.date === today);
  const earlier = mine.filter((t) => t.date !== today).slice(0, 15);

  return (
    <div className="space-y-4">
      {isOwner && <AssignTask staff={staff} />}

      <SectionCard title="Today's tasks" icon={ListChecks}>
        {todayTasks.length === 0 ? (
          <p className="text-[14px] text-ink-secondary">Nothing assigned for today.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {todayTasks.map((t) => (
              <MyTaskRow key={t.id} task={t} />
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

      {isOwner && (
        <SectionCard title="Everyone's tasks">
          {all.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">No tasks assigned yet.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {all.map((t) => (
                <OwnerTaskRow key={t.id} task={t} staff={staff} />
              ))}
            </ul>
          )}
        </SectionCard>
      )}
    </div>
  );
}

function AssignTask({ staff }: { staff: { id: string; name: string }[] }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [profileId, setProfileId] = useState("");
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);

  async function assign() {
    if (pending || !profileId || !text.trim()) return;
    setPending(true);
    const result = await addDailyTaskAction(profileId, text);
    setPending(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Task assigned");
    setText("");
    router.refresh();
  }

  return (
    <SectionCard title="Assign a task">
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          assign();
        }}
      >
        <div className="sm:w-56">
          <Select
            id={`${id}-staff`}
            label="Person"
            placeholder="Choose a person"
            value={profileId}
            onChange={setProfileId}
            options={staff.map((s) => ({ value: s.id, label: s.name }))}
          />
        </div>
        <div className="flex-1">
          <input
            id={`${id}-text`}
            className={inputClass}
            placeholder="What should they do today?"
            maxLength={200}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={pending || !profileId || !text.trim()}>
          {pending ? "Adding…" : "Add task"}
        </Button>
      </form>
    </SectionCard>
  );
}

function MyTaskRow({ task }: { task: DailyTask }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    const result = await setDailyTaskDoneAction(task.id, !task.done);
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
          <span className="block text-[12px] text-ink-secondary">
            Set by {task.assignedByName}
            {task.done && task.doneAt ? ` · done at ${formatTime(task.doneAt)}` : ""}
          </span>
        </span>
      </label>
    </li>
  );
}

function OwnerTaskRow({ task, staff }: { task: DailyTask; staff: { id: string; name: string }[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const name = staff.find((s) => s.id === task.profileId)?.name ?? "Staff";

  async function remove() {
    setPending(true);
    const result = await removeDailyTaskAction(task.id);
    setPending(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    router.refresh();
  }

  return (
    <li className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
      <span className="min-w-0 flex-1">
        <span className={task.done ? "block text-ink-tertiary line-through" : "block text-ink"}>{task.text}</span>
        <span className="block text-[12px] text-ink-secondary">
          {name} · {formatShortDate(task.date)}
        </span>
      </span>
      {task.done ? <Chip tone="good">Done</Chip> : <Chip tone="warning">Open</Chip>}
      <Button size="sm" variant="plain" onClick={remove} disabled={pending} aria-label={`Remove task: ${task.text}`}>
        <Trash2 size={16} strokeWidth={1.9} aria-hidden />
      </Button>
    </li>
  );
}
