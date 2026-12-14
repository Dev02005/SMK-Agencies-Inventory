import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { Today } from "@/components/ui/today";
import { getAllDailyTasks, getCurrentUser, getMyDailyTasks, getProfiles, getToday } from "@/lib/data";
import { DailyActivityBoard } from "./daily-activity-board";

export const metadata: Metadata = { title: "Daily activity" };

async function DailyActivityContent() {
  const me = await getCurrentUser();
  const isOwner = me.role === "owner";
  const [mine, all, profiles, today] = await Promise.all([
    getMyDailyTasks(),
    isOwner ? getAllDailyTasks() : Promise.resolve([]),
    isOwner ? getProfiles() : Promise.resolve([]),
    getToday(),
  ]);
  const staff = profiles.filter((p) => p.role !== "owner" && p.active).map((p) => ({ id: p.id, name: p.fullName }));
  return <DailyActivityBoard mine={mine} isOwner={isOwner} all={all} staff={staff} today={today} />;
}

export default function DailyActivityPage() {
  return (
    <>
      <PageHeader
        title={
          <>
            Daily activity · <Today as="date" fallback="Today" />
          </>
        }
        subtitle="The owner sets today's tasks for each person; everyone ticks off their own."
      />
      <Suspense fallback={<ListSkeleton />}>
        <DailyActivityContent />
      </Suspense>
    </>
  );
}
