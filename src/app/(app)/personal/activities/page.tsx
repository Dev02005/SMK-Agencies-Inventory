import type { Metadata } from "next";
import { Suspense } from "react";
import { ChecklistBoard } from "@/components/home/checklist-board";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getChecklist, getMyDailyTasks, getToday } from "@/lib/data";
import { isPersonalUnlocked } from "@/lib/personal-lock";
import { PersonalSection } from "../personal-section";

export const metadata: Metadata = { title: "Activities" };

/**
 * Personal › Activities: the owner's daily, monthly and quarterly checklist and their own Tasks for today (once "Daily
 * activity"), also on the dashboard's side tab. ?view=tasks opens on Tasks.
 */
export default function ActivitiesPage({ searchParams }: PageProps<"/personal/activities">) {
  return (
    <PersonalSection>
      <PageHeader title="Activities" subtitle="What you do every day, month and quarter, and your own tasks for today. Tick each one off; the ticks start fresh with the next day, month or quarter." />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Board searchParams={searchParams} />
      </Suspense>
    </PersonalSection>
  );
}

async function Board({ searchParams }: { searchParams: PageProps<"/personal/activities">["searchParams"] }) {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  const [lists, tasks, today, sp] = await Promise.all([getChecklist(), getMyDailyTasks(), getToday(), searchParams]);
  if (!lists) return <p className="text-[15px] text-ink-secondary">Only the owner keeps this checklist.</p>;
  return (
    <div className="max-w-[640px]">
      <ChecklistBoard lists={lists} tasks={tasks} today={today} initial={sp.view === "tasks" ? "tasks" : "daily"} />
    </div>
  );
}
