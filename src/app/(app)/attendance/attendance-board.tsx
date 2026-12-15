"use client";

import { CalendarCheck, ChevronLeft, ChevronRight, CircleCheck, Clock, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { AttendanceRecord, AttendanceStatus } from "@/lib/data";
import { formatTime } from "@/lib/format";
import { roleLabels } from "@/lib/labels";
import type { Role } from "@/lib/data/types";
import { clearAttendanceAction, markAttendanceAction, setAttendanceAction, verifyAttendanceAction, verifyAttendanceDayAction } from "./actions";

type Staff = { id: string; name: string; role: Role };

const statusLabel: Record<AttendanceStatus, string> = { present: "Present", half: "Half day", leave: "Leave", absent: "Absent" };
const statusTone: Record<AttendanceStatus, "good" | "accent" | "neutral" | "danger"> = { present: "good", half: "accent", leave: "neutral", absent: "danger" };
const viaLabel = { "sign-in": "signed in", self: "marked", admin: "set by admin" } as const;
const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const monthName = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const dayName = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** The days of one month in a Sunday-first grid, with blanks before the 1st. */
function monthDays(month: string) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array<null>(first).fill(null), ...Array.from({ length: count }, (_, i) => iso(y, m - 1, i + 1))];
}
const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

/**
 * Attendance with a month calendar. Staff are marked present when they sign in (or tap Mark attendance); the admin
 * picks a day to authorise each person, or sets present, half day, leave or absent. Everyone else sees their own month.
 */
