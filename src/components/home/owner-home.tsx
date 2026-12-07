import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, SampleChip, SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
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
        actions={<SampleChip />}
      />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Dashboard />
      </Suspense>
    </div>
  );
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
      {d.approvals.length > 0 && (
        <SectionCard
          title="Needs your approval"
          icon={CircleAlert}
          iconTone="danger"
          action={<Chip tone="danger">{d.approvals.length}</Chip>}
        >
          <ul className="divide-y divide-hairline">
            {d.approvals.map((item) => (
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
        </SectionCard>
      )}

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
