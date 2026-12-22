import type { Metadata } from "next";
import { Suspense } from "react";
import { DriversPanel } from "@/components/fleet/drivers-panel";
import { FleetTabs } from "@/components/fleet/fleet-tabs";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { PageSettings } from "@/components/ui/page-settings";
import { OwnerPage } from "@/components/auth/owner-only";

export const metadata: Metadata = { title: "Drivers" };

/** Fleet › Drivers (the first tab): our own drivers with their cash and trips, then each rented vehicle's trips and freight. */
export default function FleetDriversPage() {
  return (
    <OwnerPage what="vehicles">
      <FleetTabs />
      <PageHeader title="Drivers" settings={<PageSettings keys={["lists"]} from="/fleet" />} subtitle="Our drivers and the rented vehicles' drivers; tap one for their profile, trips and map" />
      <Suspense fallback={<ListSkeleton />}>
        <DriversPanel />
      </Suspense>
    </OwnerPage>
  );
}
