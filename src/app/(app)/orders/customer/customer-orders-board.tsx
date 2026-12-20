"use client";

import { Check, MapPin, PackageCheck, Phone, Store, Truck, Wallet, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatCard, StatRow } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/dialog";
import { SearchInput } from "@/components/ui/filters";
import { useToast } from "@/components/ui/toast";
import type { CatalogueProduct, Order, OrderPaymentStatus, OrderStatus } from "@/lib/data";
import { isOpenOrderStatus } from "@/lib/data/types";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { orderPaymentStatus, orderStatus } from "@/lib/labels";
import { lineQty } from "@/lib/quantities";
import { updateOrderPaymentAction, updateOrderStatusAction } from "../actions";

type CustomerOrderRow = Omit<Order, "lines"> & {
  partyName: string;
  takenByName: string;
  lines: { productId: string; qty: number; rate?: number; amount?: number; dispatched: number }[];
  bills: { id: string; billNo?: number; date: string; total: number }[];
};

type TabFilter = "action" | "review" | "progress" | "done" | "unpaid" | "all";

const WORKFLOW_STAGES: OrderStatus[] = ["new", "under_review", "confirmed", "processing", "dispatched", "completed"];

/**
 * Customer Orders admin board: review portal orders, check stock availability, advance fulfilment stages,
 * and track/update offline payment status separately from order status.
 */
