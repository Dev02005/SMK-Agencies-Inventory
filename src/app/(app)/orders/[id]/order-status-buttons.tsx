"use client";

import { CheckCircle2, LoaderCircle, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import type { OrderPaymentStatus, OrderStatus } from "@/lib/data/types";
import { orderPaymentStatus, orderStatus } from "@/lib/labels";
import { updateOrderPaymentAction, updateOrderStatusAction } from "../actions";

const WORKFLOW_STAGES: OrderStatus[] = [
  "new",
  "under_review",
  "confirmed",
  "processing",
  "dispatched",
  "completed",
];

export function ConfirmOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    const result = await updateOrderStatusAction(orderId, "confirmed");
    setLoading(false);
    if (!result.ok) {
      toast(result.error ?? "Couldn't confirm the order", "error");
      return;
    }
    toast("Order confirmed");
    router.refresh();
  }

  return (
    <Button disabled={loading} onClick={handleConfirm}>
      {loading ? "Confirming…" : "Confirm order"}
    </Button>
  );
}

/** Lets authorized employees move an order through New -> Under Review -> Confirmed -> Processing -> Dispatched -> Completed. */
export function OrderStageSelector({ orderId, current }: { orderId: string; current: OrderStatus }) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function setStage(next: OrderStatus) {
    if (next === current) return;
    setSaving(true);
    const res = await updateOrderStatusAction(orderId, next);
    setSaving(false);
    if (!res.ok) {
      toast(res.error ?? "Couldn't update order status", "error");
      return;
    }
    toast(`Order marked ${orderStatus[next].label}`);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <p className="text-[12.5px] font-medium text-ink-secondary">Update order stage</p>
      <div className="flex flex-wrap gap-1.5">
        {WORKFLOW_STAGES.map((stage) => {
          const active = current === stage;
          return (
            <button
              key={stage}
              type="button"
              disabled={saving}
              onClick={() => setStage(stage)}
              aria-pressed={active}
              className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12.5px] transition-colors ${
                active
                  ? "bg-accent font-semibold text-white"
                  : "border border-hairline bg-card-subtle text-ink-secondary hover:bg-hairline hover:text-ink"
              }`}
            >
              {active && <CheckCircle2 size={13} aria-hidden />}
              {orderStatus[stage].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Independent offline payment status control synced straight back to the customer's My Orders account. */
export function OrderPaymentControl({
  orderId,
  paymentStatus,
  paidAmount,
  paymentRef,
  totalAmount,
}: {
  orderId: string;
  paymentStatus: OrderPaymentStatus;
  paidAmount?: number;
  paymentRef?: string;
  totalAmount?: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [status, setStatus] = useState<OrderPaymentStatus>(paymentStatus);
  const [amountText, setAmountText] = useState(paidAmount !== undefined ? String(paidAmount) : "");
  const [refText, setRefText] = useState(paymentRef ?? "");
  const [saving, setSaving] = useState(false);

  async function save(nextStatus: OrderPaymentStatus = status) {
    setSaving(true);
    const parsedAmt = parseFloat(amountText);
    const effectiveAmt =
      nextStatus === "paid" && (!amountText.trim() || !Number.isFinite(parsedAmt)) && totalAmount
        ? totalAmount
        : nextStatus === "unpaid"
          ? 0
          : Number.isFinite(parsedAmt)
            ? parsedAmt
            : undefined;
    const res = await updateOrderPaymentAction(orderId, {
      paymentStatus: nextStatus,
      paidAmount: effectiveAmt,
      paymentRef: refText,
    });
    setSaving(false);
    if (!res.ok) {
      toast(res.error ?? "Couldn't update payment status", "error");
      return;
    }
    setStatus(nextStatus);
    if (effectiveAmt !== undefined) setAmountText(effectiveAmt > 0 ? String(effectiveAmt) : "");
    toast(`Payment status saved: ${orderPaymentStatus[nextStatus].label}`);
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-hairline bg-card-subtle/60 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
          <Wallet size={15} className="text-ink-secondary" aria-hidden />
          Offline payment status
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {(["unpaid", "partial", "paid"] as OrderPaymentStatus[]).map((ps) => {
          const active = status === ps;
          return (
            <button
              key={ps}
              type="button"
              onClick={() => setStatus(ps)}
              className={`h-8 rounded-lg text-[12px] font-medium transition-colors ${
                active
                  ? "bg-ink text-white"
                  : "border border-hairline bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              {orderPaymentStatus[ps].label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <input
          type="text"
          inputMode="decimal"
          placeholder={totalAmount ? `Amount (order ₹${totalAmount})` : "Amount received"}
          value={amountText}
          onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ""))}
          aria-label="Paid amount"
          className="h-9 w-full rounded-lg border border-divider bg-card px-2.5 text-[13px] text-ink focus:border-accent focus:outline-none"
        />
        <input
          type="text"
          placeholder="Receipt # / Cash / Bank ref"
          value={refText}
          maxLength={80}
          onChange={(e) => setRefText(e.target.value)}
          aria-label="Offline payment reference"
          className="h-9 w-full rounded-lg border border-divider bg-card px-2.5 text-[13px] text-ink focus:border-accent focus:outline-none"
        />
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() => save(status)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[12.5px] font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
      >
        {saving && <LoaderCircle size={13} className="animate-spin" aria-hidden />}
        Save payment status
      </button>
    </div>
  );
}

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [asking, setAsking] = useState(false);

  async function handleCancel() {
    setLoading(true);
    const result = await updateOrderStatusAction(orderId, "cancelled");
    setLoading(false);
    if (!result.ok) {
      toast(result.error ?? "Failed to cancel order", "error");
      return;
    }
    toast("Order cancelled");
    router.refresh();
  }

  return (
    <>
      <Button
        variant="plain"
        className="mt-3 text-danger hover:bg-danger-soft/30 hover:underline"
        disabled={loading}
        onClick={() => setAsking(true)}
      >
        {loading ? "Cancelling…" : "Cancel order"}
      </Button>
      <ConfirmDialog
        open={asking}
        title="Cancel this order?"
        text="The customer will see this order marked as Cancelled."
        keepLabel="Keep order"
        confirmLabel="Cancel order"
        onConfirm={handleCancel}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
