import { Truck } from "lucide-react";
import Link from "next/link";
import { SectionCard } from "@/components/ui/blocks";
import { Chip } from "@/components/ui/chip";
import type { VehicleLoadView } from "@/lib/data";
import { formatDate, formatNumber } from "@/lib/format";
import { unitLabel } from "@/lib/sales";

/**
 * Home (owner): suspense loads still on a vehicle without a buyer, each with what is on it and "Bill to a party".
 * Hidden when every load has been billed or cancelled.
 */
export function SuspenseLoads({ loads, className }: { loads: VehicleLoadView[]; className?: string }) {
  const waiting = loads.filter((l) => !l.assigned && !l.cancelled);
  if (waiting.length === 0) return null;
  return (
    <SectionCard
      title={`Suspense loads without a buyer (${waiting.length})`}
      action={
        <Link href="/sales/suspense" className="text-[15px] text-link hover:underline">
          Suspense loads ›
        </Link>
      }
      className={className}
    >
      <ul className="grid gap-3 md:grid-cols-2">
        {waiting.map((l) => (
          <li key={l.id} className="flex items-start gap-3 rounded-2xl bg-warning-soft/60 p-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning text-white">
              <Truck size={20} strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">
                Load #{l.loadNo} · {l.vehicleNo}
                {l.sample && <Chip tone="accent">Sample</Chip>}
              </p>
              <p className="truncate text-[13px] text-ink-secondary">
                {[l.rented ? "Rented vehicle" : "Our vehicle", `from ${l.godownName}`, `since ${formatDate(l.date)}`].join(" · ")}
              </p>
              <p className="mt-1 text-[13px] text-ink">{l.items.map((i) => `${formatNumber(i.qty)} ${unitLabel[i.unit] ?? i.unit} ${i.name}`).join(", ")}</p>
            </div>
            <Link
              href={`/sales/new?load=${l.id}`}
              className="shrink-0 self-center whitespace-nowrap rounded-full bg-card px-3.5 py-1.5 text-[14px] font-medium text-accent shadow-card hover:bg-accent-soft"
            >
              Bill to a party
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
