"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { formatBalance } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import type { PartyKind } from "@/lib/data/types";
import { reassignPartyAction } from "./actions";

type PartyRow = { id: string; name: string; place?: string; kind: PartyKind; assignedTo: string; balance: number };

/** Which staff member looks after each party; move one to another staff member (or Office) right here. */
export function MappingBoard({ parties, staff }: { parties: PartyRow[]; staff: { id: string; name: string; areas: string[] }[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [moving, setMoving] = useState<string | null>(null);
  const columns = [...staff.map((s) => ({ id: s.id, title: s.name, sub: s.areas.join(", ") })), { id: "", title: "Office", sub: "No staff member" }];
  const staffOptions = [{ value: "", label: "Office (no staff member)" }, ...staff.map((s) => ({ value: s.id, label: s.name }))];

  function reassign(partyId: string, staffId: string) {
    setMoving(partyId);
    startTransition(async () => {
      const result = await reassignPartyAction(partyId, staffId);
      setMoving(null);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast("Party reassigned");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-ink-secondary">Move a party to another staff member, or to Office, with its dropdown below.</p>

      <div className="grid gap-4 md:grid-cols-3">
        {columns.map((col) => {
          const mine = parties.filter((p) => p.assignedTo === col.id);
          return (
            <section key={col.id || "office"} className="surface p-5">
              <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{col.title}</h2>
              <p className="text-[13px] text-ink-secondary">
                {col.sub} · {mine.length} parties
              </p>
              <ul className="mt-3 space-y-2">
                {mine.map((p) => (
                  <li key={p.id} className="rounded-2xl border border-hairline p-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-ink">{p.name}</p>
                      <p className="text-[12px] text-ink-secondary">
                        {p.place} · {partyKindLabel(p.kind)} · {formatBalance(p.balance)}
                      </p>
                    </div>
                    <Select
                      aria-label={`Staff for ${p.name}`}
                      value={p.assignedTo}
                      onChange={(next) => reassign(p.id, next)}
                      options={staffOptions}
                      disabled={pending && moving === p.id}
                      className="mt-2"
                      size="sm"
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
