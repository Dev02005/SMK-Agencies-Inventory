import "server-only";
import { cleanAccessPaths } from "@/lib/access";
import { mobileOf } from "@/lib/mobile";
import { defaultPartyTypes } from "@/lib/party-kinds";
import { readRecord, writeRecord } from "./store";
import type { BankAccount, CashHandover, Chit, EmployeeDetails, Expense, Godown, Lead, LoyaltySettings, Lorry, Offer, Order, Party, Payment, Product, Profile, Purchase, Quotation, Receipt, Rental, Role, Sale, StaffTarget, StockMovement, StockOut, DebitNote, VaultDocument, StockTransfer, VehicleKind, VehicleLoad } from "./types";

/**
 * The firm's own records (staff, godowns, suppliers, products, banks and vehicles, and the parties, lorries, chits,
 * rents and notes added in the app): one JSON record per list in the record store (store.ts: local-data/
 * on a computer, Supabase online), never in the code or in git. There is no sample data: a list with no record is
 * empty. They are changed only inside saving() (store.ts).
 */
const listIn = (file: string, key: string): unknown[] => {
  const data = readRecord(file) as Record<string, unknown> | undefined;
  return Array.isArray(data?.[key]) ? (data[key] as unknown[]) : [];
};

/** A record as written to its file: the `original` mark is added when it is read, not stored. */
function stored<T extends { original?: boolean }>(record: T): Omit<T, "original"> {
  const copy = { ...record };
  delete copy.original;
  return copy;
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isISODate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

// ── Staff: local-data/staff.json ─────────────────────────────────────────────────────────────────────────────────

type StaffRole = Exclude<Role, "owner">;
type LocalPerson = {
  name: string;
  designation: string;
  role: StaffRole;
  mobile: string;
  email?: string;
  /** An older staff id whose records (bills, cash, tours…) this person keeps. */
  replaces?: string;
  /** Ids of the godowns they look after. */
  godowns?: string[];
  /** Explicit permitted screen paths; omitted = role default. */
  accessPaths?: string[];
};

const staffRoles: StaffRole[] = ["office", "field", "godown", "driver"];

function isPerson(p: unknown): p is LocalPerson {
  const x = p as Partial<LocalPerson> | null;
  return Boolean(x && isText(x.name) && typeof x.mobile === "string" && typeof x.designation === "string" && staffRoles.includes(x.role as StaffRole));
}

type OwnerEntry = { name?: unknown; designation?: unknown; mobile?: unknown; email?: unknown };

/** More people who sign in as the owner does and see everything (staff.json's "admins"); they are not employees. */
type LocalAdmin = { name: string; mobile: string; designation?: string; email?: string; replaces?: string; accessPaths?: string[] };

function isAdmin(a: unknown): a is LocalAdmin {
  const x = a as Partial<LocalAdmin> | null;
  return Boolean(x && isText(x.name) && typeof x.mobile === "string");
}

// Each list here is read by loadLocal(), at the end of this file.
let staff: LocalPerson[] = [];
let admins: LocalAdmin[] = [];
let ownerEntry: OwnerEntry | undefined;

/** What the owner is called in the business ("Admin"), when the staff file says. */
export let ownerDesignation: string | undefined;

const personId = (p: LocalPerson) => p.replaces ?? `u-staff-${slug(p.name)}`;
const adminId = (a: LocalAdmin) => a.replaces ?? `u-admin-${slug(a.name)}`;

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/);
  return (words.length > 1 ? `${words[0][0]}${words[1][0]}` : name.trim().slice(0, 2)).toUpperCase();
}

// ── Profile edits: local-data/profiles.json (Settings › Account: own name and photo) ───────────────────────────────

/**
 * What each person changed about themself, keyed by their id: a name shown instead of the one on the staff list, and
 * a photo (a small square JPEG as a data URL). Kept apart from staff.json because a staff member's id comes from the
 * name there, and every sale, note and code is filed under that id.
 */
type ProfileEdit = { name?: string; photo?: string; photoAt?: string };
let profileEdits: Record<string, ProfileEdit> = {};

function readProfileEdits(): Record<string, ProfileEdit> {
  const people = (readRecord("profiles.json") as { people?: Record<string, unknown> } | undefined)?.people ?? {};
  const out: Record<string, ProfileEdit> = {};
  for (const [id, raw] of Object.entries(people)) {
    const x = raw as Partial<ProfileEdit> | null;
    if (!x || typeof x !== "object") continue;
    out[id] = {
      name: isText(x.name) ? x.name.trim() : undefined,
      photo: typeof x.photo === "string" && x.photo.startsWith("data:image/jpeg;base64,") ? x.photo : undefined,
      photoAt: typeof x.photoAt === "string" ? x.photoAt : undefined,
    };
  }
  return out;
}

/** This person's photo as a data URL, if they have one. */
export function profilePhoto(id: string): string | undefined {
  return profileEdits[id]?.photo;
}

/** Changes a person's own name and/or photo (null removes the photo); call it only inside saving(). */
export function saveLocalProfileEdit(id: string, change: { name?: string; photo?: string | null }) {
  const now = { ...profileEdits[id] };
  if (change.name !== undefined) now.name = change.name;
  if (change.photo === null) {
    delete now.photo;
    delete now.photoAt;
  } else if (change.photo !== undefined) {
    now.photo = change.photo;
    now.photoAt = Date.now().toString(36);
  }
  profileEdits = { ...profileEdits, [id]: now };
  writeRecord("profiles.json", {
    about: "Each person's own name and photo from Settings › Account, by their id. Delete someone's line to go back to the staff list's name and no photo.",
    people: profileEdits,
  });
}

/** A person with their own name and photo applied. */
function withEdits(p: Profile): Profile {
  const e = profileEdits[p.id];
  if (!e) return p;
  return {
    ...p,
    ...(e.name ? { fullName: e.name, initials: initialsOf(e.name) } : {}),
    ...(e.photo ? { photoVersion: e.photoAt ?? "1" } : {}),
  };
}

/** The owner (their own name and mobile when the file has them), the other admins, then the staff. */
export function withLocalProfiles(ownerBase: Profile): Profile[] {
  return listedProfiles(ownerBase).map(withEdits);
}

function listedProfiles(ownerBase: Profile): Profile[] {
  const entry = ownerEntry;
  const owner = [ownerBase].map((p) =>
      isText(entry?.name)
        ? {
            ...p,
            fullName: entry.name.trim(),
            initials: initialsOf(entry.name),
            mobile: typeof entry.mobile === "string" ? mobileOf(entry.mobile) : p.mobile,
            email: typeof entry.email === "string" ? entry.email.trim() : undefined,
            original: true,
          }
        : p,
    );
  const others = admins.map((a) => ({
    id: adminId(a),
    fullName: a.name.trim(),
    initials: initialsOf(a.name),
    mobile: mobileOf(a.mobile),
    email: a.email?.trim(),
    role: "owner" as const,
    ...(cleanAccessPaths(a.accessPaths) ? { accessPaths: cleanAccessPaths(a.accessPaths) } : {}),
    active: true,
    original: true,
  }));
  const people = staff.map((p) => ({
    id: personId(p),
    fullName: p.name.trim(),
    initials: initialsOf(p.name),
    mobile: mobileOf(p.mobile),
    email: p.email,
    role: p.role,
    ...(cleanAccessPaths(p.accessPaths) ? { accessPaths: cleanAccessPaths(p.accessPaths) } : {}),
    active: true,
    original: true,
  }));
  return [...owner, ...others, ...people];
}

/** What each of the other admins is called ("Admin" unless the file says). */
export function adminDesignations(): Record<string, string> {
  return Object.fromEntries(admins.map((a) => [adminId(a), a.designation?.trim() || "Admin"]));
}

/** Employee records for the staff, with their own designation. */
export function withLocalEmployees(): EmployeeDetails[] {
  // Joining date, salary and areas are not in the staff records yet: they start empty. A driver's vehicle comes from
  // the vehicles (the one they are set on).
  return staff.map((p) => ({ profileId: personId(p), designation: p.designation, joinedOn: "", monthlySalary: 0, areas: [] }));
}

// ── Godowns: local-data/godowns.json, with in-charges and linked products ─────────────────────────────

function isGodown(g: unknown): g is Godown {
  const x = g as Partial<Godown> | null;
  return Boolean(x && isText(x.id) && isText(x.name) && typeof x.place === "string");
}

let godowns: Godown[] = [];

/** The godowns, each with who looks after it and linked products. */
export function withLocalGodowns(): Godown[] {
  const assigned = staff.filter((p) => Array.isArray(p.godowns) && p.godowns.length > 0);
  return godowns.map((g) => {
    const staffInCharge = assigned.filter((p) => p.godowns!.includes(g.id)).map(personId);
    const combinedInCharge = Array.isArray(g.inCharge) && g.inCharge.length > 0
      ? Array.from(new Set(g.inCharge.filter(isText)))
      : staffInCharge;
    return {
      id: g.id,
      name: g.name.trim(),
      place: g.place.trim(),
      own: Boolean(g.own),
      inCharge: combinedInCharge,
      productIds: Array.isArray(g.productIds) ? g.productIds.filter(isText) : undefined,
      linkAllProducts: typeof g.linkAllProducts === "boolean" ? g.linkAllProducts : (g.own ?? false),
      original: true,
    };
  });
}

