"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { useDateFilter } from "@/components/ui/date-filter";
import { FilterChips } from "@/components/ui/filters";
import { cn } from "@/lib/cn";
import type { Activity, ActivityKind } from "@/lib/data";
import { inDateFilter, dashboardPresets } from "@/lib/date-filter";
import { formatDate, formatINR } from "@/lib/format";

const kindInfo: Record<ActivityKind, { label: string; tone: ChipTone }> = {
  sale: { label: "Sale", tone: "accent" },
  lorry_sale: { label: "Lorry sale", tone: "accent" },
  purchase: { label: "Purchase", tone: "neutral" },
  lorry_purchase: { label: "Lorry purchase", tone: "neutral" },
  receipt: { label: "Received", tone: "good" },
  payment: { label: "Paid", tone: "warning" },
  expense: { label: "Expense", tone: "warning" },
};

type Show = "all" | "sales" | "purchases" | "in" | "out";
const showKinds: Record<Show, ActivityKind[]> = {
  all: ["sale", "lorry_sale", "purchase", "lorry_purchase", "receipt", "payment", "expense"],
  sales: ["sale", "lorry_sale"],
  purchases: ["purchase", "lorry_purchase"],
  in: ["receipt"],
  out: ["payment", "expense"],
};

const PAGE = 40;

/** Every transaction in the picked dates, oldest first, paired beside the dashboard Calendar. */
export function DashboardActivity({ activity, className }: { activity: Activity[]; className?: string }) {
  return (
    <Suspense
      fallback={
        <section className={cn("surface p-5 md:p-6 lg:max-h-[480px]", className)} aria-label="Activities for picked dates">
          <div className="h-[340px] animate-pulse rounded-xl bg-card-subtle" />
        </section>
      }
    >
      <LiveDashboardActivity activity={activity} className={className} />
    </Suspense>
  );
}

function LiveDashboardActivity({ activity, className }: { activity: Activity[]; className?: string }) {
  const filter = useDateFilter(dashboardPresets);
  const items = useMemo(() => activity.filter((a) => inDateFilter(a.date, filter)), [activity, filter]);
  const [show, setShow] = useState<Show>("all");
  const [limit, setLimit] = useState(PAGE);
  const listed = items.filter((a) => showKinds[show].includes(a.kind));
  const visible = listed.slice(0, limit);
  const days = [...new Set(visible.map((a) => a.date.slice(0, 10)))];
  const count = (s: Show) => items.filter((a) => showKinds[s].includes(a.kind)).length;

  return (
    <section className={cn("surface flex flex-col p-5 md:p-6 lg:max-h-[480px]", className)} aria-label="Activities for picked dates">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Activities</h2>
        <p className="text-[13px] font-medium text-ink-secondary">{filter.label}</p>
      </div>
      <div className="mt-3 shrink-0">
        <FilterChips<Show>
          label="Show"
          value={show}
          onChange={(v) => {
            setShow(v);
            setLimit(PAGE);
          }}
          options={[
            { value: "all", label: "All", count: count("all") },
            { value: "sales", label: "Sales", count: count("sales") },
            { value: "purchases", label: "Purchases", count: count("purchases") },
            { value: "in", label: "Money received", count: count("in") },
            { value: "out", label: "Paid and spent", count: count("out") },
          ]}
        />
      </div>

      {listed.length === 0 ? (
        <p className="mt-4 text-[15px] text-ink-secondary">Nothing on these dates. Pick another day on the calendar to see more.</p>
      ) : (
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:var(--divider)_transparent]">
          {days.map((day) => (
            <div key={day}>
              <h3 className="sticky top-0 z-[1] -mx-1 mt-2 bg-card/95 px-1 py-1.5 text-[13px] font-semibold text-ink-secondary backdrop-blur-sm">{formatDate(day)}</h3>
              <ul className="divide-y divide-hairline">
                {visible
                  .filter((a) => a.date.slice(0, 10) === day)
                  .map((a) => (
                    <li key={a.id}>
                      <Link href={a.href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-card-subtle">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 text-[15px] text-ink">
                            <span className="truncate font-medium">{a.title}</span>
                            <Chip tone={kindInfo[a.kind].tone} className="h-5 px-2 text-[11px]">
                              {kindInfo[a.kind].label}
                            </Chip>
                            {a.pending && (
                              <Chip tone="danger" className="h-5 px-2 text-[11px]">
                                Needs approval
                              </Chip>
                            )}
                          </p>
                          {a.detail && <p className="truncate text-[13px] text-ink-secondary">{a.detail}</p>}
                        </div>
                        <span className={cn("shrink-0 text-[15px] font-semibold tabular-nums", a.kind === "receipt" ? "text-good" : "text-ink")}>
                          {a.kind === "receipt" ? "+" : a.flow === "out" && a.kind !== "purchase" && a.kind !== "lorry_purchase" ? "−" : ""}
                          {formatINR(a.amount)}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          {listed.length > limit && (
            <div className="mt-4 flex justify-center">
              <Button variant="outline" onClick={() => setLimit((n) => n + PAGE)}>
                Show {Math.min(PAGE, listed.length - limit)} more
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
