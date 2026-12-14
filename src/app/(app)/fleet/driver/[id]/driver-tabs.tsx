"use client";

import { useState, type ReactNode } from "react";
import { Segmented } from "@/components/ui/segmented";

type Tab = "profile" | "trips" | "map";

/** A driver's page in three tabs: Profile, Trips (a rented vehicle's: Ledger) and Map; one shows at a time. */
export function DriverTabs({ profile, trips, map, tripCount, tripsLabel = "Trips" }: { profile: ReactNode; trips: ReactNode; map: ReactNode; tripCount: number; tripsLabel?: string }) {
  const [tab, setTab] = useState<Tab>("profile");
  return (
    <div className="space-y-4">
      <Segmented<Tab>
        label="Driver"
        className="max-w-md"
        value={tab}
        onChange={setTab}
        options={[
          { value: "profile", label: "Profile" },
          { value: "trips", label: `${tripsLabel} (${tripCount})` },
          { value: "map", label: "Map" },
        ]}
      />
      <div>{tab === "profile" ? profile : tab === "trips" ? trips : map}</div>
    </div>
  );
}