/** Saves a godown into godowns.json and into the memory list, so new bills/sales offer it immediately. */
export function saveLocalGodown(godownsList: Godown[], godown: Godown): Godown {
  const entry: Godown = {
    id: godown.id,
    name: godown.name.trim(),
    place: godown.place.trim(),
    own: Boolean(godown.own),
    inCharge: Array.isArray(godown.inCharge) ? godown.inCharge.filter(isText) : [],
    productIds: Array.isArray(godown.productIds) ? godown.productIds.filter(isText) : [],
    linkAllProducts: typeof godown.linkAllProducts === "boolean" ? godown.linkAllProducts : Boolean(godown.own),
    original: true,
  };
  const at = godowns.findIndex((g) => g.id === godown.id);
  if (at >= 0) {
    godowns[at] = entry;
  } else {
    godowns.push(entry);
  }
  const liveAt = godownsList.findIndex((g) => g.id === godown.id);
  if (liveAt >= 0) {
    godownsList[liveAt] = entry;
  } else {
    godownsList.push(entry);
  }
  writeRecord("godowns.json", {
    about: "Our own godowns and the cement companies' godowns where our stock is kept. In-charges and linked products configured per godown.",
    godowns,
  });
  return entry;
}

/** Deletes a godown from godowns.json and from memory lists. */
export function removeLocalGodown(godownsList: Godown[], id: string): boolean {
  removeFrom(godowns, (g) => g.id === id);
  removeFrom(godownsList, (g) => g.id === id);
  writeRecord("godowns.json", {
    about: "Our own godowns and the cement companies' godowns where our stock is kept. In-charges and linked products configured per godown.",
    godowns,
  });
  return true;
}

// ── Suppliers: local-data/suppliers.json ──────────────────────────────────────────────────────────────────────────

type LocalSupplier = { id: string; name: string; brands?: string[]; place?: string; gstin?: string; mobile?: string };

function isSupplier(s: unknown): s is LocalSupplier {
  const x = s as Partial<LocalSupplier> | null;
  return Boolean(x && isText(x.id) && isText(x.name));
}

let suppliers: LocalSupplier[] = [];

/**
 * The companies we buy from, with the brands they sell, after the parties in `base` (Cash customer); a party in `base`
 * with a supplier's id takes the supplier's details.
 */
export function withLocalSuppliers(base: Party[]): Party[] {
  if (suppliers.length === 0) return base;
  const brandsOf = (s: LocalSupplier) => (Array.isArray(s.brands) ? s.brands.filter(isText) : undefined);
  const merged = base.flatMap((p) => {
    const s = suppliers.find((x) => x.id === p.id);
    if (s) return [{ id: p.id, kind: "company" as const, name: s.name.trim(), brands: brandsOf(s), place: s.place, gstin: s.gstin, mobile: s.mobile, creditLimit: null, openingBalance: 0, original: true }];
    return p.kind === "company" ? [] : [p];
  });
  const added = suppliers
    .filter((s) => !base.some((p) => p.id === s.id))
    .map((s): Party => ({ id: s.id, name: s.name.trim(), kind: "company", place: s.place, gstin: s.gstin, mobile: s.mobile, brands: brandsOf(s), creditLimit: null, openingBalance: 0, original: true }));
  return [...merged, ...added];
}

// ── Products: local-data/products.json (added from Settings › Products; no rates: the owner prices each bill) ──────

type LocalProduct = { id: string; name?: string; brand: string; variant: string; category: string; unit: string; active?: boolean; hidden?: boolean; image?: string; price?: number; stock?: string; note?: string; original?: boolean };

const productStocks = ["in", "out", "auto"] as const;

function isProduct(p: unknown): p is LocalProduct {
  const x = p as Partial<LocalProduct> | null;
  return Boolean(x && isText(x.id) && isText(x.brand) && isText(x.variant) && isText(x.category) && isText(x.unit));
}

let productEntries: LocalProduct[] = [];

const toProduct = (p: LocalProduct): Product => ({
  id: p.id,
  name: p.name?.trim() || `${p.brand.trim()} ${p.variant.trim()}`,
  brand: p.brand.trim(),
  variant: p.variant.trim(),
  category: p.category,
  unit: p.unit,
  active: p.active ?? true,
  image: typeof p.image === "string" ? p.image : undefined,
  hidden: p.hidden === true ? true : undefined,
  price: typeof p.price === "number" && Number.isFinite(p.price) && p.price > 0 ? p.price : undefined,
  stock: productStocks.find((s) => s === p.stock),
  note: typeof p.note === "string" && p.note.trim() ? p.note.trim() : undefined,
  original: true,
});

let deletedProductIds: string[] = [];
let standardProductsCleared = false;

/** The products from products.json, without the ones deleted. */
export function withLocalProducts(): Product[] {
  return productEntries.filter((p) => !deletedProductIds.includes(p.id)).map(toProduct);
}

/** Saves a product into products.json and into `products`, the list every screen reads, so new bills offer it straight away. */
export function saveLocalProduct(products: Product[], product: Product) {
  const entry: LocalProduct = {
    id: product.id,
    name: product.name,
    brand: product.brand,
    variant: product.variant ?? product.name,
    category: product.category,
    unit: product.unit,
    active: product.active,
    hidden: product.hidden || undefined,
    image: product.image,
    price: product.price,
    stock: product.stock,
    note: product.note,
  };
  deletedProductIds = deletedProductIds.filter((id) => id !== product.id);
  const at = productEntries.findIndex((p) => p.id === product.id);
  // Replaced, not merged, so a field cleared on Edit (picture, price, note) really goes.
  if (at >= 0) productEntries[at] = { ...entry, original: productEntries[at].original };
  else productEntries.push(entry);
  // Marked as the firm's own straight away, as it would be when read back from the file.
  const saved = { ...product, original: true };
  const live = products.findIndex((p) => p.id === product.id);
  if (live >= 0) products[live] = saved;
  else products.push(saved);
  writeRecord("products.json", {
    about: "What we sell, by company and type. No rates: the owner prices each bill.",
    products: productEntries,
    deleted: deletedProductIds,
    standardCleared: standardProductsCleared,
  });
}

/** Deletes a product from products.json and from `products`. */
export function removeLocalProduct(products: Product[], id: string): boolean {
  if (!deletedProductIds.includes(id)) deletedProductIds.push(id);
  removeFrom(productEntries, (p) => p.id === id);
  removeFrom(products, (p) => p.id === id);
  writeRecord("products.json", {
    about: "What we sell, by company and type. No rates: the owner prices each bill.",
    products: productEntries,
    deleted: deletedProductIds,
    standardCleared: standardProductsCleared,
  });
  return true;
}

// ── Bank accounts: local-data/banks.json ──────────────────────────────────────────────────────────────────────────

function isAccount(a: unknown): a is BankAccount {
  const x = a as Partial<BankAccount> | null;
  return Boolean(x && isText(x.id) && isText(x.bank) && isText(x.accountNo));
}

let accounts: BankAccount[] = [];

/**
 * The firms' business accounts, then the owner's own personal accounts (an account with "scope": "personal" in
 * banks.json, added under Personal › Banks).
 */
export function withLocalBanks(): BankAccount[] {
  const real = accounts.map((a) => ({
    id: a.id,
    bank: a.bank.trim(),
    name: isText(a.name) ? a.name.trim() : a.bank.trim(),
    accountNo: a.accountNo.trim(),
    scope: a.scope === "personal" ? ("personal" as const) : ("business" as const),
    openingBalance: Number(a.openingBalance) || 0,
    firmId: a.firmId,
    ifsc: a.ifsc?.trim().toUpperCase(),
    branch: a.branch?.trim(),
    original: true,
  }));
  return [...real.filter((a) => a.scope === "business"), ...real.filter((a) => a.scope === "personal")];
}

/** Adds one of the owner's personal accounts to banks.json (Personal › Banks › Add bank); call it only inside saving(). */
export function addLocalPersonalBank(account: Omit<BankAccount, "id" | "scope" | "original" | "firmId">): BankAccount {
  const file = (readRecord("banks.json") as Record<string, unknown> | undefined) ?? {};
  const list = Array.isArray(file.accounts) ? (file.accounts as BankAccount[]) : [];
  const saved: BankAccount = { ...account, id: `acc-personal-${Date.now().toString(36)}`, scope: "personal" };
  const next = [...list, saved];
  writeRecord("banks.json", {
    ...file,
    about: "The firms' business bank accounts (Money > Banks) and the owner's personal ones (scope personal; Personal > Banks). openingBalance is the balance on the day the books start.",
    accounts: next,
  });
  accounts = next.filter(isAccount);
  return { ...saved, original: true };
}

/** Adds one of the firms' business bank accounts to banks.json (Money › Banks › Add bank); call only inside saving(). */
export function addLocalBusinessBank(account: Omit<BankAccount, "id" | "scope" | "original">): BankAccount {
  const file = (readRecord("banks.json") as Record<string, unknown> | undefined) ?? {};
  const list = Array.isArray(file.accounts) ? (file.accounts as BankAccount[]) : [];
  const saved: BankAccount = {
    ...account,
    id: `acc-${slug(account.firmId || "biz")}-${slug(account.bank).slice(0, 6) || "bank"}-${Date.now().toString(36).slice(-4)}`,
    scope: "business",
  };
  const next = [...list, saved];
  writeRecord("banks.json", {
    ...file,
    about: "The firms' business bank accounts (Money > Banks) and the owner's personal ones (scope personal; Personal > Banks). openingBalance is the balance on the day the books start.",
    accounts: next,
  });
  accounts = next.filter(isAccount);
  return { ...saved, original: true };
}

