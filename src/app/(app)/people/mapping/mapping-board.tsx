"use client";

import { formatBalance } from "@/lib/format";
import { partyKindLabel } from "@/lib/party-kinds";
import type { PartyKind } from "@/lib/data/types";

type PartyRow = { id: string; name: string; place?: string; kind: PartyKind; assignedTo: string; balance: number };

/** Which staff member looks after each party, as chosen when the party was added. */
export function MappingBoard({ parties, staff }: { parties: PartyRow[]; staff: { id: string; name: string; areas: string[] }[] }) {
  const columns = [...staff.map((s) => ({ id: s.id, title: s.name, sub: s.areas.join(", ") })), { id: "", title: "Office", sub: "No staff member" }];

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-ink-secondary">The staff member is chosen when the party is added.</p>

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
