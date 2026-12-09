import { ChevronRight, Truck } from "lucide-react";
import Link from "next/link";
import { SectionCard } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import type { VehicleLoadView } from "@/lib/data";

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
        <ButtonLink href="/sales/suspense" variant="secondary" size="sm" trailingIcon={ChevronRight}>
          Suspense loads
        </ButtonLink>
      }
      className={className}
    >
      <ul className="grid gap-3 md:grid-cols-2">
        {waiting.map((l) => (
          <li key={l.id} className="flex items-center gap-3 rounded-2xl bg-warning-soft/60 p-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning text-white">
              <Truck size={20} strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">
                <span>
                  Load #{l.loadNo} · {l.vehicleNo}
                </span>
                {l.sample && <Chip tone="accent">Sample</Chip>}
              </p>
            </div>
            <Link
              href={`/sales/new?load=${l.id}`}
              className="shrink-0 whitespace-nowrap rounded-full bg-card px-3.5 py-1.5 text-[14px] font-medium text-accent shadow-card hover:bg-accent-soft"
            >
              Bill to a party
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