/** Updates a bank account's bank, firm, number, IFSC, branch, display name, or opening balance in banks.json; call only inside saving(). */
export function updateLocalBankAccount(
  id: string,
  change: Partial<Pick<BankAccount, "bank" | "name" | "accountNo" | "ifsc" | "branch" | "firmId" | "openingBalance">>,
): BankAccount | null {
  const file = (readRecord("banks.json") as Record<string, unknown> | undefined) ?? {};
  const list = Array.isArray(file.accounts) ? (file.accounts as BankAccount[]) : [];
  const at = list.findIndex((a) => a.id === id);
  if (at < 0) return null;
  const updated: BankAccount = { ...list[at], ...change, id };
  const next = list.map((a, i) => (i === at ? updated : a));
  writeRecord("banks.json", {
    ...file,
    about: "The firms' business bank accounts (Money > Banks) and the owner's personal ones (scope personal; Personal > Banks). openingBalance is the balance on the day the books start.",
    accounts: next,
  });
  accounts = next.filter(isAccount);
  return { ...updated, original: true };
}

/** Removes a bank account from banks.json; call only inside saving(). */
export function removeLocalBankAccount(id: string): boolean {
  const file = (readRecord("banks.json") as Record<string, unknown> | undefined) ?? {};
  const list = Array.isArray(file.accounts) ? (file.accounts as BankAccount[]) : [];
  const next = list.filter((a) => a.id !== id);
  if (next.length === list.length) return false;
  writeRecord("banks.json", {
    ...file,
    about: "The firms' business bank accounts (Money > Banks) and the owner's personal ones (scope personal; Personal > Banks). openingBalance is the balance on the day the books start.",
    accounts: next,
  });
  accounts = next.filter(isAccount);
  return true;
}

// ── Parties added in the app (Parties › New party, New sale › New customer): local-data/customers.json ────────────

// Any party type from the saved list, a supplier company or a lorry owner (never the cash counter).
function isCustomer(c: unknown): c is Party {
  const x = c as Partial<Party> | null;
  return Boolean(x && isText(x.id) && isText(x.name) && isText(x.kind) && x.kind !== "cash");
}

let customers: Party[] = [];

/** The given parties plus the parties added in the app. */
export function withLocalCustomers(base: Party[]): Party[] {
  return [...base, ...customers];
}

const writeCustomers = () =>
  writeRecord("customers.json", { about: "Parties added in the app (Parties > New party, New sale > New customer).", customers: customers.map(stored) });

/** Saves a new party and adds it to `parties` (the list every screen reads), so it can be used at once. */
export function addLocalCustomer(parties: Party[], customer: Party) {
  const saved = { ...customer, original: true };
  customers.push(saved);
  parties.push(saved);
  writeCustomers();
}

/**
 * Saves changes to a party added in the app or a supplier (suppliers keep only name, place, GSTIN, mobile and their
 * brands); false when it is neither.
 */
export function saveLocalPartyEdit(parties: Party[], party: Party): boolean {
  const at = customers.findIndex((c) => c.id === party.id);
  let saved: Party;
  if (at >= 0) {
    saved = { ...party, original: true };
    customers[at] = saved;
    writeCustomers();
  } else {
    const s = suppliers.find((x) => x.id === party.id);
    if (!s) return false;
    s.name = party.name;
    s.place = party.place;
    s.gstin = party.gstin;
    s.mobile = party.mobile;
    const file = (readRecord("suppliers.json") as Record<string, unknown> | undefined) ?? {};
    writeRecord("suppliers.json", { ...file, suppliers });
    saved = { ...party, kind: "company", creditLimit: null, openingBalance: 0, brands: s.brands, original: true };
  }
  const i = parties.findIndex((p) => p.id === party.id);
  if (i >= 0) parties[i] = saved;
  return true;
}

/** Takes the first item matching out of a list; false when there is none. */
function removeFrom<T>(list: T[], match: (item: T) => boolean): boolean {
  const at = list.findIndex(match);
  if (at < 0) return false;
  list.splice(at, 1);
  return true;
}

/** Deletes a party added in the app, or a supplier from suppliers.json; false when it is in neither. */
export function removeLocalParty(parties: Party[], id: string): boolean {
  if (removeFrom(customers, (c) => c.id === id)) writeCustomers();
  else if (removeFrom(suppliers, (s) => s.id === id)) {
    const file = (readRecord("suppliers.json") as Record<string, unknown> | undefined) ?? {};
    writeRecord("suppliers.json", { ...file, suppliers });
  } else return false;
  removeFrom(parties, (p) => p.id === id);
  return true;
}

// ── Company lorries: local-data/lorries.json (Purchases › Lorry › New lorry purchase) ──────────────────────────────

function isLorry(l: unknown): l is Lorry {
  const x = l as Partial<Lorry> | null;
  return Boolean(
    x &&
      isText(x.id) &&
      isText(x.companyId) &&
      isText(x.companyName) &&
      isText(x.lorryNo) &&
      isISODate(x.invoiceDate) &&
      Array.isArray(x.lines) &&
      x.lines.every((line) => isText(line?.productId) && typeof line.qty === "number"),
  );
}

let lorries: Lorry[] = [];

/** The lorries entered in the app. */
export function localLorries(): Lorry[] {
  return lorries;
}

const writeLorries = () =>
  writeRecord("lorries.json", {
    about: "Company lorries bought to sell straight off the truck, and what each sold for.",
    lorries: lorries.map(stored),
  });

/** Saves a new lorry, or a lorry's sale update, into lorries.json. */
export function saveLocalLorry(lorry: Lorry) {
  const saved = { ...lorry, original: true };
  const at = lorries.findIndex((l) => l.id === lorry.id);
  if (at >= 0) lorries[at] = saved;
  else lorries.unshift(saved);
  writeLorries();
}

export function removeLocalLorry(id: string): boolean {
  if (!removeFrom(lorries, (l) => l.id === id)) return false;
  writeLorries();
  return true;
}

// ── Purchases: local-data/purchases.json ──────────────────────────────────────────────────────────────────────────
let purchases: Purchase[] = [];
let deletedPurchaseIds: string[] = [];

export const localPurchases = () => purchases;
export const deletedPurchases = () => deletedPurchaseIds;

function writePurchases() {
  writeRecord("purchases.json", {
    about: "Purchases recorded in the app.",
    purchases,
    deleted: deletedPurchaseIds,
  });
}

export function saveLocalPurchase(purchase: Purchase): Purchase {
  deletedPurchaseIds = deletedPurchaseIds.filter((id) => id !== purchase.id);
  const at = purchases.findIndex((p) => p.id === purchase.id);
  if (at >= 0) purchases[at] = purchase;
  else purchases.unshift(purchase);
  writePurchases();
  return purchase;
}

export function removeLocalPurchase(id: string): boolean {
  if (!deletedPurchaseIds.includes(id)) deletedPurchaseIds.push(id);
  const removed = removeFrom(purchases, (p) => p.id === id);
  writePurchases();
  return removed || true;
}

// ── Sales: local-data/sales.json ──────────────────────────────────────────────────────────────────────────────────
let sales: Sale[] = [];
let deletedSaleIds: string[] = [];

export const localSales = () => sales;
export const deletedSales = () => deletedSaleIds;

function writeSales() {
  writeRecord("sales.json", {
    about: "Sales bills recorded in the app.",
    sales,
    deleted: deletedSaleIds,
  });
}

export function saveLocalSale(sale: Sale): Sale {
  deletedSaleIds = deletedSaleIds.filter((id) => id !== sale.id);
  const at = sales.findIndex((s) => s.id === sale.id);
  if (at >= 0) sales[at] = sale;
  else sales.unshift(sale);
  writeSales();
  return sale;
}

export function removeLocalSale(id: string): boolean {
  if (!deletedSaleIds.includes(id)) deletedSaleIds.push(id);
  const removed = removeFrom(sales, (s) => s.id === id);
  writeSales();
  return removed || true;
}

// ── Stock movements: local-data/stock-movements.json ─────────────────────────────────────────────────────────────
let stockMovements: StockMovement[] = [];

export const localStockMovements = () => stockMovements;

function writeStockMovements() {
  writeRecord("stock-movements.json", {
    about: "Stock movements recorded in the app.",
    movements: stockMovements,
  });
}

export function saveLocalStockMovements(movements: StockMovement[]): StockMovement[] {
  stockMovements.push(...movements);
  writeStockMovements();
  return movements;
}

export function updateLocalStockMovements(fn: (movements: StockMovement[]) => void): void {
  fn(stockMovements);
  writeStockMovements();
}

// ── Receipts, Payments, Expenses, Quotations, Orders: local-data/*.json ───────────────────────
let receipts: Receipt[] = [];
export const localReceipts = () => receipts;
function writeReceipts() {
  writeRecord("receipts.json", { about: "Receipts recorded in the app.", receipts });
}
export function saveLocalReceipt(receipt: Receipt): Receipt {
  const at = receipts.findIndex((r) => r.id === receipt.id);
  if (at >= 0) receipts[at] = receipt;
  else receipts.unshift(receipt);
  writeReceipts();
  return receipt;
}

