import type { ReactNode } from "react";

// No Vehicles/Trips/Map/Drivers tab bar here; each page is reached from elsewhere (People, Reports) or its own links.
export default function FleetLayout({ children }: { children: ReactNode }) {
  return <div className="animate-fade-up">{children}</div>;
}
