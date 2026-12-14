"use client";

import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { EmergencyButton } from "@/components/ui/emergency-button";
import { GodownGroup } from "@/components/ui/godown-group";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import { JumpToRecentButton } from "@/components/ui/jump-to-recent";
import { RowActions } from "@/components/ui/row-actions";
import { RECENT_COUNT, RecentList } from "@/components/ui/recent-list";
import { useViewAs } from "@/lib/roles";
import { defaultPresets } from "@/lib/date-filter";
import type { Order, OrderStatus, Product } from "@/lib/data/types";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatShortDate } from "@/lib/format";
import { orderStatus } from "@/lib/labels";
import { describeQuantities, lineQty } from "@/lib/quantities";
import { variantOf } from "@/lib/product-options";
import { deleteOrderAction } from "./actions";

type Row = Omit<Order, "lines"> & { partyName: string; takenByName: string; lines: { productId: string; qty: number; dispatched: number }[] };
type View = "pending" | OrderStatus | "all";
type Sort = "newest" | "oldest" | "deliver";
const sortLabels: Record<Sort, string> = { newest: "Newest first", oldest: "Oldest first", deliver: "Delivery date, soonest" };

const isPending = (o: Row) => o.status === "new" || o.status === "confirmed" || o.status === "partly_dispatched";

