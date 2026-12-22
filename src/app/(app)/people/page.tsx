import { ChevronRight, Phone, Truck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListSkeleton, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { hasMappingPermission } from "@/lib/access";
import { getDesignations, getDrivers, getEmployees, getGodowns, getProfiles } from "@/lib/data";
import { roleLabels } from "@/lib/labels";
import { OwnerPage } from "@/components/auth/owner-only";
import { AddUserButton } from "../settings/users/add-user-button";

export const metadata: Metadata = { title: "People" };

async function PeopleHeader() {
  const godowns = await getGodowns();
  return (
    <PageHeader
      title="People"
      settings={<PageSettings keys={["users"]} from="/people" />}
      subtitle="Admins, staff, drivers, access rules, and live activity"
      actions={<AddUserButton label="Add person" godowns={godowns.map((g) => ({ id: g.id, name: g.name }))} />}
    />
  );
}

function PeoplePageContent() {
  return (
    <>
      <Suspense fallback={<PageHeader title="People" subtitle="Admins, staff, drivers, access rules, and live activity" />}>
        <PeopleHeader />
      </Suspense>
      <Suspense fallback={<ListSkeleton />}>
        <Staff />
      </Suspense>
    </>
  );
}

async function Staff() {
  const [staff, profiles, designations, driversData] = await Promise.all([
    getEmployees(),
    getProfiles(),
    getDesignations(),
    getDrivers(),
  ]);
  const admins = profiles.filter((p) => p.role === "owner" && p.active);
  const roleOrder = ["office", "field", "godown", "driver"];
  const categories = [...new Set(staff.map((e) => e.designation))]
    .map((designation) => ({ designation, people: staff.filter((e) => e.designation === designation) }))
    .sort((a, b) => roleOrder.indexOf(a.people[0].role) - roleOrder.indexOf(b.people[0].role) || a.designation.localeCompare(b.designation));

  const rentedCount = driversData.rented.length + driversData.unassignedRentDrivers.length;

  return (
    <div className="space-y-5">
      <StatRow>
        <StatCard label="Admins" value={admins.length} />
        <StatCard label="Staff" value={staff.length} />
        <StatCard label="Parties with staff" value={staff.reduce((s, e) => s + e.partiesCount, 0)} hint="assigned to sales staff" />
        <StatCard label="Rent drivers" value={rentedCount} hint="synced with Vehicles & Lists" />
      </StatRow>

      {admins.length > 0 && (
        <section className="space-y-3 pt-1">
          <h2 className="flex items-baseline gap-2 text-[20px] font-semibold tracking-[-0.3px] text-ink">
            Owner &amp; admins
            <span className="text-[15px] font-normal text-ink-secondary">{admins.length}</span>
          </h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {admins.map((a) => (
              <li key={a.id} className="surface flex items-center gap-4 p-5 transition hover:shadow-raised">
                <Link href={`/people/${a.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <Avatar person={a} className="size-12 bg-accent-soft text-[15px] text-accent" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{a.fullName}</span>
                      <Chip tone="accent">{a.id === admins[0].id ? "Owner" : "Admin"}</Chip>
                      {hasMappingPermission(a) && <Chip tone="good">Sub-dealer mapping</Chip>}
                      {a.accessPaths && <Chip tone="neutral">Custom ({a.accessPaths.length})</Chip>}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-ink-secondary">{designations[a.id] ?? "Admin"}</span>
                    {a.mobile && <span className="mt-1 block text-[13px] tabular-nums text-ink-secondary">+91 {a.mobile}</span>}
                  </span>
                </Link>
                {a.mobile && (
                  <a
                    href={`tel:+91${a.mobile}`}
                    aria-label={`Call ${a.fullName}`}
                    title="Call"
                    className="grid size-10 shrink-0 place-items-center rounded-full text-accent hover:bg-accent-soft"
                  >
                    <Phone size={18} strokeWidth={1.9} aria-hidden />
                  </a>
                )}
                <Link href={`/people/${a.id}`} aria-label={`Open ${a.fullName}`} className="text-ink-tertiary hover:text-ink">
                  <ChevronRight size={18} strokeWidth={1.75} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {categories.map((c) => (
        <section key={c.designation} className="space-y-3 pt-1">
          <h2 className="flex items-baseline gap-2 text-[20px] font-semibold tracking-[-0.3px] text-ink">
            {c.designation}
            <span className="text-[15px] font-normal text-ink-secondary">{c.people.length}</span>
          </h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {c.people.map((e) => {
              const summaryParts = [
                e.areas.length > 0 ? e.areas.join(", ") : undefined,
                e.partiesCount > 0 ? `${e.partiesCount} ${e.partiesCount === 1 ? "party" : "parties"}` : undefined,
                e.godownsCount > 0 ? `${e.godownsCount} ${e.godownsCount === 1 ? "godown" : "godowns"}` : undefined,
                e.vehicle ? e.vehicle : undefined,
                !e.mobile || e.mobile.length !== 10 ? "Check mobile" : undefined,
              ].filter(Boolean);
              return (
                <li key={e.id}>
                  <Link href={`/people/${e.id}`} className="surface flex items-start gap-4 p-5 transition hover:shadow-raised">
                    <Avatar person={e} className="size-12 bg-accent-soft text-[15px] text-accent" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{e.fullName}</span>
                        <Chip>{roleLabels[e.role]}</Chip>
                        {hasMappingPermission(e) && <Chip tone="good">Sub-dealer mapping</Chip>}
                        {e.accessPaths && <Chip tone="accent">Custom ({e.accessPaths.length})</Chip>}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-ink-secondary">{e.designation}</span>
                      {e.mobile && (
                        <span className={`mt-1 block text-[12.5px] tabular-nums ${e.mobile.length !== 10 ? "text-warning" : "text-ink-tertiary"}`}>
                          +91 {e.mobile}
                        </span>
                      )}
                      {summaryParts.length > 0 && <span className="mt-1.5 block text-[13px] text-ink-secondary">{summaryParts.join(" · ")}</span>}
                    </span>
                    <ChevronRight size={18} strokeWidth={1.75} className="mt-1 text-ink-tertiary" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {(driversData.rented.length > 0 || driversData.unassignedRentDrivers.length > 0) && (
        <section className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-baseline gap-2 text-[20px] font-semibold tracking-[-0.3px] text-ink">
              Rented vehicle drivers
              <span className="text-[15px] font-normal text-ink-secondary">{rentedCount}</span>
            </h2>
            <div className="flex gap-2">
              <ButtonLink href="/fleet" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                Drivers &amp; freight
              </ButtonLink>
              <ButtonLink href="/settings/lists" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                Saved list
              </ButtonLink>
            </div>
          </div>
          <ul className="grid gap-4 md:grid-cols-2">
            {driversData.rented.map((r) => (
              <li key={r.id}>
                <Link href={`/fleet/${r.id}`} className="surface flex items-start gap-4 p-5 transition hover:shadow-raised">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-teal/10 text-teal">
                    <Truck size={20} strokeWidth={1.9} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[17px] font-semibold tracking-[-0.3px] text-ink">
                        {r.vehicle.rentDriver?.name || r.name}
                      </span>
                      <Chip tone="neutral">{r.vehicle.number}</Chip>
                    </span>
                    <span className="mt-0.5 block text-[13px] text-ink-secondary">
                      {r.vehicle.rentDriver?.mobile ? `+91 ${r.vehicle.rentDriver.mobile} · ` : ""}
                      {r.trips.length} {r.trips.length === 1 ? "trip" : "trips"}
                      {r.partyId ? ` · Owner: ${r.name}` : ""}
                    </span>
                  </span>
                  <ChevronRight size={18} strokeWidth={1.75} className="mt-1 text-ink-tertiary" aria-hidden />
                </Link>
              </li>
            ))}
            {driversData.unassignedRentDrivers.map((driverName) => (
              <li key={driverName} className="surface flex items-center gap-4 p-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-card-subtle text-ink-secondary">
                  <Truck size={20} strokeWidth={1.9} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{driverName}</span>
                    <Chip>Saved in Lists</Chip>
                  </span>
                  <span className="mt-0.5 block text-[13px] text-ink-secondary">Available to assign on a rented vehicle in Vehicles</span>
                </span>
                <ButtonLink href="/fleet/vehicles" variant="secondary" size="sm" trailingIcon={ChevronRight}>
                  Assign
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function PeoplePage() {
  return (
    <OwnerPage what="people records">
      <PeoplePageContent />
    </OwnerPage>
  );
}