let payments: Payment[] = [];
export const localPayments = () => payments;
function writePayments() {
  writeRecord("payments.json", { about: "Payments recorded in the app.", payments });
}
export function saveLocalPayment(payment: Payment): Payment {
  const at = payments.findIndex((p) => p.id === payment.id);
  if (at >= 0) payments[at] = payment;
  else payments.unshift(payment);
  writePayments();
  return payment;
}

let expenses: Expense[] = [];
export const localExpenses = () => expenses;
function writeExpenses() {
  writeRecord("expenses.json", { about: "Expenses recorded in the app.", expenses });
}
export function saveLocalExpense(expense: Expense): Expense {
  const at = expenses.findIndex((e) => e.id === expense.id);
  if (at >= 0) expenses[at] = expense;
  else expenses.unshift(expense);
  writeExpenses();
  return expense;
}

/** Deletes a receipt, payment or expense; false when it was already gone. Call inside saving(). */
export function removeLocalReceipt(id: string): boolean {
  if (!removeFrom(receipts, (r) => r.id === id)) return false;
  writeReceipts();
  return true;
}
export function removeLocalPayment(id: string): boolean {
  if (!removeFrom(payments, (p) => p.id === id)) return false;
  writePayments();
  return true;
}
export function removeLocalExpense(id: string): boolean {
  if (!removeFrom(expenses, (e) => e.id === id)) return false;
  writeExpenses();
  return true;
}

// ── Cash given between people (Money › Cash & expenses): cash-handovers.json ──
let handovers: CashHandover[] = [];
export const localHandovers = () => handovers;
function writeHandovers() {
  writeRecord("cash-handovers.json", { about: "Cash given, taken back, submitted or deposited between staff, the office and banks (Money › Cash & expenses).", handovers });
}
/** Adds or replaces one; call it only inside saving(). */
export function saveLocalHandover(handover: CashHandover): CashHandover {
  const at = handovers.findIndex((h) => h.id === handover.id);
  if (at >= 0) handovers[at] = handover;
  else handovers.unshift(handover);
  writeHandovers();
  return handover;
}
export function removeLocalHandover(id: string): boolean {
  if (!removeFrom(handovers, (h) => h.id === id)) return false;
  writeHandovers();
  return true;
}

let quotations: Quotation[] = [];
export const localQuotations = () => quotations;
function writeQuotations() {
  writeRecord("quotations.json", { about: "Quotations recorded in the app.", quotations });
}
export function saveLocalQuotation(quotation: Quotation): Quotation {
  const at = quotations.findIndex((q) => q.id === quotation.id);
  if (at >= 0) quotations[at] = quotation;
  else quotations.unshift(quotation);
  writeQuotations();
  return quotation;
}
/** Takes a quotation out of quotations.json; false when it isn't there. Call it only inside saving(). */
export function removeLocalQuotation(id: string): boolean {
  const at = quotations.findIndex((q) => q.id === id);
  if (at < 0) return false;
  quotations.splice(at, 1);
  writeQuotations();
  return true;
}

let vehicleLoads: VehicleLoad[] = [];
export const localVehicleLoads = () => vehicleLoads;
export function saveLocalVehicleLoad(load: VehicleLoad): VehicleLoad {
  const at = vehicleLoads.findIndex((l) => l.id === load.id);
  if (at >= 0) vehicleLoads[at] = load;
  else vehicleLoads.unshift(load);
  writeRecord("suspense-loads.json", { about: "Suspense loads: goods on a vehicle before the buyer is known (Sales › Suspense loads).", loads: vehicleLoads });
  return load;
}
export function removeLocalVehicleLoad(id: string): boolean {
  const removed = removeFrom(vehicleLoads, (l) => l.id === id);
  if (!removed) return false;
  writeRecord("suspense-loads.json", { about: "Suspense loads: goods on a vehicle before the buyer is known (Sales › Suspense loads).", loads: vehicleLoads });
  return true;
}

// ── Stock › Transfers: self transfers between our godowns, and stock handed to others (not sold) ──
let transfers: StockTransfer[] = [];
export const localTransfers = () => transfers;
function writeTransfers() {
  writeRecord("transfers.json", { about: "Self transfers: our stock moved between our own godowns (Stock › Transfers).", transfers });
}
export function saveLocalTransfer(t: StockTransfer): StockTransfer {
  const at = transfers.findIndex((x) => x.id === t.id);
  if (at >= 0) transfers[at] = t;
  else transfers.unshift(t);
  writeTransfers();
  return t;
}
export function removeLocalTransfer(id: string): boolean {
  if (!removeFrom(transfers, (t) => t.id === id)) return false;
  writeTransfers();
  return true;
}

// ── Personal › Documents: the owner's papers, each with its uploaded file ──
let vaultDocuments: VaultDocument[] = [];
export const localDocuments = () => vaultDocuments;
function writeDocuments() {
  writeRecord("documents.json", { about: "The owner's documents (Personal › Documents); the files themselves are stored apart, by id.", documents: vaultDocuments });
}
export function saveLocalDocument(d: VaultDocument): VaultDocument {
  const at = vaultDocuments.findIndex((x) => x.id === d.id);
  if (at >= 0) vaultDocuments[at] = d;
  else vaultDocuments.unshift(d);
  writeDocuments();
  return d;
}
export function removeLocalDocument(id: string): boolean {
  if (!removeFrom(vaultDocuments, (d) => d.id === id)) return false;
  writeDocuments();
  return true;
}

// ── Parties › Debit notes: charges the owner adds to a party's account apart from sales ──
let debitNotes: DebitNote[] = [];
export const localDebitNotes = () => debitNotes;
function writeDebitNotes() {
  writeRecord("debit-notes.json", { about: "Debit notes: charges the owner adds to a party's account apart from sales; on a supplier (kind supplier), credit notes they gave us (Parties › Credit notes).", debitNotes });
}
export function saveLocalDebitNote(n: DebitNote): DebitNote {
  const at = debitNotes.findIndex((x) => x.id === n.id);
  if (at >= 0) debitNotes[at] = n;
  else debitNotes.unshift(n);
  writeDebitNotes();
  return n;
}
export function removeLocalDebitNote(id: string): boolean {
  if (!removeFrom(debitNotes, (n) => n.id === id)) return false;
  writeDebitNotes();
  return true;
}

let stockOuts: StockOut[] = [];
export const localStockOuts = () => stockOuts;
function writeStockOuts() {
  writeRecord("stock-outs.json", { about: "Transfers to others: stock handed to people outside the firm, not sold and not billed (Stock › Transfers).", stockOuts });
}
export function saveLocalStockOut(o: StockOut): StockOut {
  const at = stockOuts.findIndex((x) => x.id === o.id);
  if (at >= 0) stockOuts[at] = o;
  else stockOuts.unshift(o);
  writeStockOuts();
  return o;
}
export function removeLocalStockOut(id: string): boolean {
  if (!removeFrom(stockOuts, (o) => o.id === id)) return false;
  writeStockOuts();
  return true;
}

let orders: Order[] = [];
export const localOrders = () => orders;
function writeOrders() {
  writeRecord("orders.json", { about: "Orders recorded in the app.", orders });
}
/** Takes an order off the list (the owner's Delete); its bills stay. */
export function removeLocalOrder(id: string): boolean {
  const before = orders.length;
  orders = orders.filter((o) => o.id !== id);
  if (orders.length === before) return false;
  writeOrders();
  return true;
}
export function saveLocalOrder(order: Order): Order {
  const at = orders.findIndex((o) => o.id === order.id);
  if (at >= 0) orders[at] = order;
  else orders.unshift(order);
  writeOrders();
  return order;
}

/** An advertisement banner on the customer portal (Settings › Customer banners): a picture, an optional title and link. */
export type Banner = { id: string; image: string; title?: string; link?: string; active: boolean; createdAt: string };
let banners: Banner[] = [];
export const localBanners = () => banners;
function writeBanners() {
  writeRecord("banners.json", { about: "Advertisement banners on the customer portal (Settings › Customer banners).", banners });
}
export function saveLocalBanner(banner: Banner): Banner {
  const at = banners.findIndex((b) => b.id === banner.id);
  if (at >= 0) banners[at] = banner;
  else banners.unshift(banner);
  writeBanners();
  return banner;
}
export function removeLocalBanner(id: string): boolean {
  const before = banners.length;
  banners = banners.filter((b) => b.id !== id);
  if (banners.length === before) return false;
  writeBanners();
  return true;
}

let leads: Lead[] = [];
export const localLeads = () => leads;
function writeLeads() {
  writeRecord("leads.json", { about: "Leads staff found in the field (Leads).", leads });
}
export function saveLocalLead(lead: Lead): Lead {
  const at = leads.findIndex((l) => l.id === lead.id);
  if (at >= 0) leads[at] = lead;
  else leads.unshift(lead);
  writeLeads();
  return lead;
}
export function removeLocalLead(id: string): boolean {
  const removed = removeFrom(leads, (l) => l.id === id);
  if (!removed) return false;
  writeLeads();
  return true;
}

