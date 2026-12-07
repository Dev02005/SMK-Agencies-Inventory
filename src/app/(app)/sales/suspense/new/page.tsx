import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink, ListSkeleton } from "@/components/ui/blocks";
import { PageHeader } from "@/components/ui/page-header";
import { getMyGodowns, getProducts, getProfiles, getStockBalances, getToday, getVehicles } from "@/lib/data";
import { LoadForm } from "./load-form";

export const metadata: Metadata = { title: "New suspense load" };

export default function NewLoadPage() {
  return (
    <div className="animate-fade-up mx-auto max-w-[760px]">
      <PageHeader back={<BackLink href="/sales/suspense">Suspense loads</BackLink>} title="New suspense load" />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <FormForToday />
      </Suspense>
    </div>
  );
}

async function FormForToday() {
  const [today, godowns, products, balances, vehicles, profiles] = await Promise.all([
    getToday(),
    getMyGodowns(),
    getProducts(),
    getStockBalances(),
    getVehicles(),
    getProfiles(),
  ]);
  // Lorries and vans only: our own, and rented ones with their own driver (the firm's own rented ones once entered).
  const delivery = vehicles.filter((v) => v.kind === "lorry" || v.kind === "van");
  const own = delivery
    .filter((v) => v.category !== "rented")
    .map((v) => ({ id: v.id, label: v.label, number: v.number, hint: [v.model, v.driverName].filter(Boolean).join(" · "), driverId: v.driverId }));
  const rentedAll = delivery.filter((v) => v.category === "rented");
  const rented = (rentedAll.some((v) => v.original) ? rentedAll.filter((v) => v.original) : rentedAll).map((v) => ({
    id: v.id,
    label: v.label,
    number: v.number,
    hint: [v.model, v.rentDriver?.name ?? v.ownerName].filter(Boolean).join(" · "),
    driver: v.rentDriver,
  }));
  const drivers = profiles.filter((p) => p.role === "driver" && p.active).map((p) => ({ id: p.id, name: p.fullName, mobile: p.mobile }));

  return (
    <LoadForm
      today={today}
      godowns={godowns.map((g) => ({ id: g.id, name: g.name }))}
      products={products.filter((p) => p.active)}
      stock={balances.filter((b) => b.qty > 0).map((b) => ({ godownId: b.godownId, productId: b.productId, qty: b.qty }))}
      ownVehicles={own}
      rentedVehicles={rented}
      drivers={drivers}
    />
  );
}
