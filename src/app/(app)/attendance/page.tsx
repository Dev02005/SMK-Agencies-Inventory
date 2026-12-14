import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { Today } from "@/components/ui/today";
import { getAllAttendance, getCurrentUser, getMyAttendance, getMyAttendanceToday } from "@/lib/data";
import { AttendanceBoard } from "./attendance-board";

export const metadata: Metadata = { title: "Attendance" };

async function AttendanceContent() {
  const me = await getCurrentUser();
  const isOwner = me.role === "owner";
  const [myToday, mine, all] = await Promise.all([
    getMyAttendanceToday(),
    getMyAttendance(),
    isOwner ? getAllAttendance() : Promise.resolve([]),
  ]);
  return <AttendanceBoard myToday={myToday} mine={mine} isOwner={isOwner} all={all} />;
}

export default function AttendancePage() {
  return (
    <>
      <PageHeader
        title={
          <>
            Attendance · <Today as="date" fallback="Today" />
          </>
        }
        subtitle="Mark your own attendance for today; the owner verifies it."
      />
      <Suspense fallback={<ListSkeleton />}>
        <AttendanceContent />
      </Suspense>
    </>
  );
}
