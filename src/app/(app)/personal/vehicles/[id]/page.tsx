import type { Metadata } from "next";
import { Suspense } from "react";
import { VehicleDetailView } from "@/components/fleet/vehicle-detail-view";
import { ListSkeleton } from "@/components/ui/blocks";
import { PersonalSection } from "../../personal-section";

export const metadata: Metadata = { title: "Vehicle" };

/** One of the owner's own cars or bikes, behind the Personal PIN; never shown or editable from the open Fleet area. */
export default function PersonalVehiclePage({ params }: PageProps<"/personal/vehicles/[id]">) {
  return (
    <PersonalSection>
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <VehicleDetail params={params} />
      </Suspense>
    </PersonalSection>
  );
}

async function VehicleDetail({ params }: { params: PageProps<"/personal/vehicles/[id]">["params"] }) {
  const { id } = await params;
  return <VehicleDetailView id={id} backHref="/personal/vehicles" backLabel="Private vehicles" only="personal" />;
}
