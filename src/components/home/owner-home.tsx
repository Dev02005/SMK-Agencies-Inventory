import { ChevronRight, CircleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { LiveTime } from "@/components/ui/live-clock";
import { PageHeader } from "@/components/ui/page-header";
import { getActivity, getChecklist, getCurrentUser, getDashboard, getDispatchSummary, getLeads, getMyDailyTasks, getMyOpenTasksToday, getPurchases, getFirm, getLorries, getMyQuickNotes, getNow, getOrders, getProducts, getToday, getVehicleLoads } from "@/lib/data";
import { formatDate, formatINR } from "@/lib/format";
import { lorryLeft, lorryMissing } from "@/lib/lorries";
import { describeQuantities } from "@/lib/quantities";
import { DashboardActivity } from "./business-analytics";
import { DashboardCalendar, type OrderReminder } from "./dashboard-calendar";
import { DispatchBoxes } from "./dispatch-boxes";
import { SuspenseLoads } from "./suspense-loads";
import { ChecklistSide } from "./checklist-side";
import { TodayTasksCard } from "./today-tasks-card";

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
      {/* The owner's daily, monthly and quarterly activities, on a small tab at the right edge. */}
      <Suspense fallback={null}>
        <Checklist />
      </Suspense>
    </div>
  );
}

async function Checklist() {
  const [lists, tasks, today] = await Promise.all([getChecklist(), getMyDailyTasks(), getToday()]);
  return lists ? <ChecklistSide lists={lists} tasks={tasks} today={today} /> : null;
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
  const [d, activity, lorries, products, user, loads, today, notes, orders, dispatch, allPurchases, leads, tasks] = await Promise.all([
    getDashboard({ samples: true }),
    getActivity(),
    getLorries(),
    getProducts(),
    getCurrentUser(),
    getVehicleLoads({ samples: true }),
    getToday(),
    getMyQuickNotes(),
    getOrders(),
    getDispatchSummary(),
    getPurchases({ pending: true }),
    getLeads(),
    getMyOpenTasksToday(),
  ]);
  const waitingPurchases = allPurchases.filter((p) => p.status === "pending_approval");
  const owner = user.role === "owner";
  const godownApprovals = d.approvals.filter((a) => a.source !== "lorry");
  const lorryApprovals = d.approvals.filter((a) => a.source === "lorry");
  // Everything waiting on an admin, each under its own title; a title shows only when something is waiting under it.
  const sections: NeedSection[] = [
    {
      title: "Godown sales approval",
      href: "/sales?dates=all&status=pending_approval",
      count: godownApprovals.length,
      items: byGodown(godownApprovals).map(([godown, items]) => ({
        key: godown,
        title: godown,
        detail: `${items.length} waiting`,
        href: `/sales?dates=all&status=pending_approval&godown=${encodeURIComponent(godown)}`,
      })),
    },
    {
      title: "Lorry sales approval",
      href: "/sales/lorries",
      count: lorryApprovals.length,
      items: lorryApprovals.map((a) => ({ key: a.id, title: a.title, detail: a.detail, href: a.href })),
    },
    ...(owner
      ? [
          {
            // Company lorries still being sold off the truck: what is left, and any papers still missing.
            title: "Lorries selling now",
            href: "/sales/lorries",
            count: lorries.filter((l) => !l.sold).length,
            items: lorries
              .filter((l) => !l.sold)
              .map((l) => ({
                key: l.id,
                title: `${l.lorryNo} · ${l.companyName}`,
                detail: [`${describeQuantities(lorryLeft(l), products) || "nothing"} left`, lorryMissing(l).length > 0 && `Missing: ${lorryMissing(l).join(", ")}`].filter(Boolean).join(" · "),
                href: `/sales/lorries/${l.id}`,
              })),
          },
          {
            // Sold out but not complete yet: the papers or the total still to fill in.
            title: "Lorry papers missing",
            href: "/sales/lorries",
            count: lorries.filter((l) => l.sold && lorryMissing(l).length > 0).length,
            items: lorries
              .filter((l) => l.sold && lorryMissing(l).length > 0)
              .map((l) => ({ key: l.id, title: `${l.lorryNo} · ${l.companyName} · sold out`, detail: `Missing: ${lorryMissing(l).join(", ")}`, href: `/sales/lorries/${l.id}` })),
          },
          {
            title: "Suspense loads without a buyer",
            href: "/sales/suspense",
            count: loads.filter((l) => !l.cancelled && !l.assigned && !l.sample).length,
            items: loads
              .filter((l) => !l.cancelled && !l.assigned && !l.sample)
              .map((l) => ({ key: l.id, title: `Load #${l.loadNo} · ${l.vehicleNo}`, detail: `${formatDate(l.date)} · ${l.godownName}`, href: "/sales/suspense" })),
          },
        ]
      : []),
    {
      title: "Leads to review",
      href: "/leads",
      count: leads.filter((l) => l.status === "open").length,
      items: leads
        .filter((l) => l.status === "open")
        .map((l) => ({ key: l.id, title: l.name, detail: `${formatDate(l.date)} · by ${l.loggedByName}${l.place ? ` · ${l.place}` : ""}`, href: `/leads/${l.id}` })),
    },
    ...(owner
      ? [
          {
            title: "Orders waiting approval",
            href: "/orders",
            count: orders.filter((o) => o.status === "new").length,
            items: orders
              .filter((o) => o.status === "new")
              .map((o) => ({ key: o.id, title: `Order #${o.orderNo} · ${o.partyName}`, detail: `Placed by ${o.takenByName}`, href: `/orders/${o.id}` })),
          },
          {
            title: "Purchases waiting approval",
            href: "/purchases",
            count: waitingPurchases.length,
            items: waitingPurchases.map((p) => ({ key: p.id, title: `Purchase #${p.purchaseNo} · ${p.companyName}`, detail: `${formatDate(p.receivedDate)} · ${p.lorryNo}`, href: `/purchases/${p.id}` })),
          },
        ]
      : []),
  ].filter((section) => section.count > 0);
  const cashWithStaff = d.cashWithStaff.reduce((s, p) => s + p.amount, 0);
  const orderReminders: OrderReminder[] = orders
    .filter((o) => o.status === "new" || o.status === "under_review" || o.status === "confirmed" || o.status === "processing" || o.status === "partly_dispatched")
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
      <TodayTasksCard tasks={tasks} />
      {/* The admins' tonnes out, above the calendar; the button steps through the product categories. */}
      {user.role === "owner" && <DispatchBoxes {...dispatch} />}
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

      <NeedsApproval sections={sections} />
      {user.role === "owner" && <SuspenseLoads loads={loads} />}
    </div>
  );
}

