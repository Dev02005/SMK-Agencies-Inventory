import type { Metadata } from "next";
import { Suspense } from "react";
import { FleetTabs } from "@/components/fleet/fleet-tabs";
import { VehicleGroup } from "@/components/fleet/vehicle-card";
import { ListSkeleton, StatCard, StatRow } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getVehicles } from "@/lib/data";
import { OwnerPage } from "@/components/auth/owner-only";

export const metadata: Metadata = { title: "Vehicles" };

/** Fleet › Vehicles (the second tab): our commercial vehicles and the rented ones, with renewals and service. */
export default function FleetVehiclesPage() {
  return (
    <OwnerPage what="vehicles">
      <FleetTabs />
      <PageHeader title="Vehicles" subtitle="Renewals, service and running cost for every vehicle" />
      <Suspense fallback={<ListSkeleton />}>
        <VehicleList />
      </Suspense>
    </OwnerPage>
  );
}

async function VehicleList() {
  const vehicles = await getVehicles();
  const renewals = vehicles.flatMap((v) => v.renewals);
  const serviceDue = vehicles.filter((v) => v.serviceDueInKm !== undefined && v.nextServiceKm > 0 && v.serviceDueInKm <= 1000);
  // Our commercial lorries and vans, and the rented ones (each with its own driver). Personal cars and bikes are in Private.
  const rented = vehicles.filter((v) => v.category === "rented");
  const commercial = vehicles.filter((v) => v.category !== "rented");

  return (
    <div className="space-y-4">
      <StatRow>
        <StatCard label="Renewals in 30 days" value={renewals.filter((r) => r.daysLeft >= 0 && r.daysLeft <= 30).length} tone="warning" />
        <StatCard label="Expired papers" value={renewals.filter((r) => r.daysLeft < 0).length} tone="danger" />
        <StatCard label="Service due" value={serviceDue.length} hint="within 1,000 km" />
      </StatRow>
      <VehicleGroup title="Commercial vehicles" vehicles={commercial} empty="No commercial vehicles yet." />
      <VehicleGroup title="Rented vehicles" vehicles={rented} empty="No rented vehicles yet." />
    </div>
  );
}