let targets: StaffTarget[] = [];
export const localTargets = () => targets;
/** Sets a staff member's sales & collections target for a month, replacing theirs for that month if one is saved. */
export function saveLocalTarget(target: StaffTarget): StaffTarget {
  const at = targets.findIndex((t) => t.profileId === target.profileId && t.month === target.month);
  if (at >= 0) targets[at] = target;
  else targets.push(target);
  writeRecord("targets.json", { about: "Each staff member's monthly sales & collections target (People › Targets).", targets });
  return target;
}

// ── The owner's chits and rents (Personal): local-data/chits.json, local-data/rents.json ───────────────────────────

const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}$/.test(v);
const isScope = (v: unknown) => v === "business" || v === "personal";

function isChit(c: unknown): c is Chit {
  const x = c as Partial<Chit> | null;
  return Boolean(
    x &&
      isText(x.id) &&
      isText(x.organiser) &&
      isScope(x.scope) &&
      typeof x.totalValue === "number" &&
      typeof x.months === "number" &&
      typeof x.instalment === "number" &&
      isISODate(x.startDate) &&
      typeof x.dueDay === "number" &&
      typeof x.paidMonths === "number",
  );
}

function isRental(r: unknown): r is Rental {
  const x = r as Partial<Rental> | null;
  return Boolean(
    x &&
      isText(x.id) &&
      isText(x.property) &&
      (x.direction === "received" || x.direction === "paid") &&
      isText(x.counterparty) &&
      typeof x.monthlyRent === "number" &&
      typeof x.advance === "number" &&
      typeof x.dueDay === "number" &&
      isISODate(x.agreementEnd) &&
      isMonth(x.paidThrough) &&
      isScope(x.scope),
  );
}

let chits: Chit[] = [];
let rentals: Rental[] = [];

/** Puts a record in its list, replacing the one with the same id. */
function upsert<T extends { id: string }>(list: T[], record: T) {
  const at = list.findIndex((x) => x.id === record.id);
  if (at >= 0) list[at] = record;
  else list.push(record);
}

export function localChits(): Chit[] {
  return chits;
}

/** Saves a new chit, or an instalment or lifting recorded on one. */
export function saveLocalChit(chit: Chit) {
  upsert(chits, { ...chit, original: true });
  writeRecord("chits.json", { about: "The owner's chits, with the instalments recorded in the app (Personal > Chits).", chits: chits.map(stored) });
}

export function removeLocalChit(id: string): boolean {
  if (!removeFrom(chits, (c) => c.id === id)) return false;
  writeRecord("chits.json", { about: "The owner's chits, with the instalments recorded in the app (Personal > Chits).", chits: chits.map(stored) });
  return true;
}

export function localRentals(): Rental[] {
  return rentals;
}

/** Saves a new rent, or a month's rent recorded on one. */
export function saveLocalRental(rental: Rental) {
  upsert(rentals, { ...rental, original: true });
  writeRecord("rents.json", { about: "Rent received from tenants and rent paid, with each month recorded in the app (Personal > Rents).", rents: rentals.map(stored) });
}

export function removeLocalRental(id: string): boolean {
  if (!removeFrom(rentals, (r) => r.id === id)) return false;
  writeRecord("rents.json", { about: "Rent received from tenants and rent paid, with each month recorded in the app (Personal > Rents).", rents: rentals.map(stored) });
  return true;
}

// ── Destinations we deliver to (New sale › Destination): local-data/destinations.json ──────────────────────────────

let destinations: string[] = [];

export function localDestinations(): string[] {
  return destinations;
}

const writeDestinations = () =>
  writeRecord("destinations.json", { about: "Villages and towns we deliver to (New sale > Destination; Add destination adds more).", destinations });

export function addLocalDestination(name: string) {
  destinations.push(name);
  writeDestinations();
}

export function removeLocalDestination(name: string): boolean {
  if (!removeFrom(destinations, (d) => d === name)) return false;
  writeDestinations();
  return true;
}

// ── Regions and their areas (Settings › Lists, Parties): local-data/regions.json ──────────────────────────────────────

export type Region = { name: string; areas: string[] };
let regions: Region[] = [];

/** The saved regions (like Gara or Rajam), each with its areas (villages and towns), in the order they were added. */
export function localRegions(): Region[] {
  return regions;
}

const writeRegions = () =>
  writeRecord("regions.json", {
    about: "Regions we sell in, each with its areas (Settings > Lists). A party stores its region's name and its area as its place.",
    regions,
  });

export function addLocalRegion(name: string) {
  regions.push({ name, areas: [] });
  writeRegions();
}

export function removeLocalRegion(name: string): boolean {
  if (!removeFrom(regions, (r) => r.name === name)) return false;
  writeRegions();
  return true;
}

/** Adds areas to a region (those it already has, in any capitals, are left out); false when there is no such region. */
export function addLocalAreas(region: string, areas: string[]): boolean {
  const r = regions.find((x) => x.name === region);
  if (!r) return false;
  const have = new Set(r.areas.map((a) => a.toLowerCase()));
  const fresh = areas.filter((a) => a && !have.has(a.toLowerCase()) && have.add(a.toLowerCase()));
  if (!fresh.length) return true;
  r.areas.push(...fresh);
  writeRegions();
  return true;
}

export function removeLocalArea(region: string, area: string): boolean {
  const r = regions.find((x) => x.name === region);
  if (!r || !removeFrom(r.areas, (a) => a === area)) return false;
  writeRegions();
  return true;
}

// ── Party types (Parties › New party, Settings › Lists): local-data/party-types.json ─────────────────────────────────

let partyTypes: string[] = [];

/** The saved party types, in the order they were added; the starting list until the owner changes it. */
export function localPartyTypes(): string[] {
  return partyTypes;
}

const writePartyTypes = () =>
  writeRecord("party-types.json", {
    about: "Types of party we sell to (Parties > New party > Party type; Settings > Lists adds or deletes). Each is what a party stores as its kind.",
    types: partyTypes,
  });

export function addLocalPartyType(value: string) {
  partyTypes.push(value);
  writePartyTypes();
}

export function removeLocalPartyType(value: string): boolean {
  if (!removeFrom(partyTypes, (t) => t === value)) return false;
  writePartyTypes();
  return true;
}

// ── Drivers of rented vehicles (New sale › Rent › Driver): local-data/rent-drivers.json ───────────────────────────

let rentDrivers: string[] = [];

export function localRentDrivers(): string[] {
  return rentDrivers;
}

const writeRentDrivers = () =>
  writeRecord("rent-drivers.json", { about: "Drivers of rented vehicles (New sale > Rent > Driver; Add driver adds more).", drivers: rentDrivers });

export function addLocalRentDriver(name: string) {
  rentDrivers.push(name);
  writeRentDrivers();
}

/** Ensures a rented vehicle driver's name is also saved in rent-drivers.json so lists stay synced. */
export function syncLocalRentDriver(name: string) {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean || rentDrivers.some((d) => d.toLowerCase() === clean.toLowerCase())) return;
  rentDrivers.push(clean);
  writeRentDrivers();
}

export function removeLocalRentDriver(name: string): boolean {
  if (!removeFrom(rentDrivers, (d) => d === name)) return false;
  writeRentDrivers();
  return true;
}

// ── Quick notes (the floating notes ball): local-data/notes.json ──────────────────────────────────────────────────

/** remindAt: when to remind (ISO time); done: ticked off. */
export type StoredNote = { id: string; profileId: string; text: string; at: string; remindAt?: string; done?: boolean };

function isNote(n: unknown): n is StoredNote {
  const x = n as Partial<StoredNote> | null;
  return Boolean(x && isText(x.id) && isText(x.profileId) && isText(x.text) && isText(x.at));
}

let notes: StoredNote[] = [];

const writeNotes = () => writeRecord("notes.json", { about: "Each person's quick notes from the floating notes ball.", notes });

/** One person's quick notes. */
export function notesOf(profileId: string): StoredNote[] {
  return notes.filter((n) => n.profileId === profileId);
}

export function addLocalNote(note: StoredNote) {
  notes.unshift(note);
  writeNotes();
}

/** Changes one of that person's notes (tick it off, or not); false when it isn't theirs or is gone. Call inside saving(). */
export function updateLocalNote(profileId: string, id: string, change: Partial<Pick<StoredNote, "done">>): boolean {
  const note = notes.find((n) => n.id === id && n.profileId === profileId);
  if (!note) return false;
  Object.assign(note, change);
  writeNotes();
  return true;
}

/** Removes one of that person's notes; false when it isn't theirs or is already gone. */
export function removeLocalNote(profileId: string, id: string): boolean {
  const at = notes.findIndex((n) => n.id === id && n.profileId === profileId);
  if (at < 0) return false;
  notes.splice(at, 1);
  writeNotes();
  return true;
}

// ── Attendance: local-data/attendance.json ───────────────────────────────────────────────────────────────────────

/** One person's attendance for one day: marked by themself, verified by the owner. */
/** Present (the default), half a day, on leave or absent; an admin can set any of them on the Attendance calendar. */
export type AttendanceStatus = "present" | "half" | "leave" | "absent";
export type StoredAttendance = {
  id: string;
  profileId: string;
  date: string;
  markedAt: string;
  verified?: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  status?: AttendanceStatus;
  /** How it was made: by signing in, by tapping Mark attendance, or set by an admin. */
  via?: "sign-in" | "self" | "admin";
  note?: string;
};

