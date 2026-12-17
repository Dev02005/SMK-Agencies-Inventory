"use client";

import { CalendarCheck, ChevronRight, ClipboardList, IdCard, ReceiptText, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import type { EmployeeAnalyticsData, EmployeeAnalyticsPerson } from "@/lib/data";
import type { Role } from "@/lib/data/types";
import { defaultPresets, inDateFilter } from "@/lib/date-filter";
import type { TableData } from "@/lib/export/table";
import { formatINR, formatNumber } from "@/lib/format";
import { roleLabels } from "@/lib/labels";
import { ProportionList, SLICE_COLORS, SwitchableChart, type BarItem } from "../analytics-charts";
import { AnalyticsDownload } from "../analytics-download";

type RoleFilter = "all" | Role;
type SortBy = "sales" | "collections" | "attendance" | "orders" | "cash" | "name";

type EmployeeRow = EmployeeAnalyticsPerson & {
  salesAmount: number;
  salesCount: number;
  salesMT: number;
  salesBags: number;
  collectionsAmount: number;
  receiptsCount: number;
  ordersCount: number;
  attPresent: number;
  attHalf: number;
  attLeave: number;
  attAbsent: number;
  attWaiting: number;
  attTotal: number;
};

const mtText = (n: number) => `${formatNumber(n, 1)} MT`;

export function EmployeesAnalyticsBoard({ data }: { data: EmployeeAnalyticsData }) {
  const { filter } = useDateFilterControl(defaultPresets);
  const boardRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("sales");

  const activeFilters = (roleFilter !== "all" ? 1 : 0) + (sortBy !== "sales" ? 1 : 0);

  function clearAll() {
    setRoleFilter("all");
    setSortBy("sales");
    setQuery("");
  }

  const rows: EmployeeRow[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const periodSales = data.sales.filter((s) => inDateFilter(s.date, filter));
    const periodReceipts = data.receipts.filter((r) => inDateFilter(r.date, filter));
    const periodOrders = data.orders.filter((o) => inDateFilter(o.date, filter));
    const periodAtt = data.attendance.filter((a) => inDateFilter(a.date, filter));

    const computed = data.employees
      .filter((emp) => {
        if (roleFilter !== "all" && emp.role !== roleFilter) return false;
        if (!q) return true;
        const hay = `${emp.name} ${emp.designation} ${roleLabels[emp.role]} ${emp.vehicle ?? ""} ${emp.areas.join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
      .map((emp) => {
        const godownSet = new Set(emp.assignedGodownIds);
        const empSales = periodSales.filter((s) => {
          if (emp.role === "driver") return s.driverId === emp.id || s.createdBy === emp.id;
          if (emp.role === "godown") return (s.godownId && godownSet.has(s.godownId)) || s.createdBy === emp.id;
          return s.createdBy === emp.id || s.assignedTo === emp.id || (s.godownId ? godownSet.has(s.godownId) : false);
        });
        const empReceipts = periodReceipts.filter((r) => r.collectedBy === emp.id);
        const empOrders = periodOrders.filter(
          (o) => o.takenBy === emp.id || (o.godownId ? godownSet.has(o.godownId) : false),
        );
        const empAtt = periodAtt.filter((a) => a.profileId === emp.id);

        return {
          ...emp,
          salesAmount: empSales.reduce((sum, x) => sum + x.total, 0),
          salesCount: empSales.length,
          salesMT: empSales.reduce((sum, x) => sum + x.mt, 0),
          salesBags: empSales.reduce((sum, x) => sum + x.bags, 0),
          collectionsAmount: empReceipts.reduce((sum, x) => sum + x.amount, 0),
          receiptsCount: empReceipts.length,
          ordersCount: empOrders.length,
          attPresent: empAtt.filter((a) => a.status === "present").length,
          attHalf: empAtt.filter((a) => a.status === "half").length,
          attLeave: empAtt.filter((a) => a.status === "leave").length,
          attAbsent: empAtt.filter((a) => a.status === "absent").length,
          attWaiting: empAtt.filter((a) => !a.verified).length,
          attTotal: empAtt.length,
        };
      });

    computed.sort((a, b) => {
      if (sortBy === "collections") return b.collectionsAmount - a.collectionsAmount || b.salesAmount - a.salesAmount;
      if (sortBy === "attendance") return b.attPresent - a.attPresent || b.attTotal - a.attTotal;
      if (sortBy === "orders") return b.ordersCount - a.ordersCount || b.salesAmount - a.salesAmount;
      if (sortBy === "cash") return b.cashClosing - a.cashClosing;
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return b.salesAmount - a.salesAmount || b.collectionsAmount - a.collectionsAmount;
    });

    return computed;
  }, [data, filter, roleFilter, sortBy, query]);

  const summary = useMemo(() => {
    const periodSales = data.sales.filter((s) => inDateFilter(s.date, filter));
    const periodReceipts = data.receipts.filter((r) => inDateFilter(r.date, filter));
    const matchingIds = new Set(rows.map((r) => r.id));

    // Unique firm-wide totals (to avoid double counting when one bill has creator + mapped manager).
    const teamSales = periodSales.filter((s) => matchingIds.has(s.createdBy) || (s.assignedTo && matchingIds.has(s.assignedTo)) || (s.driverId && matchingIds.has(s.driverId)));
    const teamReceipts = periodReceipts.filter((r) => r.collectedBy && matchingIds.has(r.collectedBy));

    const totalSales = teamSales.reduce((sum, s) => sum + s.total, 0);
    const totalCollections = teamReceipts.reduce((sum, r) => sum + r.amount, 0);
    const totalOrders = rows.reduce((sum, r) => sum + r.ordersCount, 0);
    const totalCash = rows.reduce((sum, r) => sum + Math.max(r.cashClosing, 0), 0);

    const attPresent = rows.reduce((sum, r) => sum + r.attPresent, 0);
    const attHalf = rows.reduce((sum, r) => sum + r.attHalf, 0);
    const attLeave = rows.reduce((sum, r) => sum + r.attLeave, 0);
    const attAbsent = rows.reduce((sum, r) => sum + r.attAbsent, 0);
    const attWaiting = rows.reduce((sum, r) => sum + r.attWaiting, 0);
    const attTotal = rows.reduce((sum, r) => sum + r.attTotal, 0);
    const presentPct = attTotal > 0 ? Math.round(((attPresent + attHalf * 0.5) / attTotal) * 100) : 0;

    const salesItems: BarItem[] = rows
      .filter((r) => r.salesAmount > 0)
      .slice(0, 8)
      .map((r) => ({
        key: r.id,
        label: r.name,
        value: r.salesAmount,
        meta: `${r.salesCount} ${r.salesCount === 1 ? "bill" : "bills"} · ${mtText(r.salesMT)}`,
        href: `/people/${r.id}`,
      }));

    const collectionItems: BarItem[] = [...rows]
      .sort((a, b) => b.collectionsAmount - a.collectionsAmount)
      .filter((r) => r.collectionsAmount > 0)
      .slice(0, 8)
      .map((r) => ({
        key: r.id,
        label: r.name,
        value: r.collectionsAmount,
        meta: `${r.receiptsCount} ${r.receiptsCount === 1 ? "receipt" : "receipts"}`,
        href: `/people/${r.id}`,
      }));

    const cashItems: BarItem[] = [...rows]
      .sort((a, b) => b.cashClosing - a.cashClosing)
      .filter((r) => r.cashClosing > 0)
      .slice(0, 8)
      .map((r) => ({
        key: r.id,
        label: r.name,
        value: r.cashClosing,
        meta: r.designation,
        href: `/money/cash/${r.id}`,
      }));

    return {
      totalSales,
      billsCount: teamSales.length,
      totalCollections,
      receiptsCount: teamReceipts.length,
      totalOrders,
      totalCash,
      attPresent,
      attHalf,
      attLeave,
      attAbsent,
      attWaiting,
      attTotal,
      presentPct,
      salesItems,
      collectionItems,
      cashItems,
    };
  }, [data, filter, rows]);

  const exportTables = (): TableData[] => {
    const inr = (label: string) => ({ label, kind: "inr" as const });
    const num = (label: string) => ({ label, kind: "number" as const });
    return [
      {
        title: "Employee performance",
        columns: [
          { label: "Employee" },
          { label: "Role" },
          { label: "Designation" },
          num("Bills"),
          inr("Sales"),
          num("Receipts"),
          inr("Collections"),
          num("Orders"),
          num("Present days"),
          inr("Cash balance"),
        ],
        rows: rows.map((r) => [
          r.name,
          roleLabels[r.role],
          r.designation,
          r.salesCount,
          r.salesAmount,
          r.receiptsCount,
          r.collectionsAmount,
          r.ordersCount,
          r.attPresent,
          r.cashClosing,
        ]),
      },
      {
        title: "Attendance summary",
        columns: [{ label: "Employee" }, num("Present"), num("Half day"), num("Leave"), num("Absent"), num("Waiting approval")],
        rows: rows.map((r) => [r.name, r.attPresent, r.attHalf, r.attLeave, r.attAbsent, r.attWaiting]),
      },
    ];
  };

  return (
    <div ref={boardRef} className="space-y-5">
      {/* Toolbar: Filter & sort (Pick a day / From – to), Search, and Download */}
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-[12px] font-medium text-ink-tertiary">Period</p>
          <p className="text-[15px] font-semibold text-ink">{filter.label}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-export-skip>
          <SearchInput value={query} onChange={setQuery} placeholder="Search employee, role or vehicle" className="w-full sm:w-64" />
          <ListFilterSort presets={defaultPresets} active={activeFilters} onClear={clearAll} result={`${rows.length} employees`}>
            <FilterSection title="Role" changed={roleFilter !== "all"}>
              <Choices<RoleFilter>
                label="Role"
                value={roleFilter}
                onChange={setRoleFilter}
                options={[
                  { value: "all", label: "All roles" },
                  { value: "owner", label: "Owner / Admin" },
                  { value: "office", label: roleLabels.office },
                  { value: "field", label: roleLabels.field },
                  { value: "godown", label: roleLabels.godown },
                  { value: "driver", label: roleLabels.driver },
                ]}
              />
            </FilterSection>

            <FilterSection title="Sort by" changed={sortBy !== "sales"}>
              <Choices<SortBy>
                label="Sort by"
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { value: "sales", label: "Sales billed (high–low)" },
                  { value: "collections", label: "Collections (high–low)" },
                  { value: "attendance", label: "Attendance present (high–low)" },
                  { value: "orders", label: "Orders taken (high–low)" },
                  { value: "cash", label: "Cash in hand (high–low)" },
                  { value: "name", label: "Name (A–Z)" },
                ]}
              />
            </FilterSection>
          </ListFilterSort>
          <AnalyticsDownload target={boardRef} subtitle={`Employees · ${filter.label}`} tables={exportTables} />
        </div>
      </div>

      {/* Employee KPI Summary */}
      <StatRow>
        <StatCard label="Employees" value={rows.length} hint={`${summary.totalOrders} orders taken`} />
        <StatCard label="Sales handled" value={formatINR(summary.totalSales)} hint={`${summary.billsCount} bills in period`} />
        <StatCard
          label="Collections"
          value={formatINR(summary.totalCollections)}
          tone="good"
          hint={`${summary.receiptsCount} receipts recorded`}
        />
        <StatCard
          label="Attendance"
          value={summary.attTotal > 0 ? `${summary.presentPct}%` : "No marks"}
          tone={summary.attWaiting > 0 ? "warning" : "good"}
          hint={
            summary.attTotal > 0
              ? `${summary.attPresent} full · ${summary.attWaiting} waiting`
              : "No attendance marks in period"
          }
        />
      </StatRow>

      {/* Sales & Collections Comparison */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard title="Sales handled by employee" icon={ReceiptText} iconTone="accent">
          <SwitchableChart
            title="By employee"
            slices={summary.salesItems.map((b, i) => ({ key: b.key, label: b.label, value: b.value, color: SLICE_COLORS[i % SLICE_COLORS.length] }))}
            label="Sales by employee"
            empty="No sales recorded by matched employees in this period."
            defaultView="bar"
            bar={
              <ProportionList
                items={summary.salesItems}
                total={summary.totalSales || 1}
                barColor="bg-accent"
                empty="No sales recorded by matched employees in this period."
              />
            }
          />
        </SectionCard>

        <SectionCard title="Collections recorded by employee" icon={Wallet} iconTone="good">
          <SwitchableChart
            title="By collector"
            slices={summary.collectionItems.map((b, i) => ({ key: b.key, label: b.label, value: b.value, color: SLICE_COLORS[i % SLICE_COLORS.length] }))}
            label="Collections by employee"
            empty="No receipts collected in this period."
            defaultView="bar"
            bar={
              <ProportionList
                items={summary.collectionItems}
                total={summary.totalCollections || 1}
                barColor="bg-good"
                empty="No receipts collected in this period."
              />
            }
          />
        </SectionCard>
      </div>

      {/* Attendance Breakdown & Staff Cash */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard
          title="Attendance in period"
          icon={CalendarCheck}
          iconTone="sky"
          action={
            <ButtonLink href="/attendance" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Attendance
            </ButtonLink>
          }
        >
          {summary.attTotal === 0 ? (
            <p className="py-2 text-[14px] text-ink-secondary">No attendance entries in this period.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-good-soft p-3">
                <p className="text-[12px] text-good">Full day</p>
                <p className="mt-0.5 text-[20px] font-semibold tabular-nums text-good">{summary.attPresent}</p>
              </div>
              <div className="rounded-xl bg-accent-soft p-3">
                <p className="text-[12px] text-accent">Half day</p>
                <p className="mt-0.5 text-[20px] font-semibold tabular-nums text-accent">{summary.attHalf}</p>
              </div>
              <div className="rounded-xl bg-card-subtle p-3">
                <p className="text-[12px] text-ink-secondary">Leave</p>
                <p className="mt-0.5 text-[20px] font-semibold tabular-nums text-ink">{summary.attLeave}</p>
              </div>
              <div className="rounded-xl bg-danger-soft p-3">
                <p className="text-[12px] text-danger">Absent</p>
                <p className="mt-0.5 text-[20px] font-semibold tabular-nums text-danger">{summary.attAbsent}</p>
              </div>
            </div>
          )}
          {summary.attWaiting > 0 && (
            <p className="mt-3 rounded-xl bg-warning-soft px-3 py-2 text-[13px] font-medium text-warning">
              {summary.attWaiting} {summary.attWaiting === 1 ? "entry" : "entries"} waiting admin authorisation
            </p>
          )}
        </SectionCard>

        <SectionCard
          title="Cash in hand with staff"
          icon={ClipboardList}
          iconTone="amber"
          action={
            <ButtonLink href="/money/cash" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Staff cash
            </ButtonLink>
          }
        >
          <ProportionList
            items={summary.cashItems}
            total={summary.totalCash || 1}
            barColor="bg-[#e07b0a]"
            empty="No cash held by staff right now."
          />
        </SectionCard>
      </div>

      {/* Individual Employee Performance List */}
      <SectionCard
        title={`Individual performance (${rows.length})`}
        icon={IdCard}
        iconTone="purple"
        action={
          <ButtonLink href="/people" variant="secondary" size="sm" trailingIcon={ChevronRight}>
            Directory
          </ButtonLink>
        }
      >
        {rows.length === 0 ? (
          <div className="flex items-center gap-2 py-4 text-[14px] text-ink-secondary">
            <Users size={16} aria-hidden />
            <span>No employees match this search or filter.</span>
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {rows.map((e) => {
              const targetPct = e.targetSales > 0 ? Math.min(999, Math.round((e.salesAmount / e.targetSales) * 100)) : null;
              return (
                <li key={e.id}>
                  <Link href={`/people/${e.id}`} className="flex flex-col gap-2 py-3 transition-colors hover:bg-card-subtle sm:flex-row sm:items-center sm:justify-between sm:px-2 sm:rounded-xl">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-semibold text-ink">{e.name}</span>
                        <Chip tone={e.role === "owner" ? "accent" : "neutral"}>{roleLabels[e.role]}</Chip>
                        {targetPct !== null && (
                          <Chip tone={targetPct >= 100 ? "good" : "warning"}>{targetPct}% of target</Chip>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-ink-secondary">
                        {[
                          e.designation,
                          e.vehicle,
                          e.partiesCount > 0 ? `${e.partiesCount} parties` : "",
                          e.godownsCount > 0 ? `${e.godownsCount} godowns` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] tabular-nums">
                      <div>
                        <span className="block text-[11px] text-ink-tertiary">Sales ({e.salesCount})</span>
                        <span className="font-semibold text-ink">{formatINR(e.salesAmount)}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-ink-tertiary">Collections ({e.receiptsCount})</span>
                        <span className="font-semibold text-good">{formatINR(e.collectionsAmount)}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-ink-tertiary">Orders</span>
                        <span className="font-medium text-ink">{e.ordersCount}</span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-ink-tertiary">Attendance</span>
                        <span className="font-medium text-ink">
                          {e.attPresent}/{e.attTotal}
                          {e.attWaiting > 0 ? <span className="text-warning"> ({e.attWaiting}w)</span> : ""}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-ink-tertiary">Cash</span>
                        <span className="font-medium text-ink">{formatINR(e.cashClosing)}</span>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
