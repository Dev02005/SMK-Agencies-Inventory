"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { useToast } from "@/components/ui/toast";
import { approvePurchaseAction, deletePurchaseAction } from "../actions";

/** An admin's Approve on a purchase staff saved: its stock comes in and it counts in the company's account. */
export function ApprovePurchaseButton({ purchaseId, what }: { purchaseId: string; what: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await approvePurchaseAction(purchaseId);
          if (!result.ok) {
            toast(result.error, "error");
            return;
          }
          toast(`${what} approved; its stock is in`);
          router.refresh();
        })
      }
    >
      {pending ? "Approving…" : "Approve purchase"}
    </Button>
  );
}

export function DeletePurchaseButton({
  purchaseId,
  what,
  compact = false,
  className,
}: {
  purchaseId: string;
  what: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <ConfirmDelete
      what={what}
      compact={compact}
      after="/purchases"
      className={className}
      label="Delete this purchase"
      onDelete={async () => {
        const res = await deletePurchaseAction(purchaseId);
        if (!res.ok) {
          return { ok: false, problem: res.error || "Cannot delete purchase" };
        }
        return { ok: true };
      }}
    />
  );
}
