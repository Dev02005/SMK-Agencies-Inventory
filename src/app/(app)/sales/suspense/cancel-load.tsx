"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { cancelLoadAction } from "./actions";

/** "Cancel load" asks first in the app's dialog: the goods come back off the vehicle and the stock returns to the godown. */
export function CancelLoad({ id, loadNo }: { id: string; loadNo: number }) {
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => setAsking(true)}
        className="whitespace-nowrap text-[14px] font-medium text-danger hover:underline disabled:opacity-50"
      >
        {pending ? "Cancelling…" : "Cancel load"}
      </button>
      <ConfirmDialog
        open={asking}
        title={`Cancel load #${loadNo}?`}
        text="The goods come off the vehicle and the stock goes back to the godown."
        keepLabel="Keep load"
        confirmLabel="Cancel load"
        onClose={() => setAsking(false)}
        onConfirm={() =>
          startTransition(async () => {
            const result = await cancelLoadAction(id);
            if (!result.ok) {
              toast(result.problem, "error");
              return;
            }
            toast(`Load #${loadNo} cancelled. Stock is back in the godown.`);
            router.refresh();
          })
        }
      />
    </>
  );
}
