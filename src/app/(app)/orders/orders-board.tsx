"use client";

import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { DataTable } from "@/components/ui/data-table";
import { DataTools } from "@/components/ui/data-tools";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { EmergencyButton } from "@/components/ui/emergency-button";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import { RowActions } from "@/components/ui/row-actions";
import { useViewAs } from "@/lib/roles";
import { defaultPresets } from "@/lib/date-filter";
import type { Order, OrderStatus, Product } from "@/lib/data/types";
import { inDateFilter } from "@/lib/date-filter";
import { formatDate, formatShortDate } from "@/lib/format";
import { orderStatus } from "@/lib/labels";
import { describeQuantities } from "@/lib/quantities";
import { deleteOrderAction } from "./actions";

type Row = Omit<Order, "lines"> & { partyName: string; takenByName: string; lines: { productId: string; qty: number; dispatched: number }[] };
type View = "pending" | OrderStatus | "all";
type Sort = "newest" | "oldest" | "deliver";
const sortLabels: Record<Sort, string> = { newest: "Newest first", oldest: "Oldest first", deliver: "Delivery date, soonest" };

const isPending = (o: Row) => o.status === "new" || o.status === "confirmed" || o.status === "partly_dispatched";

export function OrdersBoard({ orders, products, today }: { orders: Row[]; products: Product[]; today: string }) {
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
  const viewOptions: { value: View; label: string }[] = [
    { value: "pending", label: `Pending (${orders.filter(isPending).length})` },
    { value: "new", label: `Waiting approval (${orders.filter((o) => o.status === "new").length})` },
    { value: "confirmed", label: `Confirmed (${orders.filter((o) => o.status === "confirmed").length})` },
    { value: "dispatched", label: "Dispatched" },
    { value: "all", label: "All orders" },
  ];
  const pendingLines = orders.filter(isPending).flatMap((o) => o.lines.map((l) => ({ productId: l.productId, qty: l.qty - l.dispatched })));
  const late = orders.filter((o) => isPending(o) && o.deliverBy && o.deliverBy < today);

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
          </>
        }
      >
        <SearchInput value={query} onChange={setQuery} placeholder="Search party, order no. or place" className="min-w-0 flex-1 md:w-80 md:flex-none" />
      </DataTools>

      <DataTable
        rows={rows}
        rowKey={(o) => o.id}
        rowHref={(o) => `/orders/${o.id}`}
        empty="No orders here."
        mobile={(o) => ({
          title: o.partyName,
          subtitle: `#${o.orderNo} · ${formatShortDate(o.date)} · ${describeQuantities(o.lines, products)}${o.deliverBy ? ` · by ${formatShortDate(o.deliverBy)}` : ""}`,
          meta: (
            <span className="flex items-center gap-2">
              <Chip tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Chip>
              {actions(o)}
            </span>
          ),
        })}
        columns={[
          { key: "no", header: "Order", cell: (o) => `#${o.orderNo}` },
          { key: "date", header: "Date", cell: (o) => formatDate(o.date), className: "whitespace-nowrap text-ink-secondary" },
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
    </div>
  );
}
