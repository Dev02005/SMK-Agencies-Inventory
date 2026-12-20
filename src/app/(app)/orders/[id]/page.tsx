import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, DetailList, ListSkeleton, SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { PageHeader } from "@/components/ui/page-header";
import { RoleGuard } from "@/components/ui/sub-nav";
import { getCatalogueProducts, getGodowns, getOrder } from "@/lib/data";
import { isOpenOrderStatus } from "@/lib/data/types";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { orderPaymentStatus, orderStatus } from "@/lib/labels";
import { lineQty } from "@/lib/quantities";
import { CancelOrderButton, ConfirmOrderButton, OrderPaymentControl, OrderStageSelector } from "./order-status-buttons";

export const metadata: Metadata = { title: "Order" };

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <div className="animate-fade-up">
      <BackLink href="/orders">Orders</BackLink>
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <OrderDetail params={params} />
      </Suspense>
    </div>
  );
}

async function OrderDetail({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  const [order, products, godowns] = await Promise.all([getOrder(id), getCatalogueProducts(), getGodowns()]);
  if (!order) notFound();
  const status = orderStatus[order.status];
  const payState = orderPaymentStatus[order.paymentStatus ?? "unpaid"];
  const open = isOpenOrderStatus(order.status);

  return (
    <>
      <PageHeader
        title={`Order #${order.orderNo}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            {formatDate(order.date)} ·{" "}
            <Link href={`/parties/${order.partyId}`} className="text-link hover:underline">
              {order.partyName}
            </Link>
            <Chip tone={status.tone}>Order: {status.label}</Chip>
            <Chip tone={payState.tone}>Payment: {payState.label}</Chip>
          </span>
        }
        actions={
          <>
            {(order.status === "new" || order.status === "under_review") && (
              <RoleGuard roles={["owner", "office", "godown", "field"]} fallback={<></>}>
                <ConfirmOrderButton orderId={order.id} />
              </RoleGuard>
            )}
            {open && (
              <RoleGuard roles={order.status === "new" ? ["owner", "office", "field", "godown"] : ["owner", "office"]} fallback={<></>}>
                <ButtonLink href={`/orders/${order.id}/edit`} variant="secondary" icon={Pencil}>
                  Edit
                </ButtonLink>
              </RoleGuard>
            )}
            {open && <ButtonLink href="/sales/new">Make bill and send</ButtonLink>}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionCard title="Ordered items & stock availability">
            <ul className="divide-y divide-hairline">
              {order.lines.map((l) => {
                const p = products.find((x) => x.id === l.productId);
                const left = l.qty - l.dispatched;
                const stockQty = p?.stockQty ?? null;
                const stockEnough = stockQty === null ? p?.inStock ?? true : stockQty >= left;
                return (
                  <li key={l.productId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium text-ink">{p?.name ?? l.productId}</p>
                      <p className="text-[13px] text-ink-secondary">
                        Ordered {lineQty(l.qty, p)} · sent {lineQty(l.dispatched, p)}
                        {l.rate ? ` · ${formatINR(l.rate)} each` : ""}
                        {l.amount ? ` · Subtotal ${formatINR(l.amount)}` : ""}
                      </p>
                      <p className={`mt-0.5 text-[12px] font-medium ${stockEnough ? "text-good" : "text-danger"}`}>
                        {stockQty !== null
                          ? `Available in stock: ${formatNumber(stockQty)} ${p?.unit ?? "units"}`
                          : p?.inStock
                            ? "Available in catalogue"
                            : "Currently out of stock"}
                      </p>
                    </div>
                    {left > 0 ? <Chip tone="warning">{lineQty(left, p)} to send</Chip> : <Chip tone="good">All sent</Chip>}
                  </li>
                );
              })}
            </ul>

            {order.totalAmount !== undefined && (
              <div className="mt-3 flex items-center justify-between border-t border-hairline pt-3 text-[15px] font-semibold text-ink">
                <span>Order Total</span>
                <span className="tabular-nums">{formatINR(order.totalAmount)}</span>
              </div>
            )}

            {order.charges && order.charges.length > 0 && (
              <div className="mt-3 border-t border-hairline pt-3">
                <p className="mb-1 text-[13px] text-ink-secondary">Additional charges</p>
                {order.charges.map((c, i) => (
                  <p key={`${c.name}-${i}`} className="flex justify-between py-1 text-[15px] text-ink">
                    <span>{c.name}</span>
                    <span className="tabular-nums">{formatINR(c.amount)}</span>
                  </p>
                ))}
              </div>
            )}
            {order.bills.length > 0 && (
              <div className="mt-3 border-t border-hairline pt-3">
                <p className="mb-1 text-[13px] text-ink-secondary">Bills against this order</p>
                {order.bills.map((b) => (
                  <Link key={b.id} href={`/sales/${b.id}`} className="flex justify-between py-1.5 text-[15px] text-link hover:underline">
                    <span>
                      Bill {b.billNo} · {formatDate(b.date)}
                    </span>
                    <span className="tabular-nums">{formatINR(b.total)}</span>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Order workflow & offline payment tracking">
            <div className="space-y-4">
              <OrderStageSelector orderId={order.id} current={order.status} />
              <OrderPaymentControl
                orderId={order.id}
                paymentStatus={order.paymentStatus ?? "unpaid"}
                paidAmount={order.paidAmount}
                paymentRef={order.paymentRef}
                totalAmount={order.totalAmount}
              />
            </div>
          </SectionCard>
        </div>

        <SectionCard title="Customer & fulfilment details">
          <DetailList
            items={[
              { label: "Order ID", value: order.id },
              { label: "Placed by", value: order.takenByName },
              { label: "Contact name", value: order.contactName },
              { label: "Contact phone", value: order.contactMobile },
              { label: "Fulfilment", value: order.fulfilment === "collection" ? "Self collection" : order.fulfilment === "delivery" ? "Delivery" : undefined },
              { label: "Load from", value: godowns.find((g) => g.id === order.godownId)?.name },
              { label: "Need it by", value: order.deliverBy && formatDate(order.deliverBy) },
              { label: "Address / place", value: order.destination },
              { label: "Remarks", value: order.remarks },
              { label: "Offer chosen", value: order.offer && `${order.offer.title}: ${order.offer.text} (give it on the bill)` },
              { label: "Paid amount", value: order.paidAmount ? formatINR(order.paidAmount) : undefined },
              { label: "Payment ref", value: order.paymentRef },
            ]}
          />
          {open && (
            <RoleGuard roles={["owner", "office"]} fallback={<></>}>
              <CancelOrderButton orderId={order.id} />
            </RoleGuard>
          )}
        </SectionCard>
      </div>
    </>
  );
}