export function CustomerOrdersBoard({
  orders,
  products,
}: {
  orders: CustomerOrderRow[];
  products: CatalogueProduct[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<TabFilter>("action");
  const [query, setQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CustomerOrderRow | null>(null);
  const [refDrafts, setRefDrafts] = useState<Record<string, string>>({});

  const customerOrders = [...orders]
    .filter((o) => o.source === "customer")
    .sort((a, b) => b.date.localeCompare(a.date) || b.orderNo - a.orderNo);

  const q = query.trim().toLowerCase();
  const filtered = customerOrders.filter((o) => {
    const pay = o.paymentStatus ?? "unpaid";
    const matchFilter =
      filter === "all"
        ? true
        : filter === "action"
          ? isOpenOrderStatus(o.status)
          : filter === "review"
            ? o.status === "new" || o.status === "under_review"
            : filter === "progress"
              ? o.status === "confirmed" || o.status === "processing" || o.status === "partly_dispatched"
              : filter === "done"
                ? o.status === "dispatched" || o.status === "completed" || o.status === "cancelled"
                : pay !== "paid" && o.status !== "cancelled";
    if (!matchFilter) return false;
    if (!q) return true;
    return `${o.partyName} ${o.orderNo} ${o.id} ${o.contactMobile ?? ""} ${o.destination ?? ""}`.toLowerCase().includes(q);
  });

  async function setStatus(orderId: string, next: OrderStatus) {
    setBusyKey(`${orderId}-status`);
    const res = await updateOrderStatusAction(orderId, next);
    setBusyKey(null);
    if (!res.ok) {
      toast(res.error ?? "Couldn't update order status", "error");
      return;
    }
    toast(`Order updated to ${orderStatus[next].label}`);
    router.refresh();
  }

  async function setPayment(order: CustomerOrderRow, next: OrderPaymentStatus) {
    setBusyKey(`${order.id}-pay`);
    const refVal = refDrafts[order.id] ?? order.paymentRef ?? "";
    const paidAmt =
      next === "paid"
        ? order.totalAmount ?? order.paidAmount ?? 0
        : next === "unpaid"
          ? 0
          : order.paidAmount;
    const res = await updateOrderPaymentAction(order.id, {
      paymentStatus: next,
      paidAmount: paidAmt,
      paymentRef: refVal,
    });
    setBusyKey(null);
    if (!res.ok) {
      toast(res.error ?? "Couldn't update payment status", "error");
      return;
    }
    toast(`Payment marked ${orderPaymentStatus[next].label}`);
    router.refresh();
  }

  const countNew = customerOrders.filter((o) => o.status === "new" || o.status === "under_review").length;
  const countOpen = customerOrders.filter((o) => o.status === "confirmed" || o.status === "processing" || o.status === "partly_dispatched").length;
  const countDone = customerOrders.filter((o) => o.status === "dispatched" || o.status === "completed").length;
  const countUnpaid = customerOrders.filter((o) => o.status !== "cancelled" && (o.paymentStatus ?? "unpaid") !== "paid").length;

  const filterChips: { key: TabFilter; label: string; count: number }[] = [
    { key: "action", label: "Open orders", count: countNew + countOpen },
    { key: "review", label: "New / Under Review", count: countNew },
    { key: "progress", label: "Confirmed / Processing", count: countOpen },
    { key: "done", label: "Dispatched / Done", count: countDone },
    { key: "unpaid", label: "Payment pending", count: countUnpaid },
    { key: "all", label: "All", count: customerOrders.length },
  ];

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="New / Under review" value={countNew} tone="warning" hint="waiting confirmation" />
        <StatCard label="Confirmed / Processing" value={countOpen} hint="in fulfilment" />
        <StatCard label="Dispatched / Completed" value={countDone} tone="good" />
        <StatCard label="Payment pending" value={countUnpaid} tone={countUnpaid > 0 ? "warning" : "good"} hint="offline payment tracking" />
      </StatRow>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {filterChips.map((c) => {
            const active = filter === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setFilter(c.key)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors ${
                  active ? "bg-ink font-semibold text-white" : "border border-hairline bg-card text-ink-secondary hover:text-ink"
                }`}
              >
                <span>{c.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${active ? "bg-white/20 text-white" : "bg-card-subtle text-ink-secondary"}`}>
                  {c.count}
                </span>
              </button>
            );
          })}
        </div>
        <SearchInput value={query} onChange={setQuery} placeholder="Search customer, order #, ID or phone" className="w-full sm:w-72" />
      </div>

      {filtered.length === 0 ? (
        <div className="surface px-5 py-12 text-center">
          <PackageCheck size={28} className="mx-auto text-ink-tertiary" aria-hidden />
          <p className="mt-2 text-[15px] font-medium text-ink">No customer orders match this filter</p>
          <p className="mt-1 text-[13px] text-ink-secondary">
            Orders placed by customers through the online portal will appear here automatically.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {filtered.map((o) => {
            const oState = orderStatus[o.status];
            const pState = orderPaymentStatus[o.paymentStatus ?? "unpaid"];
            const payStatus = o.paymentStatus ?? "unpaid";
            const busyStatus = busyKey === `${o.id}-status`;
            const busyPay = busyKey === `${o.id}-pay`;

            return (
              <li key={o.id} className="surface overflow-hidden p-4 md:p-5">
                {/* Header Row: Order ID + Statuses + Total */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3.5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/orders/${o.id}`} className="text-[16px] font-bold text-ink hover:text-accent hover:underline">
                        Order #{o.orderNo}
                      </Link>
                      <span className="rounded bg-card-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">{o.id}</span>
                      <Chip tone={oState.tone}>Order: {oState.label}</Chip>
                      <Chip tone={pState.tone}>Payment: {pState.label}</Chip>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-secondary">
                      <Link href={`/parties/${o.partyId}`} className="font-semibold text-link hover:underline">
                        {o.contactName || o.partyName}
                      </Link>
                      <span>{formatDate(o.date)}</span>
                      {o.contactMobile && (
                        <span className="inline-flex items-center gap-1">
                          <Phone size={12} aria-hidden />
                          {o.contactMobile}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
                        {o.fulfilment === "collection" ? (
                          <>
                            <Store size={13} className="text-accent" aria-hidden /> Self collection
                          </>
                        ) : (
                          <>
                            <Truck size={13} className="text-accent" aria-hidden /> Delivery
                          </>
                        )}
                      </span>
                      {o.destination && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} aria-hidden />
                          {o.destination}
                        </span>
                      )}
                      {o.deliverBy && <span>Needed by {formatDate(o.deliverBy)}</span>}
                    </div>
                    {o.remarks && <p className="text-[12.5px] italic text-ink-secondary">Note: &ldquo;{o.remarks}&rdquo;</p>}
                    {o.offer && (
                      <p className="w-fit rounded-full bg-good-soft px-2.5 py-0.5 text-[12.5px] font-medium text-good">
                        Offer: {o.offer.title} · {o.offer.text} (give it on the bill)
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-[11.5px] text-ink-secondary">Total amount</p>
                    <p className="text-[18px] font-bold tabular-nums text-ink">
                      {o.totalAmount ? formatINR(o.totalAmount) : "Price on confirm"}
                    </p>
                    <div className="mt-1 flex items-center justify-end gap-2">
                      <Link href={`/orders/${o.id}`} className="text-[12.5px] font-medium text-link hover:underline">
                        Full details
                      </Link>
                      {isOpenOrderStatus(o.status) && (
                        <Link href="/sales/new" className="text-[12.5px] font-medium text-accent hover:underline">
                          Make bill
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ordered Items & Live Product Availability Check */}
                <div className="mt-3 rounded-xl border border-hairline bg-card-subtle/50 p-3">
                  <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink-secondary">
                    Items & availability verification
                  </p>
                  <ul className="divide-y divide-hairline/70">
                    {o.lines.map((l) => {
                      const prod = products.find((p) => p.id === l.productId);
                      const stockQty = prod?.stockQty ?? null;
                      const unitPrice = l.rate ?? prod?.price;
                      const lineTotal = l.amount ?? (unitPrice ? Math.round(unitPrice * l.qty * 100) / 100 : undefined);
                      const okStock = stockQty === null ? prod?.inStock ?? true : stockQty >= l.qty - l.dispatched;
                      return (
                        <li key={l.productId} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-medium text-ink">
                              {prod?.name ?? l.productId}{" "}
                              <span className="font-normal text-ink-secondary">
                                × {lineQty(l.qty, prod)}
                              </span>
                            </p>
                            <p className="text-[12px] text-ink-secondary">
                              {unitPrice ? `${formatINR(unitPrice)} / ${prod?.unit ?? "unit"}` : "Rate not set"}
                              {lineTotal ? ` = ${formatINR(lineTotal)}` : ""}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                              okStock ? "bg-good-soft text-good" : "bg-danger-soft text-danger"
                            }`}
                          >
                            {stockQty !== null
                              ? `Stock: ${formatNumber(stockQty)} ${prod?.unit ?? "units"}`
                              : prod?.inStock
                                ? "Available"
                                : "Out of stock"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Separate Controls: Order Progress Stages & Offline Payment Status */}
                <div className="mt-3.5 grid gap-3 lg:grid-cols-[1fr_auto]">
                  <div className="space-y-1.5">
                    <p className="text-[12px] font-medium text-ink-secondary">Update order stage</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {WORKFLOW_STAGES.map((stage) => {
                        const active = o.status === stage;
                        return (
                          <button
                            key={stage}
                            type="button"
                            disabled={busyStatus}
                            onClick={() => setStatus(o.id, stage)}
                            className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] transition-colors ${
                              active
                                ? "bg-accent font-semibold text-white"
                                : "border border-hairline bg-card text-ink-secondary hover:bg-card-subtle hover:text-ink"
                            }`}
                          >
                            {active && <Check size={12} aria-hidden />}
                            {orderStatus[stage].label}
                          </button>
                        );
                      })}
                      {o.status !== "cancelled" && (
                        <button
                          type="button"
                          disabled={busyStatus}
                          onClick={() => setCancelTarget(o)}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-danger/30 bg-danger-soft/50 px-3 text-[12px] font-medium text-danger hover:bg-danger-soft"
                        >
                          <X size={12} aria-hidden />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-hairline bg-card-subtle/60 p-2.5 lg:min-w-[330px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 text-[12px] font-medium text-ink-secondary">
                        <Wallet size={13} aria-hidden />
                        Offline payment status
                      </span>
                      {o.paymentRef && <span className="truncate text-[11px] text-ink-tertiary">Ref: {o.paymentRef}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(["unpaid", "partial", "paid"] as OrderPaymentStatus[]).map((ps) => {
                        const active = payStatus === ps;
                        return (
                          <button
                            key={ps}
                            type="button"
                            disabled={busyPay}
                            onClick={() => setPayment(o, ps)}
                            className={`h-7 rounded-lg px-2.5 text-[11.5px] font-semibold transition-colors ${
                              active ? "bg-ink text-white" : "border border-hairline bg-card text-ink-secondary hover:text-ink"
                            }`}
                          >
                            {orderPaymentStatus[ps].label}
                          </button>
                        );
                      })}
                      <input
                        type="text"
                        placeholder="Receipt / Ref"
                        value={refDrafts[o.id] ?? o.paymentRef ?? ""}
                        onChange={(e) => setRefDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))}
                        aria-label={`Payment reference for order ${o.orderNo}`}
                        className="h-7 min-w-[110px] flex-1 rounded-lg border border-divider bg-card px-2 text-[11.5px] text-ink focus:border-accent focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={cancelTarget ? `Cancel Order #${cancelTarget.orderNo}?` : "Cancel order?"}
        text="The customer will see this order marked as Cancelled in My Orders."
        keepLabel="Keep order"
        confirmLabel="Cancel order"
        onConfirm={() => {
          if (cancelTarget) {
            const id = cancelTarget.id;
            setCancelTarget(null);
            void setStatus(id, "cancelled");
          }
        }}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}
