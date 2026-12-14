import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnerPage } from "@/components/auth/owner-only";
import { VehicleDetailView } from "@/components/fleet/vehicle-detail-view";
import { ListSkeleton } from "@/components/ui/blocks";

export const metadata: Metadata = { title: "Vehicle" };

function VehiclePageContent({ params }: PageProps<"/fleet/[id]">) {
  return (
    <Suspense fallback={<ListSkeleton rows={8} />}>
      <VehicleDetail params={params} />
    </Suspense>
  );
}

async function VehicleDetail({ params }: { params: PageProps<"/fleet/[id]">["params"] }) {
  const { id } = await params;
  return <VehicleDetailView id={id} backHref="/fleet/vehicles" backLabel="Vehicles" only="fleet" />;
}

export default function VehiclePage(props: PageProps<"/fleet/[id]">) {
  return (
    <OwnerPage what="vehicles">
      <VehiclePageContent {...props} />
    </OwnerPage>
  );
}
