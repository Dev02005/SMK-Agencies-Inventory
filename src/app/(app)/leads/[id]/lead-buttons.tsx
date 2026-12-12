"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { deleteLeadAction } from "../actions";

export function DeleteLeadButton({ leadId }: { leadId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [asking, setAsking] = useState(false);

  async function handleDelete() {
    setLoading(true);
    const result = await deleteLeadAction(leadId);
    setLoading(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Lead deleted");
    router.push("/leads");
    router.refresh();
  }

  return (
    <>
      <Button variant="plain" className="mt-3 text-danger hover:bg-danger-soft/30 hover:underline" disabled={loading} onClick={() => setAsking(true)}>
        {loading ? "Deleting…" : "Delete lead"}
      </Button>
      <ConfirmDialog
        open={asking}
        title="Delete this lead?"
        text="It went nowhere, so it's dropped for good."
        keepLabel="Keep lead"
        confirmLabel="Delete lead"
        onConfirm={handleDelete}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
