import type { Metadata } from "next";
import { Suspense } from "react";
import { VehicleGroup } from "@/components/fleet/vehicle-card";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getPersonalVehicles } from "@/lib/data";
import { PersonalSection } from "../personal-section";

export const metadata: Metadata = { title: "Vehicles" };

/** The owner's own cars and bikes. They are kept here only: Fleet, the vehicle pickers, reports and notices leave them out. */
export default function PersonalVehiclesPage() {
  return (
    <PersonalSection>
      <PageHeader title="Vehicles" subtitle="Your own cars and bikes, with their papers and service" />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <PersonalVehicleList />
      </Suspense>
    </PersonalSection>
  );
}

async function PersonalVehicleList() {
  const vehicles = await getPersonalVehicles();
  return <VehicleGroup title="Cars & bikes" vehicles={vehicles} empty="No cars or bikes yet." basePath="/personal/vehicles" />;
}