function isAttendance(a: unknown): a is StoredAttendance {
  const x = a as Partial<StoredAttendance> | null;
  return Boolean(x && isText(x.id) && isText(x.profileId) && isISODate(x.date) && isText(x.markedAt));
}

let attendance: StoredAttendance[] = [];

const writeAttendance = () => writeRecord("attendance.json", { about: "Daily attendance marked by each signed-in person, verified by the owner.", attendance });

export function allAttendance(): StoredAttendance[] {
  return attendance;
}

export function addLocalAttendance(entry: StoredAttendance) {
  attendance.unshift(entry);
  writeAttendance();
}

/** Adds or replaces one entry (an admin's edit). Call inside saving(). */
export function saveLocalAttendance(entry: StoredAttendance) {
  const at = attendance.findIndex((a) => a.id === entry.id);
  if (at >= 0) attendance[at] = entry;
  else attendance.unshift(entry);
  writeAttendance();
}

/** Takes one entry out (an admin clearing a day). Call inside saving(). */
export function removeLocalAttendance(id: string): boolean {
  const before = attendance.length;
  attendance = attendance.filter((a) => a.id !== id);
  if (attendance.length === before) return false;
  writeAttendance();
  return true;
}

/** Marks one day's attendance verified; false when it isn't there or is already verified. Call inside saving(). */
export function verifyLocalAttendance(id: string, verifiedBy: string): boolean {
  const entry = attendance.find((a) => a.id === id);
  if (!entry || entry.verified) return false;
  entry.verified = true;
  entry.verifiedBy = verifiedBy;
  entry.verifiedAt = new Date().toISOString();
  writeAttendance();
  return true;
}

// ── Daily tasks (Personal › Daily activity): local-data/daily-tasks.json ────────────────────────────────────────

/** One of the owner's own tasks for a day (Personal › Daily activity). */
export type StoredDailyTask = { id: string; profileId: string; assignedBy: string; text: string; date: string; at: string; done?: boolean; doneAt?: string };

function isDailyTask(t: unknown): t is StoredDailyTask {
  const x = t as Partial<StoredDailyTask> | null;
  return Boolean(x && isText(x.id) && isText(x.profileId) && isText(x.assignedBy) && isText(x.text) && isISODate(x.date) && isText(x.at));
}

let dailyTasks: StoredDailyTask[] = [];

const writeDailyTasks = () => writeRecord("daily-tasks.json", { about: "The owner's own daily tasks, from Personal › Daily activity.", dailyTasks });

/** One person's own tasks. */
export function dailyTasksOf(profileId: string): StoredDailyTask[] {
  return dailyTasks.filter((t) => t.profileId === profileId);
}

export function addLocalDailyTask(task: StoredDailyTask) {
  dailyTasks.unshift(task);
  writeDailyTasks();
}

/** Ticks one person's own task off (or back on); false when it isn't theirs or is gone. Call inside saving(). */
export function setLocalDailyTaskDone(profileId: string, id: string, done: boolean): boolean {
  const task = dailyTasks.find((t) => t.id === id && t.profileId === profileId);
  if (!task) return false;
  task.done = done;
  task.doneAt = done ? new Date().toISOString() : undefined;
  writeDailyTasks();
  return true;
}

/** Removes a task the owner set; false when it is already gone. Call inside saving(). */
export function removeLocalDailyTask(id: string): boolean {
  const at = dailyTasks.findIndex((t) => t.id === id);
  if (at < 0) return false;
  dailyTasks.splice(at, 1);
  writeDailyTasks();
  return true;
}

// ── Loyalty points (customer portal orders): local-data/loyalty.json ────────────────────────────────────────────

/** One award (or, with a negative points, a spend) of a customer's loyalty points. */
export type StoredLoyaltyEntry = { id: string; partyId: string; points: number; reason: string; at: string; /** The order that earned (or took back) these points. */ orderId?: string };

function isLoyaltyEntry(e: unknown): e is StoredLoyaltyEntry {
  const x = e as Partial<StoredLoyaltyEntry> | null;
  return Boolean(x && isText(x.id) && isText(x.partyId) && typeof x.points === "number" && isText(x.reason) && isText(x.at));
}

let loyaltyEntries: StoredLoyaltyEntry[] = [];

/** Until the owner changes them: 10 points for each order, as before there were settings. */
export const defaultLoyaltySettings: LoyaltySettings = { enabled: true, pointsPerOrder: 10 };
let loyaltySettings: LoyaltySettings = { ...defaultLoyaltySettings };

const wholeAtLeast = (v: unknown, min: number) => typeof v === "number" && Number.isFinite(v) && v >= min;

function cleanLoyaltySettings(raw: unknown): LoyaltySettings {
  const x = (raw ?? {}) as Partial<LoyaltySettings>;
  const per = x.perAmount as { points?: unknown; every?: unknown } | undefined;
  return {
    enabled: typeof x.enabled === "boolean" ? x.enabled : defaultLoyaltySettings.enabled,
    pointsPerOrder: wholeAtLeast(x.pointsPerOrder, 0) ? (x.pointsPerOrder as number) : defaultLoyaltySettings.pointsPerOrder,
    ...(per && wholeAtLeast(per.points, 1) && wholeAtLeast(per.every, 1) ? { perAmount: { points: per.points as number, every: per.every as number } } : {}),
    ...(wholeAtLeast(x.pointValue, 0.01) ? { pointValue: x.pointValue } : {}),
    ...(wholeAtLeast(x.minRedeem, 1) ? { minRedeem: x.minRedeem } : {}),
    ...(isText(x.note) ? { note: x.note } : {}),
  };
}

const writeLoyalty = () =>
  writeRecord("loyalty.json", { about: "Loyalty points customers earn on the customer app, the owner's changes, and how points are earned.", settings: loyaltySettings, loyaltyEntries });

/** Every loyalty entry, newest first. */
export const localLoyaltyEntries = () => loyaltyEntries;

/** One customer's loyalty entries, newest first. */
export function loyaltyEntriesOf(partyId: string): StoredLoyaltyEntry[] {
  return loyaltyEntries.filter((e) => e.partyId === partyId);
}

export function addLocalLoyaltyEntry(entry: StoredLoyaltyEntry) {
  loyaltyEntries.unshift(entry);
  writeLoyalty();
}

export function removeLocalLoyaltyEntry(id: string): boolean {
  const before = loyaltyEntries.length;
  loyaltyEntries = loyaltyEntries.filter((e) => e.id !== id);
  if (loyaltyEntries.length === before) return false;
  writeLoyalty();
  return true;
}

export const localLoyaltySettings = () => loyaltySettings;

export function saveLocalLoyaltySettings(settings: LoyaltySettings) {
  loyaltySettings = cleanLoyaltySettings(settings);
  writeLoyalty();
  return loyaltySettings;
}

// ── Customer app offers: local-data/offers.json ───────────────────────────────────────────────────────────────────

let offers: Offer[] = [];
export const localOffers = () => offers;
const writeOffers = () => writeRecord("offers.json", { about: "Offers on the customer app (Customer app › Offers).", offers });

function isOffer(o: unknown): o is Offer {
  const x = o as Partial<Offer> | null;
  return Boolean(x && isText(x.id) && isText(x.title) && isText(x.kind) && isISODate(x.from) && isISODate(x.to));
}

export function saveLocalOffer(offer: Offer): Offer {
  const at = offers.findIndex((o) => o.id === offer.id);
  if (at >= 0) offers[at] = offer;
  else offers.unshift(offer);
  writeOffers();
  return offer;
}

export function removeLocalOffer(id: string): boolean {
  const before = offers.length;
  offers = offers.filter((o) => o.id !== id);
  if (offers.length === before) return false;
  writeOffers();
  return true;
}

// ── Vehicles: local-data/vehicles.json ────────────────────────────────────────────────────────────────────────────

export type FleetDocuments = { insurance?: string; tax?: string; pollution?: string; fitness?: string; permit?: string };

/** Who a vehicle is; service and GPS start empty (masters.ts). */
export type FleetEntry = {
  id: string;
  number: string;
  kind: VehicleKind;
  category: "own" | "godown" | "rented";
  model: string;
  /** A rented vehicle's own driver. */
  rentDriver?: { name: string; mobile?: string };
  /** Our own vehicle's driver (one of the staff), set by the owner on the driver's page. */
  driverId?: string;
  /** Each paper's renewal due date, set by the owner on the vehicle's page. */
  documents: FleetDocuments;
  original?: boolean;
};
/** `driverName` and `driverMobile`: a rented vehicle's own driver, filled in on a Rent delivery when it is chosen. */
type LocalVehicle = {
  number: string;
  kind: VehicleKind;
  category: FleetEntry["category"];
  model?: string;
  replaces?: string;
  driverName?: string;
  driverMobile?: string;
  /** Our own vehicle's driver: a staff member's id. */
  driver?: string;
  documents?: FleetDocuments;
};

const kinds: VehicleKind[] = ["lorry", "van", "car", "bike"];
const categories: FleetEntry["category"][] = ["own", "godown", "rented"];

