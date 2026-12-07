import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BackLink, ListSkeleton, SampleChip } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getDestinations, getFirm, getFirms, getMyGodowns, getNextBillNo, getParties, getProducts, getProfiles, getStockBalances, getVehicleLoads, getVehicles } from "@/lib/data";
import { formatNumber } from "@/lib/format";
import { unitLabel } from "@/lib/sales";
import { todayISO } from "@/lib/format";
import { NewSaleForm } from "./new-sale-form";
import { isBuyer } from "@/lib/party-kinds";

export const metadata: Metadata = { title: "New sale" };

export default function NewSalePage({ searchParams }: PageProps<"/sales/new">) {
  return (
    <div className="animate-fade-up">
      <PageHeader back={<BackLink href="/sales">Sales</BackLink>} title="New sale" actions={<SampleChip />} />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <FormForToday searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Rendered per request so the bill date defaults to today and balances are current. */
async function FormForToday({ searchParams }: { searchParams: PageProps<"/sales/new">["searchParams"] }) {
  await connection();
  const { load: loadParam } = await searchParams;
  const [firm, firms, parties, products, godowns, vehicles, nextBillNo, destinations, profiles, balances, allLoads] = await Promise.all([
    getFirm(),
    getFirms(),
    getParties(),
    getProducts(),
    getMyGodowns(),
    getVehicles(),
    getNextBillNo(),
    getDestinations(),
    getProfiles(),
    // Only the godowns this person may see (getStockBalances), so everyone sees the same stock for a godown.
    getStockBalances(),
    // The owner's suspense loads (empty for everyone else).
    getVehicleLoads(),
  ]);
  const loads = allLoads
    .filter((l) => !l.assigned && !l.cancelled)
    .map((l) => ({
      id: l.id,
      label: `Load #${l.loadNo} · ${l.vehicleNo} · ${l.items.map((i) => `${formatNumber(i.qty)} ${unitLabel[i.unit] ?? i.unit} ${i.name}`).join(", ")}`,
      godownId: l.godownId,
      rented: l.rented,
      vehicleId: l.vehicleId,
      lines: l.lines,
    }));
  const fromLoad = typeof loadParam === "string" ? loads.find((l) => l.id === loadParam) : undefined;
  // The load's goods left the godown when they were loaded; for this bill they count as still there.
  const stock = balances.map((b) => ({ godownId: b.godownId, productId: b.productId, qty: b.qty }));
  for (const l of fromLoad?.lines ?? []) {
    const row = stock.find((b) => b.godownId === fromLoad!.godownId && b.productId === l.productId);
    if (row) row.qty += l.qty;
    else stock.push({ godownId: fromLoad!.godownId, productId: l.productId, qty: l.qty });
  }
  const buyers = parties
    .filter((p) => p.kind === "cash" || isBuyer(p.kind))
    .map((p) => ({ id: p.id, name: p.name, place: p.place, kind: p.kind, creditLimit: p.creditLimit, outstanding: Math.max(p.balance, 0), mobile: p.mobile }));
  // Delivery vehicles only: our lorries and vans for FOR, and rented ones (with their owner) for RENT.
  const delivery = vehicles.filter((v) => v.kind === "lorry" || v.kind === "van");
  const ownVehicles = delivery
    .filter((v) => v.category !== "rented")
    .map((v) => ({ id: v.id, label: v.label, hint: [v.model, v.driverName].filter(Boolean).join(" · "), driverId: v.driverId }));
  // Our own drivers, for FOR deliveries.
  const ownDrivers = profiles.filter((p) => p.role === "driver" && p.active).map((p) => ({ id: p.id, name: p.fullName }));
  // Rented vehicles, each with its own driver. Once the firm's own rented vehicles are entered, the sample one goes.
  const rented = delivery.filter((v) => v.category === "rented");
  const rentedVehicles = (rented.some((v) => v.original) ? rented.filter((v) => v.original) : rented).map((v) => ({
    id: v.id,
    label: v.label,
    hint: [v.model, v.rentDriver?.name ?? v.ownerName].filter(Boolean).join(" · "),
    driver: v.rentDriver,
  }));
  return (
    <NewSaleForm
      key={`sale-form-${nextBillNo}-${fromLoad?.id ?? ""}`}
      firms={firms.map((f) => ({ id: f.id, name: f.name, gstin: f.gstin }))}
      primaryFirmId={firm.id}
      products={products.filter((p) => p.active)}
      parties={buyers}
      godowns={godowns}
      stock={stock.filter((b) => b.qty > 0)}
      loads={loads}
      fromLoad={fromLoad}
      ownVehicles={ownVehicles}
      rentedVehicles={rentedVehicles}
      nextBillNo={nextBillNo}
      destinations={destinations}
      ownDrivers={ownDrivers}
      today={todayISO()}
    />
  );
}
