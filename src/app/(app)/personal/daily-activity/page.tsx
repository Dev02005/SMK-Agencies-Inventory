import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { Today } from "@/components/ui/today";
import { getMyDailyTasks, getToday } from "@/lib/data";
import { isPersonalUnlocked } from "@/lib/personal-lock";
import { PersonalSection } from "../personal-section";
import { DailyActivityBoard } from "./daily-activity-board";

export const metadata: Metadata = { title: "Daily activity" };

export default function DailyActivityPage() {
  return (
    <PersonalSection>
      <DailyActivityContent />
    </PersonalSection>
  );
}

function DailyActivityContent() {
  return (
    <>
      <PageHeader
        title={
          <>
            Daily activity · <Today as="date" fallback="Today" />
          </>
        }
        subtitle="Your own tasks for today, ticked off as you go."
      />
      <Suspense fallback={<ListSkeleton />}>
        <TaskList />
      </Suspense>
    </>
  );
}

async function TaskList() {
  // Checked here, next to the data: the layout alone cannot stop a page from rendering.
  if (!(await isPersonalUnlocked())) return null;
  const [mine, today] = await Promise.all([getMyDailyTasks(), getToday()]);
  return <DailyActivityBoard mine={mine} today={today} />;
}
