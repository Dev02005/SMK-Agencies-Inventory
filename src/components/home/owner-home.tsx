import { ChevronRight, CircleAlert, Warehouse } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { LiveTime } from "@/components/ui/live-clock";
import { PageHeader } from "@/components/ui/page-header";
import { getActivity, getCurrentUser, getDashboard, getFirm, getLorries, getMyQuickNotes, getNow, getOrders, getProducts, getToday, getVehicleLoads } from "@/lib/data";
import { formatDate, formatINR } from "@/lib/format";
import { describeQuantities } from "@/lib/quantities";
import { ActiveLorries } from "./active-lorries";
import { DashboardActivity } from "./business-analytics";
import { DashboardCalendar, type OrderReminder } from "./dashboard-calendar";
import { SuspenseLoads } from "./suspense-loads";

/** Owner and office: what needs doing, then the figures and everything that happened on the dates picked. */
export function OwnerHome() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dashboard"
        subtitle={
          <Suspense fallback={null}>
            <TodayLine />
          </Suspense>
        }
      />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

/** Approvals grouped by godown, godowns A to Z, keeping each godown's sales in their order. */
function byGodown<T extends { godown: string }>(items: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(item.godown, [...(groups.get(item.godown) ?? []), item]);
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });

/** "Sunday, 1 Nov 2026, 10:42 am". Rendered per request so it is always today; the time keeps ticking. */
export async function TodayLine() {
  const [firm, today, now] = await Promise.all([getFirm(), getToday(), getNow()]);
  return (
    <>
      {weekday.format(new Date(`${today}T00:00:00Z`))}, {formatDate(today)}, <LiveTime now={now} />, {firm.name}
    </>
  );
}

async function Dashboard() {
  // Lorries and suspense loads are the owner's alone; nobody else gets any.
  const [d, activity, lorries, products, user, loads, today, notes, orders] = await Promise.all([
    getDashboard({ samples: true }),
    getActivity(),
    getLorries(),
    getProducts(),
    getCurrentUser(),
    getVehicleLoads({ samples: true }),
    getToday(),
    getMyQuickNotes(),
    getOrders(),
  ]);
  const cashWithStaff = d.cashWithStaff.reduce((s, p) => s + p.amount, 0);
  const orderReminders: OrderReminder[] = orders
    .filter((o) => o.status === "new" || o.status === "confirmed" || o.status === "partly_dispatched")
    .map((o) => {
      const remaining = o.lines.map((l) => ({ productId: l.productId, qty: Math.max(0, l.qty - l.dispatched) })).filter((l) => l.qty > 0);
      return {
        id: o.id,
        orderNo: o.orderNo,
        partyName: o.partyName,
        date: o.deliverBy || o.date,
        hasDeliverBy: Boolean(o.deliverBy),
        destination: o.destination,
        summary: describeQuantities(remaining.length > 0 ? remaining : o.lines, products),
        status: o.status,
        href: `/orders/${o.id}`,
      };
    });

  return (
    <div className="space-y-4">
      <DashboardCalendar activity={activity} reminders={notes.filter((n) => Boolean(n.remindAt))} orderReminders={orderReminders} today={today} />
      <DashboardActivity activity={activity} />

      <section aria-label="Balances right now">
        <h2 className="mb-2 text-[13px] font-semibold text-ink-secondary">Right now</h2>
        <StatRow label="Balances right now">
          <StatCard label="Customers owe us" value={formatINR(d.outstanding)} />
          <StatCard label="Overdue 30+ days" value={formatINR(d.overdue30)} tone={d.overdue30 > 0 ? "danger" : undefined} />
          <StatCard label="Cash with staff" value={formatINR(cashWithStaff)} hint={`${d.cashWithStaff.length} staff`} />
        </StatRow>
      </section>

      <ApprovalsCard approvals={d.approvals} />
      {user.role === "owner" && <ActiveLorries lorries={lorries} products={products} />}
      {user.role === "owner" && <SuspenseLoads loads={loads} />}
    </div>
  );
}

type Approval = { id: string; godown: string; title: string; detail: string; href: string };

/** The godowns with sales waiting for the owner, each with how many waiting; tapping one opens Sales filtered to it. */
export function ApprovalsCard({ approvals }: { approvals: Approval[] }) {
  if (approvals.length === 0) return null;
  return (
    <SectionCard
      title="Needs your approval"
      icon={CircleAlert}
      iconTone="danger"
      action={<Chip tone="danger">{approvals.length}</Chip>}
    >
      <ul className="divide-y divide-hairline">
        {byGodown(approvals).map(([godown, items]) => (
          <li key={godown}>
            <Link
              href={`/sales?dates=all&status=pending_approval&godown=${encodeURIComponent(godown)}`}
              className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-card-subtle"
            >
              <Warehouse size={18} strokeWidth={1.9} className="shrink-0 text-ink-secondary" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{godown}</span>
              <Chip tone="danger">{items.length} waiting</Chip>
              <ChevronRight size={18} strokeWidth={1.9} className="shrink-0 text-ink-tertiary" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