export function AttendanceBoard({ myToday, mine, isOwner, all, staff, today }: { myToday: AttendanceRecord | null; mine: AttendanceRecord[]; isOwner: boolean; all: AttendanceRecord[]; staff: Staff[]; today: string }) {
  const router = useRouter();
  const toast = useToast();
  const [marking, startMark] = useTransition();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);

  const entries = isOwner ? all : mine;
  const onDay = (d: string) => entries.filter((a) => a.date === d);

  function mark() {
    startMark(async () => {
      const r = await markAttendanceAction();
      if (!r.ok) toast(r.problem, "error");
      else toast("Attendance marked");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {!isOwner && (
        <SectionCard title="Today" icon={CalendarCheck}>
          {!myToday ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px] text-ink-secondary">Not marked yet. Signing in marks it; or mark it here.</p>
              <Button onClick={mark} loading={marking}>
                Mark attendance
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[14px] text-ink-secondary">
              {myToday.verified ? <CircleCheck size={17} className="text-good" aria-hidden /> : <Clock size={17} className="text-warning" aria-hidden />}
              {statusLabel[myToday.status]} · {myToday.via ? `${viaLabel[myToday.via]} at ` : "at "}
              {formatTime(myToday.markedAt)} · {myToday.verified ? `authorised${myToday.verifiedByName ? ` by ${myToday.verifiedByName}` : ""}` : "waiting for the admin to authorise"}
            </div>
          )}
        </SectionCard>
      )}

      <section className="surface p-4 md:p-6" aria-label="Attendance calendar">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, -1))} className="grid size-9 place-items-center rounded-full text-ink-secondary hover:bg-card-subtle hover:text-ink" aria-label="Previous month">
            <ChevronLeft size={18} aria-hidden />
          </button>
          <h2 className="text-[16px] font-semibold text-ink">{monthName.format(new Date(`${month}-01T00:00:00Z`))}</h2>
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            disabled={month >= today.slice(0, 7)}
            className="grid size-9 place-items-center rounded-full text-ink-secondary hover:bg-card-subtle hover:text-ink disabled:opacity-30"
            aria-label="Next month"
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map((w) => (
            <span key={w} className="pb-1 text-[12px] font-medium text-ink-tertiary">
              {w}
            </span>
          ))}
          {monthDays(month).map((d, i) => {
            if (!d) return <span key={`blank-${i}`} />;
            const list = onDay(d);
            const future = d > today;
            const selected = isOwner && d === day;
            const present = list.filter((a) => a.verified && (a.status === "present" || a.status === "half")).length;
            const waiting = list.filter((a) => !a.verified).length;
            const own = !isOwner ? list[0] : undefined;
            return (
              <button
                key={d}
                type="button"
                disabled={future || !isOwner}
                onClick={() => setDay(d)}
                aria-pressed={selected}
                aria-label={`${dayName.format(new Date(`${d}T00:00:00Z`))}${isOwner ? `: ${present} present, ${waiting} waiting` : own ? `: ${statusLabel[own.status]}${own.verified ? "" : ", waiting"}` : ""}`}
                className={cn(
                  "flex min-h-[58px] flex-col items-center gap-1 rounded-xl border p-1 text-[13px] transition-colors md:min-h-[68px]",
                  selected ? "border-accent bg-accent-soft" : "border-transparent",
                  isOwner && !future && "hover:bg-card-subtle",
                  future && "opacity-35",
                  !isOwner && own && (own.verified ? (own.status === "absent" ? "bg-danger-soft" : own.status === "leave" ? "bg-hairline" : "bg-good-soft") : "bg-warning-soft"),
                )}
              >
                <span className={cn("tabular-nums", d === today ? "grid size-6 place-items-center rounded-full bg-accent font-semibold text-white" : "text-ink")}>{Number(d.slice(8))}</span>
                {isOwner && !future && (present > 0 || waiting > 0) && (
                  <span className="flex flex-wrap justify-center gap-0.5 text-[10.5px] font-semibold tabular-nums">
                    {present > 0 && <span className="rounded bg-good-soft px-1 text-good">{present}</span>}
                    {waiting > 0 && <span className="rounded bg-warning-soft px-1 text-warning">{waiting}</span>}
                  </span>
                )}
                {!isOwner && own && <span className="text-[10.5px] font-medium text-ink-secondary">{own.verified ? (own.status === "present" ? "✓" : statusLabel[own.status]) : "…"}</span>}
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-secondary">
          {isOwner ? (
            <>
              <span>
                <span className="rounded bg-good-soft px-1 font-semibold text-good">n</span> present, authorised
              </span>
              <span>
                <span className="rounded bg-warning-soft px-1 font-semibold text-warning">n</span> waiting to authorise
              </span>
              <span>Tap a day to see everyone.</span>
            </>
          ) : (
            <>
              <span className="text-good">Green: authorised</span>
              <span className="text-warning">Amber: waiting</span>
              <span>Grey: leave · Red: absent</span>
            </>
          )}
        </p>
      </section>

      {isOwner && <DayPanel day={day} entries={onDay(day)} staff={staff} />}
    </div>
  );
}

/** The admin's view of one day: every staff member, what they marked, and Authorise or a change. */
function DayPanel({ day, entries, staff }: { day: string; entries: AttendanceRecord[]; staff: Staff[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const waiting = entries.filter((e) => !e.verified).length;
  // Everyone on the staff list, and anyone with an entry who has since left it.
  const people = [...staff, ...entries.filter((e) => !staff.some((s) => s.id === e.profileId)).map((e) => ({ id: e.profileId, name: e.name, role: "office" as Role }))];
  const marked = people.filter((p) => entries.some((e) => e.profileId === p.id)).length;

  const run = (work: () => Promise<{ ok: boolean; problem?: string }>, message: string) =>
    start(async () => {
      const r = await work();
      if (!r.ok) toast(r.problem ?? "Couldn't save that", "error");
      else toast(message);
      router.refresh();
    });

  return (
    <SectionCard
      title={dayName.format(new Date(`${day}T00:00:00Z`))}
      action={
        waiting > 0 ? (
          <Button size="sm" disabled={pending} onClick={() => run(() => verifyAttendanceDayAction(day), `${waiting} authorised`)}>
            Authorise all ({waiting})
          </Button>
        ) : undefined
      }
    >
      <p className="-mt-1 mb-2 text-[13px] text-ink-secondary">
        {marked} of {people.length} marked{waiting > 0 ? ` · ${waiting} waiting for you` : ""}
      </p>
      <ul className="divide-y divide-hairline">
        {people.map((p) => {
          const e = entries.find((x) => x.profileId === p.id);
          return (
            <li key={p.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5", pending && "opacity-70")}>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-ink">{p.name}</span>
                <span className="block text-[12.5px] text-ink-secondary">
                  {roleLabels[p.role] ?? p.role}
                  {e ? ` · ${e.via ? viaLabel[e.via] : "marked"} at ${formatTime(e.markedAt)}` : " · not marked"}
                  {e?.note ? ` · ${e.note}` : ""}
                </span>
              </span>
              {e ? <Chip tone={e.verified ? statusTone[e.status] : "warning"}>{e.verified ? statusLabel[e.status] : `${statusLabel[e.status]} · waiting`}</Chip> : <Chip tone="neutral">Not marked</Chip>}
              <span className="flex items-center gap-1.5">
                {e && !e.verified && (
                  <Button size="sm" disabled={pending} onClick={() => run(() => verifyAttendanceAction(e.id), `${p.name}: authorised`)}>
                    Authorise
                  </Button>
                )}
                <Select
                  size="sm"
                  label={`Change ${p.name}'s day`}
                  aria-label={`Change ${p.name}'s day`}
                  placeholder="Change"
                  value=""
                  disabled={pending}
                  className="w-[118px]"
                  options={(Object.keys(statusLabel) as AttendanceStatus[]).map((s) => ({ value: s, label: statusLabel[s] }))}
                  onChange={(s) => run(() => setAttendanceAction(p.id, day, s as AttendanceStatus), `${p.name}: ${statusLabel[s as AttendanceStatus].toLowerCase()}`)}
                />
                {e && (
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={`Clear ${p.name}'s day`}
                    title="Clear this day"
                    onClick={() => {
                      if (window.confirm(`Clear ${p.name}'s attendance for this day?`)) run(() => clearAttendanceAction(e.id), `${p.name}: cleared`);
                    }}
                    className="grid size-8 place-items-center rounded-lg text-ink-tertiary hover:bg-card-subtle hover:text-danger"
                  >
                    <X size={16} aria-hidden />
                  </button>
                )}
              </span>
            </li>
          );
        })}
        {people.length === 0 && <li className="py-3 text-[14px] text-ink-secondary">No staff on the list yet.</li>}
      </ul>
    </SectionCard>
  );
}
