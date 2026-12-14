"use client";

import { CalendarCheck, CircleCheck, Clock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SectionCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { useToast } from "@/components/ui/toast";
import { formatShortDate, formatTime } from "@/lib/format";
import type { AttendanceRecord } from "@/lib/data";
import { markAttendanceAction, verifyAttendanceAction } from "./actions";

export function AttendanceBoard({
  myToday,
  mine,
  isOwner,
  all,
}: {
  myToday: AttendanceRecord | null;
  mine: AttendanceRecord[];
  isOwner: boolean;
  all: AttendanceRecord[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [marking, setMarking] = useState(false);

  async function handleMark() {
    setMarking(true);
    const result = await markAttendanceAction();
    setMarking(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Attendance marked");
    router.refresh();
  }

  const history = mine.filter((a) => a.id !== myToday?.id).slice(0, 10);
  // The owner's own entries don't need the owner's own verification.
  const toVerify = all.filter((a) => !a.verified);
  const verified = all.filter((a) => a.verified).slice(0, 15);

  return (
    <div className="space-y-4">
      <SectionCard title="Today" icon={CalendarCheck}>
        {!myToday ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-[14px] text-ink-secondary">You haven&apos;t marked today&apos;s attendance yet.</p>
            <Button onClick={handleMark} loading={marking}>
              Mark attendance
            </Button>
          </div>
        ) : myToday.verified ? (
          <div className="flex items-center gap-2 text-[14px] text-ink-secondary">
            <CircleCheck size={17} className="text-good" aria-hidden />
            Marked at {formatTime(myToday.markedAt)} · verified by {myToday.verifiedByName} at {formatTime(myToday.verifiedAt!)}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[14px] text-ink-secondary">
            <Clock size={17} className="text-warning" aria-hidden />
            Marked at {formatTime(myToday.markedAt)} · waiting for the owner to verify
          </div>
        )}
      </SectionCard>

      {history.length > 0 && (
        <SectionCard title="Your recent attendance">
          <ul className="divide-y divide-hairline">
            {history.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                <span className="text-ink">{formatShortDate(a.date)}</span>
                <span className="text-ink-tertiary">{formatTime(a.markedAt)}</span>
                {a.verified ? <Chip tone="good">Verified</Chip> : <Chip tone="warning">Waiting</Chip>}
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {isOwner && (
        <SectionCard title="Verify staff attendance" action={toVerify.length > 0 && <Chip tone="warning">{toVerify.length} waiting</Chip>}>
          {all.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">No one has marked attendance yet.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {[...toVerify, ...verified].map((a) => (
                <AttendanceRow key={a.id} entry={a} />
              ))}
            </ul>
          )}
        </SectionCard>
      )}
    </div>
  );
}

function AttendanceRow({ entry }: { entry: AttendanceRecord }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleVerify() {
    setLoading(true);
    const result = await verifyAttendanceAction(entry.id);
    setLoading(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Attendance verified");
    router.refresh();
  }

  return (
    <li className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
      <span className="min-w-0 flex-1 truncate text-ink">{entry.name}</span>
      <span className="shrink-0 text-ink-tertiary">
        {formatShortDate(entry.date)} · {formatTime(entry.markedAt)}
      </span>
      {entry.verified ? (
        <Chip tone="good">Verified</Chip>
      ) : (
        <Button size="sm" variant="secondary" onClick={handleVerify} loading={loading}>
          Verify
        </Button>
      )}
    </li>
  );
}