function isVehicle(v: unknown): v is LocalVehicle {
  const x = v as Partial<LocalVehicle> | null;
  return Boolean(x && isText(x.number) && kinds.includes(x.kind as VehicleKind) && categories.includes(x.category as FleetEntry["category"]));
}

let vehicles: LocalVehicle[] = [];

/** The vehicles from vehicles.json; one with "replaces" keeps that older id, so its records stay its own. */
export function withLocalFleet(): FleetEntry[] {
  const real = vehicles.map((v) => ({
    id: v.replaces ?? `v-${slug(v.number)}`,
    number: v.number.trim(),
    kind: v.kind,
    category: v.category,
    model: v.model?.trim() ?? "",
    rentDriver: isText(v.driverName) ? { name: v.driverName.trim(), mobile: typeof v.driverMobile === "string" && mobileOf(v.driverMobile).length === 10 ? mobileOf(v.driverMobile) : undefined } : undefined,
    driverId: v.category !== "rented" && isText(v.driver) ? v.driver : undefined,
    documents: v.documents ?? {},
    original: true,
  }));
  return real;
}

// ── The owner's edits to a driver: their mobile number (staff.json) and the vehicle they drive (vehicles.json) ──────

/** Updates godowns.json inCharge arrays so a user's assigned godowns stay synced across Settings and People. */
function syncLocalGodownInCharge(userId: string, godownIds: string[]) {
  const allowed = new Set(godownIds);
  const file = (readRecord("godowns.json") as Record<string, unknown> | undefined) ?? {};
  const list = Array.isArray(file.godowns) ? file.godowns.filter(isGodown) : godowns;
  const next = list.map((g) => {
    const current = Array.isArray(g.inCharge) ? g.inCharge.filter((id) => id !== userId) : [];
    const inCharge = allowed.has(g.id) ? [...current, userId] : current;
    return { ...stored(g), inCharge };
  });
  godowns = next;
  writeRecord("godowns.json", {
    about: "Stock godowns (our own and the cement companies' godowns) and their in-charges.",
    godowns: next,
  });
}

/** Whether this id is a staff or secondary admin in staff.json (editable by the owner). */
export function isEditableUser(id: string) {
  return staff.some((p) => personId(p) === id) || admins.some((a) => adminId(a) === id);
}

/** Appends a new employee or admin (with optional role access overrides and godowns) to staff.json; call only inside saving(). */
export function addLocalUser(input: {
  name: string;
  role: Role;
  designation: string;
  mobile: string;
  email?: string;
  godownIds?: string[];
  accessPaths?: string[];
}): Profile {
  const file = (readRecord("staff.json") as Record<string, unknown> | undefined) ?? {};
  const existingAdmins = Array.isArray(file.admins) ? file.admins.filter(isAdmin) : [];
  const existingStaff = Array.isArray(file.staff) ? file.staff.filter(isPerson) : [];
  const usedIds = new Set<string>(["u-owner", ...existingAdmins.map(adminId), ...existingStaff.map(personId)]);
  const name = input.name.trim();
  const baseSlug = slug(name) || "user";
  const accessPaths = cleanAccessPaths(input.accessPaths);
  const godownsList = input.godownIds?.filter(isText);

  if (input.role === "owner") {
    const candidate = `u-admin-${baseSlug}`;
    const id = usedIds.has(candidate) ? `${candidate}-${Date.now().toString(36)}` : candidate;
    const entry: LocalAdmin = {
      name,
      mobile: input.mobile,
      designation: input.designation.trim() || "Admin",
      ...(input.email ? { email: input.email.trim() } : {}),
      ...(accessPaths ? { accessPaths } : {}),
      ...(id !== candidate ? { replaces: id } : {}),
    };
    const nextAdmins = [...existingAdmins, entry];
    writeRecord("staff.json", { ...file, admins: nextAdmins, staff: existingStaff });
    admins = nextAdmins;
    if (godownsList?.length) syncLocalGodownInCharge(id, godownsList);
    return withEdits({
      id,
      fullName: name,
      initials: initialsOf(name),
      mobile: mobileOf(input.mobile),
      email: entry.email,
      role: "owner",
      ...(accessPaths ? { accessPaths } : {}),
      active: true,
      original: true,
    });
  }

  const candidate = `u-staff-${baseSlug}`;
  const id = usedIds.has(candidate) ? `${candidate}-${Date.now().toString(36)}` : candidate;
  const entry: LocalPerson = {
    name,
    designation: input.designation.trim(),
    role: input.role,
    mobile: input.mobile,
    ...(input.email ? { email: input.email.trim() } : {}),
    ...(godownsList?.length ? { godowns: godownsList } : {}),
    ...(accessPaths ? { accessPaths } : {}),
    ...(id !== candidate ? { replaces: id } : {}),
  };
  const nextStaff = [...existingStaff, entry];
  writeRecord("staff.json", { ...file, admins: existingAdmins, staff: nextStaff });
  staff = nextStaff;
  if (godownsList?.length) syncLocalGodownInCharge(id, godownsList);
  return withEdits({
    id,
    fullName: name,
    initials: initialsOf(name),
    mobile: mobileOf(input.mobile),
    email: entry.email,
    role: input.role,
    ...(accessPaths ? { accessPaths } : {}),
    active: true,
    original: true,
  });
}

/** Updates a user's details, role, godown assignments, and custom screen access in staff.json (call inside saving()). */
export function saveLocalUserDetails(
  id: string,
  change: {
    name?: string;
    role?: Role;
    mobile?: string;
    email?: string | null;
    designation?: string;
    godownIds?: string[];
    accessPaths?: string[] | null;
  },
): boolean {
  const file = (readRecord("staff.json") as Record<string, unknown> | undefined) ?? {};
  const existingAdmins = Array.isArray(file.admins) ? file.admins.filter(isAdmin) : [];
  const existingStaff = Array.isArray(file.staff) ? file.staff.filter(isPerson) : [];

  const staffAt = existingStaff.findIndex((p) => personId(p) === id);
  const adminAt = existingAdmins.findIndex((a) => adminId(a) === id);
  if (staffAt < 0 && adminAt < 0) return false;

  const prev = staffAt >= 0 ? existingStaff[staffAt] : existingAdmins[adminAt];
  const prevRole: Role = staffAt >= 0 ? existingStaff[staffAt].role : "owner";
  const nextRole: Role = change.role ?? prevRole;
  const name = change.name !== undefined ? change.name.trim() : prev.name.trim();
  const mobile = change.mobile !== undefined ? change.mobile : prev.mobile;
  const email = change.email === null ? undefined : change.email !== undefined ? (change.email.trim() || undefined) : prev.email;
  const designation = change.designation !== undefined ? change.designation.trim() : (prev.designation?.trim() || "Admin");
  const accessPaths =
    change.accessPaths === null
      ? undefined
      : change.accessPaths !== undefined
        ? cleanAccessPaths(change.accessPaths)
        : prev.accessPaths;
  const prevGodowns = staffAt >= 0 ? existingStaff[staffAt].godowns : undefined;
  const godownsAssigned = change.godownIds !== undefined ? change.godownIds.filter(isText) : prevGodowns;

  const nextAdmins = existingAdmins.filter((_, i) => i !== adminAt);
  const nextStaff = existingStaff.filter((_, i) => i !== staffAt);

  if (nextRole === "owner") {
    const entry: LocalAdmin = {
      name,
      mobile,
      designation: designation || "Admin",
      ...(email ? { email } : {}),
      ...(accessPaths ? { accessPaths } : {}),
      replaces: id,
    };
    if (adminAt >= 0) nextAdmins.splice(adminAt, 0, entry);
    else nextAdmins.push(entry);
  } else {
    const entry: LocalPerson = {
      name,
      designation,
      role: nextRole,
      mobile,
      ...(email ? { email } : {}),
      ...(godownsAssigned?.length ? { godowns: godownsAssigned } : {}),
      ...(accessPaths ? { accessPaths } : {}),
      replaces: id,
    };
    if (staffAt >= 0) nextStaff.splice(staffAt, 0, entry);
    else nextStaff.push(entry);
  }

  writeRecord("staff.json", { ...file, admins: nextAdmins, staff: nextStaff });
  admins = nextAdmins;
  staff = nextStaff;
  if (change.godownIds !== undefined) syncLocalGodownInCharge(id, change.godownIds);
  if (prevRole === "driver" && nextRole !== "driver") saveLocalDriverVehicle(id, "");
  return true;
}

/**
 * Puts a driver on one of our own vehicles (or on none, with ""): they come off any other vehicle, and a driver
 * already on that vehicle comes off it. Call it only inside saving(); false when the vehicle isn't one of ours.
 */
export function saveLocalDriverVehicle(driverId: string, vehicleId: string): boolean {
  const file = (readRecord("vehicles.json") as Record<string, unknown> | undefined) ?? {};
  const list = Array.isArray(file.vehicles) ? (file.vehicles as LocalVehicle[]) : [];
  const idOf = (v: LocalVehicle) => v.replaces ?? `v-${slug(v.number)}`;
  if (vehicleId && !list.some((v) => isVehicle(v) && idOf(v) === vehicleId && v.category !== "rented")) return false;
  const next = list.map((v) => {
    if (!isVehicle(v)) return v;
    if (idOf(v) === vehicleId) return { ...v, driver: driverId };
    if (v.driver === driverId) {
      const rest = { ...v };
      delete rest.driver;
      return rest;
    }
    return v;
  });
  writeRecord("vehicles.json", { ...file, vehicles: next });
  vehicles = next.filter(isVehicle);
  return true;
}

