"use client";

import { ListChecks } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setMyDailyTaskDoneAction } from "@/app/(app)/personal/daily-activity/actions";
import { SectionCard } from "@/components/ui/blocks";
import type { DailyTask } from "@/lib/data";

/** Today's own tasks, on the signed-in person's dashboard: set by the owner, ticked off here. */
export function TodayTasksCard({ tasks }: { tasks: DailyTask[] }) {
  if (tasks.length === 0) return null;
  return (
    <SectionCard title="Today's tasks" icon={ListChecks} iconTone="amber">
      <ul className="divide-y divide-hairline">
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} />
        ))}
      </ul>
    </SectionCard>
  );
}

function TaskRow({ task }: { task: DailyTask }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    await setMyDailyTaskDoneAction(task.id, true);
    setPending(false);
    router.refresh();
  }

  return (
    <li className="flex items-center gap-3 py-2.5">
      <input type="checkbox" checked={false} onChange={toggle} disabled={pending} className="size-5 shrink-0 rounded border-divider text-accent focus:ring-accent/25" />
      <span className="min-w-0 flex-1 text-[15px] text-ink">{task.text}</span>
    </li>
  );
}
