import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { Today } from "@/components/ui/today";
import { getAllAttendance, getAttendanceStaff, getCurrentUser, getMyAttendance, getMyAttendanceToday, getToday } from "@/lib/data";
import { AttendanceBoard } from "./attendance-board";

export const metadata: Metadata = { title: "Attendance" };

async function AttendanceContent() {
  const me = await getCurrentUser();
  const isOwner = me.role === "owner";
  const [myToday, mine, all, staff, today] = await Promise.all([
    getMyAttendanceToday(),
    getMyAttendance(),
    isOwner ? getAllAttendance() : Promise.resolve([]),
    isOwner ? getAttendanceStaff() : Promise.resolve([]),
    getToday(),
  ]);
  return <AttendanceBoard myToday={myToday} mine={mine} isOwner={isOwner} all={all} staff={staff} today={today} />;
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
        subtitle="Staff are marked present when they sign in; the admin authorises each day on the calendar."
      />
      <Suspense fallback={<ListSkeleton />}>
        <AttendanceContent />
      </Suspense>
    </>
  );
}
