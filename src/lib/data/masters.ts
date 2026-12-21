/**
 * The firm's own lists that every screen reads: godowns, products, people, parties, vehicles, bank accounts and staff
 * details. Each is built only from the records (local-data.ts, kept in Supabase or local-data/): there is no sample
 * data, so a list with no records is simply empty. Built when the server starts and again whenever the records change.
 */
import {
  withLocalBanks,
  withLocalCustomers,
  withLocalEmployees,
  withLocalFleet,
  withLocalGodowns,
  withLocalProducts,
  withLocalProfiles,
  withLocalSuppliers,
  type FleetEntry,
} from "./local-data";
import type { BankAccount, EmployeeDetails, Godown, Party, Product, Profile, Vehicle } from "./types";

// ── People, godowns, products, parties ──────────────────────────────────────

/**
 * The owner's place in the people list: their name, mobile and email come from the records (the owner entry); the id
 * is the one every owner-only record uses.
 */
const ownerBase: Profile = { id: "u-owner", fullName: "Owner", initials: "OW", mobile: "", role: "owner", active: true };

/** The app's own entry for walk-in buyers (their name and phone are taken on each bill). */
const cashCustomer: Party = { id: "cash", name: "Cash customer", kind: "cash", creditLimit: null, openingBalance: 0, original: true };

export let godowns: Godown[];
export let products: Product[];
export let profiles: Profile[];
/** Cash customer, the suppliers and the parties added in the app. */
export let parties: Party[];

/** Builds the godowns, products, people and parties from the records. */
export function loadMasters() {
  godowns = withLocalGodowns();
  // Fresh lists, because adding a product or a party adds it to these.
  products = withLocalProducts();
  profiles = withLocalProfiles(ownerBase);
  parties = withLocalCustomers(withLocalSuppliers([cashCustomer]));
}

loadMasters();

/** The terms printed on a new quotation, which the person writing it can change. */
export function defaultTerms(): string[] {
  return ["The above prices are inclusive of all taxes.", "Unloading for cement is the buyer's responsibility.", "The above prices are FOR."];
}

// ── Vehicles ─────────────────────────────────────────────────────────────────

const kindNames: Record<Vehicle["kind"], string> = { lorry: "Lorry", van: "Van", car: "Car", bike: "Bike" };

/** "Lorry AP 30 TB 1186": how bills, expenses and transfers name a vehicle. */
export const vehicleLabel = (v: Pick<Vehicle, "kind" | "number">) => `${kindNames[v.kind]} ${v.number}`;

let fleet: FleetEntry[];
/** The firm's vehicles from the records. Odometer and service start empty until they are entered. */
export let vehicles: Vehicle[];

/** Builds the vehicles from the records. */
export function loadFleet() {
  fleet = withLocalFleet();
  vehicles = fleet.map((v) => ({ ...v, odometer: 0, nextServiceKm: 0 }));
}

loadFleet();

// ── Cash and banks ───────────────────────────────────────────────────────────

/** The admin's cash as a cash holder id (there is no office cash box; the admin's cash isn't counted). */
export const OFFICE = "office";

/** Who is holding the cash from a receipt: the field staff member who collected it, otherwise the office. */
export function cashHolderOf(receipt: { collectedBy?: string }): string {
  const by = receipt.collectedBy;
  return by && by !== "u-office" && by !== "u-owner" ? by : OFFICE;
}

/** The firms' business accounts and the owner's personal ones, from the records. */
export let bankAccounts: BankAccount[];

/** Builds the bank accounts from the records. */
export function loadBanks() {
  bankAccounts = withLocalBanks();
}

loadBanks();

// ── Staff details ────────────────────────────────────────────────────────────

/** Each staff member's designation (and the rest once entered), from the staff records. */
export let employees: EmployeeDetails[];

/** Builds the staff details from the records. */
export function loadEmployees() {
  employees = withLocalEmployees();
}

loadEmployees();

// ── Delivery towns, for the vehicle map ─────────────────────────────────────

export type Place = { name: string; lat: number; lng: number };

/** The towns we deliver to around Polaki, with their approximate position for the map. */
export const places: Place[] = [
  { name: "Polaki", lat: 18.395, lng: 84.105 },
  { name: "Narasannapeta", lat: 18.415, lng: 84.044 },
  { name: "Kotabommali", lat: 18.464, lng: 84.17 },
  { name: "Srikurmam", lat: 18.272, lng: 84.007 },
  { name: "Srikakulam", lat: 18.298, lng: 83.897 },
  { name: "Amadalavalasa", lat: 18.41, lng: 83.902 },
  { name: "Etcherla", lat: 18.27, lng: 83.83 },
  { name: "Tekkali", lat: 18.606, lng: 84.231 },
  { name: "Ponduru", lat: 18.351, lng: 83.761 },
  { name: "Palasa", lat: 18.773, lng: 84.41 },
];
