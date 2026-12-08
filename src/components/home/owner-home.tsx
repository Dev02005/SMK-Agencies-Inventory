import { CircleAlert, Warehouse } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { LiveTime } from "@/components/ui/live-clock";
import { PageHeader } from "@/components/ui/page-header";
import { getActivity, getCurrentUser, getDashboard, getFirm, getLorries, getNow, getProducts, getToday } from "@/lib/data";
import { formatDate, formatINR } from "@/lib/format";
import { ActiveLorries } from "./active-lorries";
import { BusinessAnalytics } from "./business-analytics";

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
  // Lorries are the owner's alone; getLorries gives nobody else any.
  const [d, activity, lorries, products, user] = await Promise.all([getDashboard(), getActivity(), getLorries(), getProducts(), getCurrentUser()]);
  const cashWithStaff = d.cashWithStaff.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-4">
      <ApprovalsCard approvals={d.approvals} />

      <section aria-label="Balances right now">
        <h2 className="mb-2 text-[13px] font-semibold text-ink-secondary">Right now</h2>
        <StatRow label="Balances right now">
          <StatCard label="Customers owe us" value={formatINR(d.outstanding)} />
          <StatCard label="Overdue 30+ days" value={formatINR(d.overdue30)} tone={d.overdue30 > 0 ? "danger" : undefined} />
          <StatCard label="Cash with staff" value={formatINR(cashWithStaff)} hint={`${d.cashWithStaff.length} staff`} />
        </StatRow>
      </section>

      {user.role === "owner" && <ActiveLorries lorries={lorries} products={products} />}

      <BusinessAnalytics activity={activity} />
    </div>
  );
}

type Approval = { id: string; godown: string; title: string; detail: string; href: string };

/** Sales waiting for the owner, grouped under the godown they go out from. Nothing shows when none are waiting. */
export function ApprovalsCard({ approvals }: { approvals: Approval[] }) {
  if (approvals.length === 0) return null;
  return (
    <SectionCard
      title="Needs your approval"
      icon={CircleAlert}
      iconTone="danger"
      action={<Chip tone="danger">{approvals.length}</Chip>}
    >
      {/* Grouped by godown, so the owner sees first which godown each waiting sale goes out from. */}
      <div className="space-y-4">
        {byGodown(approvals).map(([godown, items]) => (
          <section key={godown} aria-label={`${godown}: ${items.length} waiting`}>
            <h3 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <Warehouse size={16} strokeWidth={1.9} className="text-ink-secondary" aria-hidden />
              {godown}
              <span className="text-[13px] font-normal text-ink-secondary">{items.length} waiting</span>
            </h3>
            <ul className="mt-1 divide-y divide-hairline">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-card-subtle">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] text-ink">{item.title}</p>
                      <p className="text-[13px] text-danger">{item.detail}</p>
                    </div>
                    <span className="text-[15px] text-link">Review</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </SectionCard>
  );
}