/** Orders: on the main page only the latest, with See all; on See all every order, with filters (This month first). */
export function OrdersBoard({ orders, products, today, recent = false }: { orders: Row[]; products: Product[]; today: string; recent?: boolean }) {
  const [role] = useViewAs();
  // Edit for everyone who takes orders; Delete for an admin (the owner role).
  const actions = (o: Row) => (
    <RowActions
      what={`Order #${o.orderNo}`}
      // Staff change an order only while it waits for approval; an admin while it is still open.
      editHref={o.status === "dispatched" || o.status === "cancelled" || (role !== "owner" && o.status !== "new") ? undefined : `/orders/${o.id}/edit`}
      onDelete={role === "owner" ? () => deleteOrderAction(o.id) : undefined}
    />
  );
  const [view, setView] = useState<View>("pending");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("oldest");
  const dateControl = useDateFilterControl(defaultPresets);
  const dates = dateControl.filter;
  // Emergency: every order waiting for an admin's approval, from any date; tap again to go back.
  const waitingCount = orders.filter((o) => o.status === "new").length;
  const emergency = view === "new" && dates.kind === "all";
  const toggleEmergency = () => {
    if (emergency) {
      setView("pending");
      dateControl.go({ preset: defaultPresets[0] });
    } else {
      setView("new");
      setQuery("");
      dateControl.go({ preset: "all" });
    }
  };
  const q = query.trim().toLowerCase();
  const rows = orders.filter(
    (o) =>
      inDateFilter(o.date, dates) &&
      (view === "all" ? true : view === "pending" ? isPending(o) : o.status === view) &&
      (!q || `${o.partyName} ${o.orderNo} ${o.destination ?? ""}`.toLowerCase().includes(q)),
  ).sort((a, b) =>
    sort === "deliver"
      ? (a.deliverBy ?? "9999").localeCompare(b.deliverBy ?? "9999") || a.date.localeCompare(b.date)
      : (sort === "oldest" ? 1 : -1) * (a.date.localeCompare(b.date) || a.orderNo - b.orderNo),
  );
  // Grouped by the delivery date (the day placed, for an order with none set), oldest or newest first.
  const groupDate = (o: Row) => o.deliverBy || o.date;
  const dayDir = sort === "newest" ? -1 : 1;
  const days = [...new Set(rows.map(groupDate))]
    .sort((a, b) => dayDir * a.localeCompare(b))
    .map((date) => ({ date, list: rows.filter((o) => groupDate(o) === date) }));
  const topItems = (list: Row[]) => {
    const qty = new Map<string, number>();
    for (const l of list.flatMap((o) => o.lines)) qty.set(l.productId, (qty.get(l.productId) ?? 0) + l.qty);
    return [...qty]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, n]) => {
        const p = products.find((x) => x.id === id);
        return { label: p ? variantOf(p) : "Item", qty: lineQty(n, p) };
      });
  };
  const viewOptions: { value: View; label: string }[] = [
    { value: "pending", label: `Pending (${orders.filter(isPending).length})` },
    { value: "new", label: `Waiting approval (${orders.filter((o) => o.status === "new").length})` },
    { value: "confirmed", label: `Confirmed (${orders.filter((o) => o.status === "confirmed").length})` },
    { value: "dispatched", label: "Dispatched" },
    { value: "all", label: "All orders" },
  ];
  const pendingLines = orders.filter(isPending).flatMap((o) => o.lines.map((l) => ({ productId: l.productId, qty: l.qty - l.dispatched })));
  const late = orders.filter((o) => isPending(o) && o.deliverBy && o.deliverBy < today);

  // One table: each day's orders, and the Recent table under the list (`flat`, with each order's date).
  const table = (list: Row[], flat = false) => (
    <DataTable
      rows={list}
      rowKey={(o) => o.id}
      rowHref={(o) => `/orders/${o.id}`}
      empty="No orders here."
      mobile={(o) => ({
        title: o.partyName,
        subtitle: `#${o.orderNo} · ${flat ? `${formatShortDate(o.date)} · ` : ""}${describeQuantities(o.lines, products)}${o.deliverBy ? ` · by ${formatShortDate(o.deliverBy)}` : ""}`,
        meta: (
          <span className="flex items-center gap-2">
            <Chip tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Chip>
            {actions(o)}
          </span>
        ),
      })}
      columns={[
        {
          // In a day's table the day is the heading; the flat list shows each order's date under its number.
          key: "no",
          header: flat ? "Order / date" : "Order",
          cell: (o) =>
            flat ? (
              <div className="py-0.5">
                <span className="font-medium text-ink">#{o.orderNo}</span>
                <span className="block whitespace-nowrap text-ink-secondary">{formatShortDate(o.date)}</span>
              </div>
            ) : (
              `#${o.orderNo}`
            ),
        },
        { key: "party", header: "Party", cell: (o) => o.partyName },
        { key: "qty", header: "Quantity", cell: (o) => describeQuantities(o.lines, products), className: "whitespace-nowrap text-ink-secondary" },
        {
          key: "by",
          header: "Deliver by",
          cell: (o) =>
            o.deliverBy ? <span className={isPending(o) && o.deliverBy < today ? "text-danger" : "text-ink-secondary"}>{formatShortDate(o.deliverBy)}</span> : "–",
          className: "whitespace-nowrap",
        },
        { key: "taken", header: "Placed by", cell: (o) => o.takenByName, className: "hidden text-ink-secondary lg:table-cell" },
        { key: "status", header: "", cell: (o) => <Chip tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Chip> },
        { key: "actions", header: "", srHeader: "Edit or delete", align: "right", cell: (o) => actions(o) },
      ]}
    />
  );

  // Main page, under the list: the latest orders, newest first, from any date; every one, with filters, is on See all.
  const latest = recent ? [...orders].sort((a, b) => b.date.localeCompare(a.date) || b.orderNo - a.orderNo).slice(0, RECENT_COUNT) : [];


  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="New today" value={orders.filter((o) => o.status === "new" && o.date === today).length} tone="warning" hint="to confirm" />
        <StatCard label="Waiting to send" value={orders.filter(isPending).length} hint={describeQuantities(pendingLines, products) || "nothing"} />
        <StatCard label="Past delivery date" value={late.length} tone={late.length ? "danger" : "good"} />
      </StatRow>

      {/* One Filter & sort button: dates, order and which orders; then search and Download. */}
      <DataTools
        title="Orders"
        filters={
          <>
          <ListFilterSort
            presets={defaultPresets}
            active={(view !== "pending" ? 1 : 0) + (sort !== "oldest" ? 1 : 0)}
            onClear={() => {
              setView("pending");
              setSort("oldest");
            }}
            result={`Show ${rows.length} ${rows.length === 1 ? "order" : "orders"}`}
          >
            <FilterSection title="Sort by" summary={sortLabels[sort]} changed={sort !== "oldest"}>
              <Choices<Sort> label="Sort by" value={sort} onChange={setSort} options={(Object.keys(sortLabels) as Sort[]).map((s) => ({ value: s, label: sortLabels[s] }))} />
            </FilterSection>
            <FilterSection title="Show" summary={viewOptions.find((o) => o.value === view)?.label} changed={view !== "pending"}>
              <Choices<View> label="Show" value={view} onChange={setView} options={viewOptions} />
            </FilterSection>
          </ListFilterSort>
          <EmergencyButton count={waitingCount} active={emergency} onClick={toggleEmergency} what={waitingCount === 1 ? "order" : "orders"} />
          {recent && <JumpToRecentButton anchor="recent-orders" what="orders" />}
          </>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search party, order no. or place" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>

      {rows.length === 0 && <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No orders here.</div>}
      {/* One table per day, as godowns on Godown sales: only days with orders, in the chosen order; one open at a time. */}
      {days.map(({ date, list }, i) => {
        const waitingHere = list.filter((o) => o.status === "new").length;
        return (
          <GodownGroup
            key={date}
            name={formatDate(date)}
            icon={CalendarDays}
            top={topItems(list)}
            line={`${list.length} ${list.length === 1 ? "order" : "orders"}`}
            warning={waitingHere > 0 ? `${waitingHere} waiting approval` : undefined}
            value={describeQuantities(list.flatMap((o) => o.lines), products) || "–"}
            valueLabel="ordered"
            defaultOpen={i === 0}
          >
            {table(list)}
          </GodownGroup>
        );
      })}
      {recent && (
        <RecentList
          id="recent-orders"
          title="Recent orders"
          shown={latest.length}
          total={orders.length}
          seeAllHref="/orders/all"
          seeAllLabel="See all orders"
        >
          {latest.length ? table(latest, true) : <div className="surface px-5 py-12 text-center text-[15px] text-ink-secondary">No orders yet.</div>}
        </RecentList>
      )}
    </div>
  );
}
