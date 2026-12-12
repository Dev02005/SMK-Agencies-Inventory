"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SubNav } from "@/components/ui/sub-nav";

// One particular vehicle's own page shows just its fields, not the Vehicles/Trips/Map/Drivers tabs.
const INDEX_PATHS = ["/fleet", "/fleet/trips", "/fleet/map", "/fleet/drivers"];

export default function FleetLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="animate-fade-up">
      {INDEX_PATHS.includes(pathname) && (
        <SubNav
          label="Vehicles"
          items={[
            { href: "/fleet", label: "Vehicles" },
            { href: "/fleet/trips", label: "Trips" },
            { href: "/fleet/map", label: "Map" },
            { href: "/fleet/drivers", label: "Drivers", roles: ["owner", "office"] },
          ]}
        />
      )}
      {children}
    </div>
  );
}
