"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AffixInput, Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { setTargetAction } from "./actions";

/** A pencil next to each staff card: opens two number fields to set that month's sales & collections target. */
export function EditTarget({ profileId, sales, collections }: { profileId: string; sales: number; collections: number }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [salesInput, setSalesInput] = useState(String(sales || ""));
  const [collectionsInput, setCollectionsInput] = useState(String(collections || ""));
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const result = await setTargetAction(profileId, parseFloat(salesInput) || 0, parseFloat(collectionsInput) || 0);
    setSaving(false);
    if (!result.ok) {
      toast(result.problem, "error");
      return;
    }
    toast("Target saved");
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex size-7 items-center justify-center rounded-full text-ink-tertiary hover:bg-card-subtle hover:text-ink" aria-label="Edit target">
        <Pencil size={15} strokeWidth={1.75} />
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-hairline bg-card-subtle/60 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Sales target">
          <AffixInput prefix="₹" inputMode="decimal" value={salesInput} onChange={(e) => setSalesInput(e.target.value)} />
        </Field>
        <Field label="Collections target">
          <AffixInput prefix="₹" inputMode="decimal" value={collectionsInput} onChange={(e) => setCollectionsInput(e.target.value)} />
        </Field>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={saving}>
          Cancel
        </Button>
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
