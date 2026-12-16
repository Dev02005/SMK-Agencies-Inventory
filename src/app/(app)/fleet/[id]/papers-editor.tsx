"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SectionCard } from "@/components/ui/blocks";
import { Button } from "@/components/ui/button";
import { DueChip } from "@/components/fleet/fleet-bits";
import { DatePicker } from "@/components/ui/date-picker";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/format";
import { updateVehiclePapers } from "./actions";

const docs = [
  { key: "insurance", label: "Insurance" },
  { key: "tax", label: "Road tax" },
  { key: "pollution", label: "Pollution (PUC)" },
  { key: "fitness", label: "Fitness" },
  { key: "permit", label: "Permit" },
] as const;

type DocKey = (typeof docs)[number]["key"];
type Documents = Partial<Record<DocKey, string>>;

/**
 * A vehicle's papers: each renewal's due date, set by the owner, with a reminder shown on Notifications as it comes
 * close (within 15 days). Fleet › the vehicle › Papers › Edit.
 */
export function PapersEditor({
  vehicleId,
  documents,
  renewals,
}: {
  vehicleId: string;
  documents: Documents;
  renewals: { doc: DocKey; label: string; due: string; daysLeft: number }[];
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Documents>(documents);
  const [pending, startTransition] = useTransition();

  function save() {
    if (pending) return;
    startTransition(async () => {
      const result = await updateVehiclePapers(vehicleId, values);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast("Papers updated.");
      setEditing(false);
      router.refresh();
    });
  }

  return (
    <SectionCard
      title="Papers"
      action={
        <Button variant="secondary" onClick={() => (editing ? setEditing(false) : setEditing(true))} className="gap-1.5">
          {editing ? (
            "Cancel"
          ) : (
            <>
              <Pencil size={16} strokeWidth={1.9} aria-hidden />
              Edit
            </>
          )}
        </Button>
      }
    >
      {editing ? (
        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {docs.map((d) => (
            <Field key={d.key} label={d.label} htmlFor={`${id}-${d.key}`}>
              <DatePicker
                id={`${id}-${d.key}`}
                label={d.label}
                value={values[d.key] ?? ""}
                onChange={(v) => setValues((cur) => ({ ...cur, [d.key]: v || undefined }))}
                clearable
              />
            </Field>
          ))}
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save papers"}
          </Button>
        </form>
      ) : renewals.length === 0 ? (
        <p className="text-[15px] text-ink-secondary">Nothing due yet.</p>
      ) : (
        <ul className="divide-y divide-hairline">
          {renewals.map((r) => (
            <li key={r.doc} className="flex items-center justify-between gap-3 py-2.5">
              <span>
                <span className="block text-[15px] text-ink">{r.label}</span>
                <span className="block text-[12px] text-ink-secondary">Due {formatDate(r.due)}</span>
              </span>
              <DueChip daysLeft={r.daysLeft} />
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
