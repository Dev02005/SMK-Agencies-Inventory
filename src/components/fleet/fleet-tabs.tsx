import { SubNav } from "@/components/ui/sub-nav";

/** Fleet's two tabs: Drivers (/fleet) and Vehicles (/fleet/vehicles). Only on those two pages, not on a vehicle's own page. */
export function FleetTabs() {
  return (
    <SubNav
      label="Fleet"
      items={[
        { href: "/fleet", label: "Drivers" },
        { href: "/fleet/vehicles", label: "Vehicles" },
      ]}
    />
  );
}
