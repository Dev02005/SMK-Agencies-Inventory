import { ChevronRight, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TargetBar } from "@/components/people/target-bar";
import { BackLink, DetailList, ListSkeleton, SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink, iconButtonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getCurrentUser, getEmployee, getGodowns, getToday, getVehicles } from "@/lib/data";
import { PersonTabContent, PersonTabsNav, tabsFor, type PersonTab } from "./person-tabs";
import { StaffEditor } from "./staff-editor";
import { formatBalance, formatDate, formatINR, formatMonth, formatNumber, formatShortDate } from "@/lib/format";
import { orderStatus, paymentModeLabels, roleLabels, saleStatus } from "@/lib/labels";
import { OwnerPage } from "@/components/auth/owner-only";

export const metadata: Metadata = { title: "Person" };

function EmployeePageContent({ params, searchParams }: PageProps<"/people/[id]">) {
  return (
    <>
      <BackLink href="/people">People</BackLink>
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Employee params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Employee({ params, searchParams }: { params: PageProps<"/people/[id]">["params"]; searchParams: PageProps<"/people/[id]">["searchParams"] }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const e = await getEmployee(id);
  if (!e) notFound();
  // Their own tabs: tours, targets and parties for sales staff; pay and attendance for everyone but the owner.
  const tabs = tabsFor(e.role);
  const tab: PersonTab = tabs.find((t) => t.key === sp.tab)?.key ?? "overview";
  const [today, me, vehicles, godowns] = await Promise.all([getToday(), getCurrentUser(), getVehicles(), getGodowns()]);
  // Our own lorries and vans a driver can be put on, with who drives each now.
  const ownVehicles = vehicles
    .filter((v) => v.category !== "rented" && (v.kind === "lorry" || v.kind === "van"))
    .map((v) => ({ id: v.id, label: v.label, hint: [v.model, v.driverName && v.driverId !== e.id ? `driven by ${v.driverName}` : undefined].filter(Boolean).join(" · ") }));
  const thisWeek = e.visits.filter((v) => v.date >= today).slice(0, 8);
  const thisMonth = today.slice(0, 7);
  const slip = e.slips.find((s) => s.month === thisMonth);
  const act = e.activity;

  const isDriver = e.role === "driver";
  const isGodown = e.role === "godown" || act.godowns.length > 0;
  const salesTotal = act.sales.filter((s) => s.status === "saved").reduce((n, s) => n + s.total, 0);
  const godownSalesTotal = act.godownSales.filter((s) => s.status === "saved").reduce((n, s) => n + s.total, 0);
  const godownWaiting = act.godownSales.filter((s) => s.status === "pending_approval").length;
  const collectedTotal = act.receipts.reduce((n, r) => n + r.amount, 0);
  const tripBags = act.trips.reduce((n, t) => n + t.bags, 0);

  return (
    <>
      <PageHeader
        title={e.fullName}
        subtitle={`${e.designation} · ${roleLabels[e.role]}${e.joinedOn ? ` · joined ${formatDate(e.joinedOn)}` : ""}`}
        actions={
          e.mobile ? (
            <a href={`tel:+91${e.mobile}`} aria-label={`Call ${e.fullName}`} title="Call" className={iconButtonClass()}>
              <Phone size={18} strokeWidth={1.9} aria-hidden />
            </a>
          ) : undefined
        }
      />

      <PersonTabsNav id={e.id} tabs={tabs} current={tab} />

      {tab !== "overview" ? (
        <PersonTabContent id={e.id} name={e.fullName} tab={tab} />
      ) : (
      <>
      {/* Dynamic role-aware metrics bar */}
      <StatRow className="mb-4">
        {isDriver ? (
          <>
            <StatCard label="Trips delivered" value={act.trips.length} hint={`${formatNumber(tripBags)} bags`} />
            <StatCard label="Vehicle" value={e.vehicle ?? "Unassigned"} />
            <StatCard label="Cash with driver" value={formatINR(act.cash.closing)} tone={act.cash.closing > 0 ? "warning" : "good"} />
          </>
        ) : isGodown ? (
          <>
            <StatCard label="Assigned godowns" value={act.godowns.length} hint={act.godowns.map((g) => g.name).join(", ") || "All godowns"} />
            <StatCard label="Godown sales" value={formatINR(godownSalesTotal)} hint={`${act.godownSales.length} bills`} />
            <StatCard label="Waiting approval" value={godownWaiting} tone={godownWaiting > 0 ? "warning" : "good"} />
            <StatCard label="Purchases in" value={act.godownPurchases.length} />
          </>
        ) : (
          <>
            <StatCard label="Sales handled" value={formatINR(salesTotal)} hint={`${act.sales.length} bills`} />
            <StatCard label="Collections" value={formatINR(collectedTotal)} tone="good" hint={`${act.receipts.length} receipts`} />
            <StatCard label="Orders taken" value={act.orders.length} />
            <StatCard label="Cash in hand" value={formatINR(act.cash.closing)} />
          </>
        )}
      </StatRow>

      {me.role === "owner" && e.editable && (
        <div className="mb-4">
          <StaffEditor
            key={`${e.fullName}|${e.role}|${e.mobile}|${e.email ?? ""}|${e.designation}|${e.vehicleId ?? ""}|${e.assignedGodownIds.join(",")}|${(e.accessPaths ?? []).join(",")}`}
            person={{
              id: e.id,
              name: e.fullName,
              role: e.role,
              mobile: e.mobile,
              email: e.email,
              designation: e.designation,
              vehicleId: e.vehicleId,
              vehicleLabel: e.vehicle,
              godownIds: e.assignedGodownIds,
              accessPaths: e.accessPaths,
              editable: e.editable,
            }}
            vehicles={ownVehicles}
            godowns={godowns.map((g) => ({ id: g.id, name: g.name }))}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {e.target ? (
          <SectionCard title={`Targets · ${formatMonth(e.target.month)}`}>
            <div className="space-y-4">
              <TargetBar label="Sales" actual={e.target.salesActual} target={e.target.sales} elapsed={e.target.monthElapsed} />
              <TargetBar label="Collections" actual={e.target.collectionsActual} target={e.target.collections} elapsed={e.target.monthElapsed} />
            </div>
          </SectionCard>
        ) : (
          <SectionCard
            title="Cash & work"
            action={
              <ButtonLink href={`/money/cash/${e.id}`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
                Cash book
              </ButtonLink>
            }
          >
            <DetailList
              items={[
                { label: "Cash balance", value: formatINR(act.cash.closing) },
                { label: "Month advances", value: formatINR(act.cash.advances) },
                { label: "Month spent", value: formatINR(act.cash.spent) },
                ...(e.areas.length ? [{ label: "Areas", value: e.areas.join(", ") }] : []),
                ...(e.vehicle ? [{ label: "Vehicle", value: e.vehicle }] : []),
              ]}
            />
          </SectionCard>
        )}

        <RoleGuard roles={["owner", "office"]} fallback={<SectionCard title="Pay">Visible to the owner and office.</SectionCard>}>
          <SectionCard title="Pay and loans">
            <DetailList
              items={[
                { label: "Monthly salary", value: formatINR(e.monthlySalary) },
                { label: `${formatMonth(thisMonth)} net (to pay)`, value: slip && formatINR(slip.net) },
                { label: "Loan / advance balance", value: e.loanBalance ? <span className="text-warning">{formatINR(e.loanBalance)}</span> : "None" },
              ]}
            />
            <ButtonLink href={`/people/${e.id}?tab=salary`} variant="secondary" size="sm" trailingIcon={ChevronRight} className="mt-3">
              Salary & loans
            </ButtonLink>
          </SectionCard>
        </RoleGuard>

        {act.godowns.length > 0 && (
          <SectionCard
            title="Godowns managed"
            action={
              <ButtonLink href="/stock" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                Stock
              </ButtonLink>
            }
          >
            <ul className="divide-y divide-hairline">
              {act.godowns.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-2 py-2 text-[14px]">
                  <span className="font-medium text-ink">{g.name}</span>
                  <span className="text-ink-secondary">{g.place}</span>
                </li>
              ))}
            </ul>
          </SectionCard>
        )}
      </div>

      {/* Driver Trips */}
      {(isDriver || act.trips.length > 0) && (
        <SectionCard
          title={`Trips & deliveries (${act.trips.length})`}
          className="mt-4"
          action={
            e.vehicleId ? (
              <ButtonLink href={`/fleet/${e.vehicleId}`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
                {e.vehicle ?? "Vehicle"}
              </ButtonLink>
            ) : (
              <ButtonLink href={`/fleet/trips?driver=${e.id}`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
                Full trip list
              </ButtonLink>
            )
          }
        >
          {act.trips.length === 0 ? (
            <p className="text-[14px] text-ink-secondary">No trips recorded for this driver yet.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {act.trips.slice(0, 15).map((t) => (
                <li key={t.saleId}>
                  <Link href={`/sales/${t.saleId}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-card-subtle">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-ink">
                        {t.partyName} {t.destination ? `· ${t.destination}` : ""}
                      </span>
                      <span className="block text-[12.5px] text-ink-secondary">
                        {formatShortDate(t.date)} · {t.billNo ? `Bill #${t.billNo}` : "Request"} · {t.vehicleNo ?? "Own vehicle"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums text-[14px] text-ink">
                      <span className="block">{formatNumber(t.bags)} bags</span>
                      {t.freight > 0 && <span className="block text-[12px] text-ink-secondary">Freight {formatINR(t.freight)}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      )}

      {/* Godown Manager Sales & Purchases */}
      {(isGodown || act.godownSales.length > 0) && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <SectionCard
            title={`Godown sales (${act.godownSales.length})`}
            action={
              <ButtonLink href="/sales" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                Godown sales
              </ButtonLink>
            }
          >
            {act.godownSales.length === 0 ? (
              <p className="text-[14px] text-ink-secondary">No godown sales recorded yet.</p>
            ) : (
              <ul className="divide-y divide-hairline">
                {act.godownSales.slice(0, 12).map((s) => (
                  <li key={s.id}>
                    <Link href={`/sales/${s.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-card-subtle">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-ink">{s.partyName}</span>
                        <span className="block text-[12.5px] text-ink-secondary">
                          {s.billNo ? `#${s.billNo}` : "Request"} · {formatShortDate(s.date)} · {s.godownName} · {formatNumber(s.bags)} bags
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[14px] font-medium tabular-nums text-ink">{formatINR(s.total)}</span>
                        {s.status !== "saved" && <Chip tone={saleStatus[s.status].tone}>{saleStatus[s.status].label}</Chip>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard
            title={`Godown purchases (${act.godownPurchases.length})`}
            action={
              <ButtonLink href="/purchases" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                Purchases
              </ButtonLink>
            }
          >
            {act.godownPurchases.length === 0 ? (
              <p className="text-[14px] text-ink-secondary">No inward purchases for assigned godowns yet.</p>
            ) : (
              <ul className="divide-y divide-hairline">
                {act.godownPurchases.slice(0, 12).map((p) => (
                  <li key={p.id}>
                    <Link href={`/purchases/${p.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-card-subtle">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-ink">{p.companyName}</span>
                        <span className="block text-[12.5px] text-ink-secondary">
                          Purchase #{p.purchaseNo} · {formatShortDate(p.date)} · {p.godownName}
                        </span>
                      </span>
                      <span className="shrink-0 text-[14px] font-medium tabular-nums text-ink">{formatINR(p.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      )}

      {/* Sales, Collections & Orders for Office / Field / Admin */}
      {!isDriver && (act.sales.length > 0 || act.receipts.length > 0 || act.orders.length > 0) && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {act.sales.length > 0 && !isGodown && (
            <SectionCard
              title={`Sales & bills (${act.sales.length})`}
              action={
                <ButtonLink href="/sales" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                  All sales
                </ButtonLink>
              }
            >
              <ul className="divide-y divide-hairline">
                {act.sales.slice(0, 10).map((s) => (
                  <li key={s.id}>
                    <Link href={`/sales/${s.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-card-subtle">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-ink">{s.partyName}</span>
                        <span className="block text-[12.5px] text-ink-secondary">
                          {s.billNo ? `Bill #${s.billNo}` : "Request"} · {formatShortDate(s.date)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[14px] font-medium tabular-nums text-ink">{formatINR(s.total)}</span>
                        {s.status !== "saved" && <Chip tone={saleStatus[s.status].tone}>{saleStatus[s.status].label}</Chip>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {act.receipts.length > 0 && (
            <SectionCard
              title={`Collections recorded (${act.receipts.length})`}
              action={
                <ButtonLink href="/money" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                  Receipts
                </ButtonLink>
              }
            >
              <ul className="divide-y divide-hairline">
                {act.receipts.slice(0, 10).map((r) => (
                  <li key={r.id}>
                    <Link href={`/parties/${r.partyId}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-card-subtle">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-ink">{r.partyName}</span>
                        <span className="block text-[12.5px] text-ink-secondary">
                          Receipt #{r.receiptNo} · {formatShortDate(r.date)} · {paymentModeLabels[r.mode]}
                        </span>
                      </span>
                      <span className="shrink-0 text-[14px] font-medium tabular-nums text-good">{formatINR(r.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {act.orders.length > 0 && (
            <SectionCard
              title={`Orders (${act.orders.length})`}
              action={
                <ButtonLink href="/orders" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                  Orders
                </ButtonLink>
              }
            >
              <ul className="divide-y divide-hairline">
                {act.orders.slice(0, 10).map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-card-subtle">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium text-ink">{o.partyName}</span>
                        <span className="block text-[12.5px] text-ink-secondary">
                          Order #{o.orderNo} · {formatShortDate(o.date)}
                          {o.godownName ? ` · ${o.godownName}` : ""}
                        </span>
                      </span>
                      <Chip tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Chip>
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
        </div>
      )}

      {e.parties.length > 0 && (
        <SectionCard
          title={`Parties (${e.parties.length})`}
          className="mt-4"
          action={
            <ButtonLink href={`/people/${e.id}?tab=mapping`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Change mapping
            </ButtonLink>
          }
        >
          <ul className="divide-y divide-hairline">
            {e.parties.map((p) => (
              <li key={p.id}>
                <Link href={`/parties/${p.id}`} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-ink">{p.name}</span>
                    <span className="block text-[12px] text-ink-secondary">{p.place}</span>
                  </span>
                  {p.overdue30 > 0 && <Chip tone="warning">Overdue</Chip>}
                  <span className="text-[15px] tabular-nums text-ink">{formatBalance(p.balance)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {thisWeek.length > 0 && (
        <SectionCard
          title="Tour plan"
          className="mt-4"
          action={
            <ButtonLink href={`/people/${e.id}?tab=tours`} variant="secondary" size="sm" trailingIcon={ChevronRight}>
              All visits
            </ButtonLink>
          }
        >
          <ul className="divide-y divide-hairline">
            {thisWeek.map((v) => (
              <li key={v.id} className="flex items-center gap-3 py-2.5">
                <span className="w-16 shrink-0 text-[13px] text-ink-secondary">{formatShortDate(v.date)}</span>
                <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{v.partyName}</span>
                <Chip tone={v.status === "completed" ? "good" : v.status === "planned" ? "accent" : "warning"}>{v.status}</Chip>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      </>
      )}
    </>
  );
}

export default function EmployeePage(props: PageProps<"/people/[id]">) {
  return (
    <OwnerPage what="people records">
      <EmployeePageContent {...props} />
    </OwnerPage>
  );
}