/** What the owner can change on a vehicle (Vehicles › the vehicle › Edit). */
export type VehicleChange = {
  number: string;
  kind: VehicleKind;
  category: FleetEntry["category"];
  model: string;
  /** Rented: its own driver. */
  driverName?: string;
  driverMobile?: string;
  /** Own lorry or van: the staff driver on it ("" for none). */
  driver?: string;
  /** Each paper's renewal due date; left out to leave them as they are. */
  documents?: FleetDocuments;
};

/**
 * Changes one of the firm's own vehicles in vehicles.json; call it only inside saving(). Returns its id afterwards (a
 * new number gives a vehicle without "replaces" a new id), or null when it isn't one of them. A staff driver put on
 * it comes off any other vehicle.
 */
export function saveLocalVehicle(id: string, change: VehicleChange): string | null {
  const file = (readRecord("vehicles.json") as Record<string, unknown> | undefined) ?? {};
  const list = Array.isArray(file.vehicles) ? (file.vehicles as LocalVehicle[]) : [];
  const idOf = (v: LocalVehicle) => v.replaces ?? `v-${slug(v.number)}`;
  const at = list.findIndex((v) => isVehicle(v) && idOf(v) === id);
  if (at < 0) return null;
  const old = list[at];
  const updated: LocalVehicle = {
    number: change.number,
    kind: change.kind,
    category: change.category,
    model: change.model || undefined,
    documents: change.documents ?? old.documents,
    ...(old.replaces ? { replaces: old.replaces } : {}),
  };
  if (change.category === "rented") {
    if (change.driverName) updated.driverName = change.driverName;
    if (change.driverMobile) updated.driverMobile = change.driverMobile;
  } else if (change.driver) {
    updated.driver = change.driver;
  }
  const newId = idOf(updated);
  if (list.some((v, i) => i !== at && isVehicle(v) && idOf(v) === newId)) return null;
  const next = list.map((v, i) => {
    if (i === at) return updated;
    if (updated.driver && v.driver === updated.driver) {
      const rest = { ...v };
      delete rest.driver;
      return rest;
    }
    return v;
  });
  writeRecord("vehicles.json", { ...file, vehicles: next });
  vehicles = next.filter(isVehicle);
  if (change.category === "rented" && change.driverName?.trim()) {
    syncLocalRentDriver(change.driverName);
  }
  return newId;
}

// ── Reading the lists ─────────────────────────────────────────────────────────────────────────────────────────────

/** Reads every list from the records: when the server starts, and again whenever they change (index.ts). */
export function loadLocal() {
  staff = listIn("staff.json", "staff").filter(isPerson);
  admins = listIn("staff.json", "admins").filter(isAdmin);
  ownerEntry = (readRecord("staff.json") as { owner?: OwnerEntry } | undefined)?.owner;
  ownerDesignation = isText(ownerEntry?.designation) ? ownerEntry.designation.trim() : undefined;
  godowns = listIn("godowns.json", "godowns").filter(isGodown);
  suppliers = listIn("suppliers.json", "suppliers").filter(isSupplier);
  const prodDoc = readRecord("products.json") as { products?: unknown[]; deleted?: unknown[]; standardCleared?: boolean } | undefined;
  productEntries = (Array.isArray(prodDoc?.products) ? prodDoc.products : []).filter(isProduct);
  deletedProductIds = (Array.isArray(prodDoc?.deleted) ? prodDoc.deleted : []).filter(isText);
  standardProductsCleared = Boolean(prodDoc?.standardCleared);
  accounts = listIn("banks.json", "accounts").filter(isAccount);
  customers = listIn("customers.json", "customers")
    .filter(isCustomer)
    .map((c) => ({ ...c, creditLimit: typeof c.creditLimit === "number" ? c.creditLimit : null, openingBalance: Number(c.openingBalance) || 0, original: true }));
  lorries = listIn("lorries.json", "lorries")
    .filter(isLorry)
    // Lorries saved from the old sample purchases (marked "sample") are left out.
    .filter((l) => !(l as { sample?: boolean }).sample)
    .map((l) => ({ ...l, original: true }));
  chits = listIn("chits.json", "chits")
    .filter(isChit)
    .map((c) => ({ ...c, original: true }));
  rentals = listIn("rents.json", "rents")
    .filter(isRental)
    .map((r) => ({ ...r, original: true }));
  destinations = listIn("destinations.json", "destinations")
    .filter(isText)
    .map((d) => d.trim().replace(/\s+/g, " "));
  const savedTypes = [...new Set(listIn("party-types.json", "types").filter(isText).map((t) => t.trim().replace(/\s+/g, " ")))];
  partyTypes = savedTypes.length ? savedTypes : [...defaultPartyTypes];
  const tidy = (t: string) => t.trim().replace(/\s+/g, " ");
  regions = [];
  for (const r of listIn("regions.json", "regions")) {
    const name = typeof (r as Region)?.name === "string" ? tidy((r as Region).name) : "";
    if (!name || regions.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    const areas = Array.isArray((r as Region).areas) ? (r as Region).areas.filter(isText).map(tidy).filter(Boolean) : [];
    regions.push({ name, areas: [...new Map(areas.map((a) => [a.toLowerCase(), a])).values()] });
  }
  rentDrivers = listIn("rent-drivers.json", "drivers")
    .filter(isText)
    .map((d) => d.trim().replace(/\s+/g, " "));
  notes = listIn("notes.json", "notes").filter(isNote);
  vehicles = listIn("vehicles.json", "vehicles").filter(isVehicle);
  profileEdits = readProfileEdits();
  const purchDoc = readRecord("purchases.json") as { purchases?: unknown[]; deleted?: unknown[] } | undefined;
  deletedPurchaseIds = (Array.isArray(purchDoc?.deleted) ? purchDoc.deleted : []).filter(isText);
  purchases = (listIn("purchases.json", "purchases") as Purchase[])
    .filter((p) => p && isText(p.id) && !deletedPurchaseIds.includes(p.id))
    .map((p) => ({ ...p, original: true }));

  const salesDoc = readRecord("sales.json") as { sales?: unknown[]; deleted?: unknown[] } | undefined;
  deletedSaleIds = (Array.isArray(salesDoc?.deleted) ? salesDoc.deleted : []).filter(isText);
  sales = (listIn("sales.json", "sales") as Sale[])
    .filter((s) => s && isText(s.id) && !deletedSaleIds.includes(s.id))
    .map((s) => ({ ...s, original: true }));
  stockMovements = (listIn("stock-movements.json", "movements") as StockMovement[])
    .filter((m) => m && isText(m.id));
  receipts = (listIn("receipts.json", "receipts") as Receipt[]).filter((r) => r && isText(r.id));
  payments = (listIn("payments.json", "payments") as Payment[]).filter((p) => p && isText(p.id));
  expenses = (listIn("expenses.json", "expenses") as Expense[]).filter((e) => e && isText(e.id));
  handovers = (listIn("cash-handovers.json", "handovers") as CashHandover[]).filter(
    (h) => h && isText(h.id) && isISODate(h.date) && isText(h.from) && isText(h.to) && typeof h.amount === "number" && Number.isFinite(h.amount) && h.amount > 0,
  );
  quotations = (listIn("quotations.json", "quotations") as Quotation[]).filter((q) => q && isText(q.id));
  orders = (listIn("orders.json", "orders") as Order[]).filter((o) => o && isText(o.id));
  banners = (listIn("banners.json", "banners") as Banner[]).filter((b) => b && isText(b.id) && isText(b.image));
  vehicleLoads = (listIn("suspense-loads.json", "loads") as VehicleLoad[]).filter((l) => l && isText(l.id) && Array.isArray(l.lines));
  transfers = (listIn("transfers.json", "transfers") as StockTransfer[]).filter((t) => t && isText(t.id) && Array.isArray(t.lines));
  stockOuts = (listIn("stock-outs.json", "stockOuts") as StockOut[]).filter((o) => o && isText(o.id) && Array.isArray(o.lines));
  vaultDocuments = (listIn("documents.json", "documents") as VaultDocument[]).filter((d) => d && isText(d.id) && isText(d.title));
  debitNotes = (listIn("debit-notes.json", "debitNotes") as DebitNote[]).filter((n) => n && isText(n.id) && isText(n.partyId) && Number.isFinite(n.amount));
  leads = (listIn("leads.json", "leads") as Lead[]).filter((l) => l && isText(l.id));
  targets = (listIn("targets.json", "targets") as StaffTarget[]).filter((t) => t && isText(t.profileId) && isText(t.month));
  attendance = listIn("attendance.json", "attendance").filter(isAttendance);
  dailyTasks = listIn("daily-tasks.json", "dailyTasks").filter(isDailyTask);
  loyaltyEntries = listIn("loyalty.json", "loyaltyEntries").filter(isLoyaltyEntry);
  loyaltySettings = cleanLoyaltySettings((readRecord("loyalty.json") as { settings?: unknown } | undefined)?.settings);
  offers = listIn("offers.json", "offers").filter(isOffer);
}

loadLocal();
