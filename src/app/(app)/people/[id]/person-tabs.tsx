import Link from "next/link";
import { TargetBar } from "@/components/people/target-bar";
import { SectionCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { hasMappingPermission } from "@/lib/access";
import { getAllAttendance, getCurrentUser, getEmployees, getLoans, getParties, getPersonTarget, getSalarySheet, getToday } from "@/lib/data";
import type { Role } from "@/lib/data/types";
import { formatDate, formatINR, formatNumber, shiftMonth } from "@/lib/format";
import { isBuyer } from "@/lib/party-kinds";
import { AttendanceBoard } from "../../attendance/attendance-board";
import { MappingBoard } from "../mapping/mapping-board";
import { SalarySheet } from "../salary/salary-sheet";
import { EditTarget } from "../targets/edit-target";

export type PersonTab = "overview" | "targets" | "mapping" | "salary" | "attendance";

/** Individual tabs for each person: Overview, Attendance, dynamic Sub-dealer mapping (permission-based), Targets (not drivers) & Salary. */
export function tabsFor(person: { role: Role; accessPaths?: string[] }): { key: PersonTab; label: string }[] {
  const canMap = hasMappingPermission(person);
  return [
    { key: "overview", label: "Overview" },
    { key: "attendance", label: "Attendance" },
    ...(canMap ? [{ key: "mapping" as const, label: "Sub-dealer mapping" }] : []),
    // Drivers deliver; they have no sales or collection targets.
    ...(person.role !== "driver" && person.role !== "labour" ? [{ key: "targets" as const, label: "Targets" }] : []),
    ...(person.role !== "owner" ? [{ key: "salary" as const, label: "Salary & loans" }] : []),
  ];
}

/** The person's own tabs, under their name (kept in the address, ?tab=). */
export function PersonTabsNav({ id, tabs, current }: { id: string; tabs: { key: PersonTab; label: string }[]; current: PersonTab }) {
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="This person" className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.key === "overview" ? `/people/${id}` : `/people/${id}?tab=${t.key}`}
          scroll={false}
          aria-current={t.key === current ? "page" : undefined}
          className={`flex h-9 shrink-0 items-center rounded-full px-4 text-[14px] transition-colors ${t.key === current ? "bg-accent-soft font-medium text-accent" : "border border-hairline bg-card text-ink-secondary hover:text-ink"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** One tab's content, for this person only. */
export async function PersonTabContent({ id, name, tab }: { id: string; name: string; tab: Exclude<PersonTab, "overview"> }) {
  if (tab === "targets") {
    const [target, parties] = await Promise.all([getPersonTarget(id), getParties()]);
    const hasParties = parties.some((p) => p.assignedTo === id);
    return (
      <SectionCard
        title="This month's targets"
        action={
          <span className="flex items-center gap-1.5">
            <span className="text-[13px] text-ink-secondary">{formatNumber(target.bagsActual)} bags sold</span>
            <EditTarget profileId={id} sales={target.sales} collections={target.collections} />
          </span>
        }
      >
        <p className="mb-3 text-[12.5px] text-ink-secondary">
          {hasParties
            ? `Based on bills and collections from sub-dealer parties mapped to ${name}.`
            : `Based on bills created and receipts collected by ${name} this month.`}
        </p>
        <div className="space-y-4">
          <TargetBar label="Sales" actual={target.salesActual} target={target.sales} elapsed={target.monthElapsed} />
          <TargetBar label="Collections" actual={target.collectionsActual} target={target.collections} elapsed={target.monthElapsed} />
        </div>
      </SectionCard>
    );
  }

  if (tab === "mapping") {
    const [parties, staff] = await Promise.all([getParties(), getEmployees()]);
    const me = staff.find((s) => s.id === id);
    return (
      <MappingBoard
        // This person's parties, and the office's (no staff member) to give them more.
        parties={parties
          .filter((p) => isBuyer(p.kind) && (p.assignedTo === id || !p.assignedTo))
          .map((p) => ({ id: p.id, name: p.name, place: p.place, kind: p.kind, assignedTo: p.assignedTo ?? "", balance: p.balance }))}
        staff={[{ id, name, areas: me?.areas ?? [] }]}
      />
    );
  }

  if (tab === "salary") {
    // Pay is for the owner and the office only, whoever else may open People.
    const me = await getCurrentUser();
    if (me.role !== "owner" && me.role !== "office") return <SectionCard>Pay is visible to the owner and the office only.</SectionCard>;
    const thisMonth = (await getToday()).slice(0, 7);
    const lastMonth = shiftMonth(thisMonth, -1);
    const [current, previous, loans] = await Promise.all([getSalarySheet(thisMonth), getSalarySheet(lastMonth), getLoans()]);
    const mine = loans.filter((l) => l.profileId === id);
    return (
      <div className="space-y-6">
        <SalarySheet sheets={{ [thisMonth]: current.filter((r) => r.profileId === id), [lastMonth]: previous.filter((r) => r.profileId === id) }} />
        <section className="space-y-3">
          <h2 className="text-[19px] font-semibold tracking-[-0.3px] text-ink">Loans and advances</h2>
          <DataTable
            rows={mine}
            rowKey={(l) => l.id}
            empty={`No loans or advances for ${name}.`}
            mobile={(l) => ({
              title: l.kind === "loan" ? "Loan" : "Salary advance",
              subtitle: `${formatINR(l.amount)} · ${formatDate(l.date)} · ${formatINR(l.emi)} a month`,
              value: formatINR(l.balance),
              meta: l.balance === 0 ? <Chip tone="good">Closed</Chip> : undefined,
            })}
            columns={[
              { key: "kind", header: "Type", cell: (l) => (l.kind === "loan" ? "Loan" : "Salary advance") },
              { key: "date", header: "Given on", cell: (l) => formatDate(l.date), className: "whitespace-nowrap text-ink-secondary" },
              { key: "note", header: "For", cell: (l) => l.note ?? "–", className: "hidden text-ink-secondary lg:table-cell" },
              { key: "amount", header: "Amount", align: "right", cell: (l) => formatINR(l.amount) },
              { key: "emi", header: "Monthly", align: "right", cell: (l) => formatINR(l.emi) },
              { key: "balance", header: "Balance", align: "right", cell: (l) => (l.balance === 0 ? <Chip tone="good">Closed</Chip> : formatINR(l.balance)) },
            ]}
          />
        </section>
      </div>
    );
  }

  // Attendance: this person's month, coloured by status; days are authorised or changed on Team › Attendance.
  const [all, today] = await Promise.all([getAllAttendance(), getToday()]);
  return (
    <div className="space-y-3">
      <AttendanceBoard myToday={null} mine={all.filter((a) => a.profileId === id)} isOwner={false} all={[]} staff={[]} today={today} hideToday />
      <p className="text-[13px] text-ink-secondary">
        To authorise or change a day, open{" "}
        <Link href="/attendance" className="text-link hover:underline">
          Attendance
        </Link>
        .
      </p>
    </div>
  );
}
