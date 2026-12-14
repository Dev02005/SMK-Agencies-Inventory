"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, getVehicle, isPersonalVehicle, updateVehicleDetails } from "@/lib/data";
import type { FleetDocuments } from "@/lib/data/local-data";
import { mobileOf } from "@/lib/mobile";

export type VehicleInput = {
  number: string;
  group: "commercial" | "rented" | "personal";
  kind: "lorry" | "van" | "car" | "bike";
  model: string;
  driverName: string;
  driverMobile: string;
  driver: string;
};
export type VehicleResult = { ok: true; id: string } | { ok: false; problem: string };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** "ap39wc2468" or "AP 39 WC 2468" → "AP 39 WC 2468"; null when it doesn't look like a number plate. */
function plate(input: string) {
  const flat = input.replace(/[\s-]/g, "").toUpperCase();
  const m = /^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/.exec(flat);
  return m ? [m[1], m[2], m[3], m[4].padStart(4, "0")].filter(Boolean).join(" ") : null;
}

/** The owner changes one of the firm's own vehicles: Vehicles › the vehicle › Edit. */
export async function updateVehicle(id: string, input: VehicleInput): Promise<VehicleResult> {
  if ((await getCurrentUser()).role !== "owner") return { ok: false, problem: "Only the owner can edit vehicles." };
  const existing = await getVehicle(String(id));
  if (!existing) return { ok: false, problem: "This vehicle is no longer in the list." };
  const number = plate(text(input?.number, 20));
  if (!number) return { ok: false, problem: "Enter the vehicle number, like AP 39 WC 2468." };
  const group = input.group;
  const kind = input.kind;
  const kindsFor = { commercial: ["lorry", "van"], rented: ["lorry", "van"], personal: ["car", "bike"] } as const;
  if (!(group in kindsFor) || !(kindsFor[group] as readonly string[]).includes(kind)) return { ok: false, problem: "Choose the type of vehicle." };
  // Personal cars and bikes live only in Private, and never move to or from Fleet through this editor: the open
  // Fleet page's form only offers commercial and rented, but the server checks it too, so a crafted request can't
  // cross that line either.
  if (isPersonalVehicle(existing) !== isPersonalVehicle({ category: group === "rented" ? "rented" : "own", kind }))
    return { ok: false, problem: "A vehicle can't move between Fleet and Private here." };
  const model = text(input.model, 60);
  const driverName = text(input.driverName, 40);
  const driverMobile = mobileOf(text(input.driverMobile, 20));
  if (group === "rented" && driverMobile && driverMobile.length !== 10) return { ok: false, problem: "Enter the driver's 10-digit mobile number, or leave it empty." };
  const res = await updateVehicleDetails(String(id), {
    number,
    kind,
    category: group === "rented" ? "rented" : "own",
    model,
    driverName: group === "rented" ? driverName || undefined : undefined,
    driverMobile: group === "rented" ? driverMobile || undefined : undefined,
    driver: group === "commercial" ? text(input.driver, 80) || undefined : undefined,
  });
  if (res.ok) {
    revalidatePath("/fleet", "layout");
    revalidatePath("/people", "layout");
    revalidatePath("/sales/new");
    revalidatePath("/sales/suspense/new");
    revalidatePath("/personal/vehicles", "layout");
    revalidatePath("/reports");
  }
  return res;
}

/** The owner sets or changes a vehicle's papers (insurance, road tax, pollution, fitness, permit): Fleet › the vehicle › Papers › Edit. A renewal due within 15 days shows as a notification. */
export async function updateVehiclePapers(id: string, documents: FleetDocuments): Promise<VehicleResult> {
  if ((await getCurrentUser()).role !== "owner") return { ok: false, problem: "Only the owner can edit vehicle papers." };
  const existing = await getVehicle(id);
  if (!existing) return { ok: false, problem: "This vehicle is no longer in the list." };
  const res = await updateVehicleDetails(id, {
    number: existing.number,
    kind: existing.kind,
    category: existing.category,
    model: existing.model,
    driverName: existing.category === "rented" ? existing.rentDriver?.name : undefined,
    driverMobile: existing.category === "rented" ? existing.rentDriver?.mobile : undefined,
    driver: existing.category !== "rented" ? existing.driverId : undefined,
    documents,
  });
  if (res.ok) {
    revalidatePath("/fleet", "layout");
    revalidatePath("/personal/vehicles", "layout");
    revalidatePath("/notifications");
  }
  return res;
}
