"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { updateOrderStatusAction } from "../actions";

export function ConfirmOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);
    const result = await updateOrderStatusAction(orderId, "confirmed");
    setLoading(false);
    if (!result.ok) {
      toast(result.error ?? "Couldn't approve the order", "error");
      return;
    }
    toast("Order approved; the godown is told to set the stock aside");
    router.refresh();
  }

  return (
    <Button disabled={loading} onClick={handleConfirm}>
      {loading ? "Approving…" : "Approve order"}
    </Button>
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
        text="The godown stops keeping its stock aside."
        keepLabel="Keep order"
        confirmLabel="Cancel order"
        onConfirm={handleCancel}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