type NeedSection = { title: string; href: string; count: number; items: { key: string; title: string; detail?: string; href: string }[] };

/**
 * Everything waiting on an admin, each under its own title (Godown sales approval, Lorry papers missing, Suspense
 * loads…): the title opens that page, and a title with nothing under it isn't shown.
 */
export function NeedsApproval({ sections }: { sections: NeedSection[] }) {
  if (sections.length === 0) return null;
  const total = sections.reduce((sum, s) => sum + s.count, 0);
  return (
    <SectionCard title="Needs your approval" icon={CircleAlert} iconTone="danger" action={<Chip tone="danger">{total}</Chip>}>
      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.title} aria-label={section.title}>
            <Link href={section.href} className="group -mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-card-subtle">
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink group-hover:text-accent">{section.title}</span>
              <Chip tone="danger">{section.count}</Chip>
              <ChevronRight size={17} strokeWidth={1.9} className="shrink-0 text-ink-tertiary" aria-hidden />
            </Link>
            <ul className="mt-1 divide-y divide-hairline border-l-2 border-hairline pl-3">
              {section.items.slice(0, 4).map((item) => (
                <li key={item.key}>
                  <Link href={item.href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-card-subtle">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] text-ink">{item.title}</span>
                      {item.detail && <span className="block truncate text-[12.5px] text-ink-secondary">{item.detail}</span>}
                    </span>
                    <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-ink-tertiary" aria-hidden />
                  </Link>
                </li>
              ))}
              {section.items.length > 4 && (
                <li>
                  <Link href={section.href} className="block py-2 text-[13px] font-medium text-link hover:underline">
                    and {section.items.length - 4} more
                  </Link>
                </li>
              )}
            </ul>
          </section>
        ))}
      </div>
    </SectionCard>
  );
}

