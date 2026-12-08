"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cancelLoadAction } from "./actions";

/** Cancel with a second tap: the goods come back off the vehicle and the stock returns to the godown. */
export function CancelLoad({ id, loadNo }: { id: string; loadNo: number }) {
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="text-[14px] font-medium text-danger hover:underline">
        Cancel load
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-secondary">
      <span>Cancel load #{loadNo}? The stock goes back to the godown.</span>
      <Button variant="outline" size="sm" disabled={pending} onClick={() => setAsking(false)}>
        Keep
      </Button>
      <Button
        variant="danger"
        size="sm"
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await cancelLoadAction(id);
            if (!result.ok) {
              toast(result.problem, "error");
              return;
            }
            toast(`Load #${loadNo} cancelled. Stock is back in the godown.`);
            setAsking(false);
            router.refresh();
          })
        }
      >
        Cancel load
      </Button>
    </div>
  );
}
