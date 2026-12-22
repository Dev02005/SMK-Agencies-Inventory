import type { Metadata } from "next";
import { SettingsBack } from "@/components/ui/page-settings";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getDestinations, getPartyTypes, getRegions, getRentDrivers } from "@/lib/data";
import { createArea, createPartyType, createRegion, removeArea, removePartyType, removeRegion } from "../../parties/actions";
import { createDestination, createRentDriver } from "../../sales/new/actions";
import { removeDestination, removeRentDriver } from "./actions";
import { SavedList } from "./saved-list";

export const metadata: Metadata = { title: "Lists" };

/**
 * The saved lists to add to or delete from: party types (New party, New sale › New customer, the parties filter), and
 * the two lists New sale offers (where a bill is delivered, and who drives a rented vehicle).
 */
export default function ListsPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px] space-y-4">
      <PageHeader back={<SettingsBack href="/parties" label="Parties" />} title="Lists" subtitle="Party types, regions and their areas, destinations and rent drivers: add or delete" />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Lists />
      </Suspense>
    </div>
  );
}

async function Lists() {
  const [types, regions, destinations, drivers] = await Promise.all([getPartyTypes(), getRegions(), getDestinations(), getRentDrivers()]);
  return (
    <>
      <SavedList
        title="Party types"
        items={types.map((t) => t.label)}
        maxLength={30}
        noun="party type"
        placeholder="Like Mason or Plumber"
        hint="Supplier and Cash are always there. A type can be deleted once no party is of that type."
        onAdd={createPartyType}
        onDelete={removePartyType}
      />
      <SavedList
        title="Regions"
        items={regions.map((r) => r.name)}
        maxLength={40}
        noun="region"
        placeholder="Like Gara or Rajam"
        hint="Each region has its own areas below. A party is placed in a region and one of its areas. A region can be deleted once no party is in it."
        onAdd={createRegion}
        onDelete={removeRegion}
      />
      {regions.map((r) => (
        <SavedList
          key={r.name}
          title={`Areas in ${r.name}`}
          items={r.areas}
          maxLength={40}
          noun={`area in ${r.name}`}
          placeholder="Village or town"
          hint={`${r.parties} ${r.parties === 1 ? "party" : "parties"} in ${r.name}. An area can be deleted once no party is in it.`}
          onAdd={createArea.bind(null, r.name)}
          onDelete={removeArea.bind(null, r.name)}
        />
      ))}
      <SavedList title="Destinations" items={destinations} noun="destination" placeholder="Village or town" onAdd={createDestination} onDelete={removeDestination} />
      <SavedList title="Rent drivers" items={drivers} noun="driver" placeholder="Driver's name" onAdd={createRentDriver} onDelete={removeRentDriver} />
    </>
  );
}
