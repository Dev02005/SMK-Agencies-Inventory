/**
 * Data access for every screen: the firm's own records (local-data.ts, kept in local-data/ or in Supabase by
 * store.ts) and the lists built from them (masters.ts). There is no sample data. Screens only call these functions.
 */
import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { isEmployeeSignInAllowed } from "@/lib/app-name-defaults";
import { requireSession, requireSysAdmin } from "@/lib/auth";
import { customPinPartyIds } from "@/lib/customer-pins";
import { formatDate, formatINR, todayISO } from "@/lib/format";
import { canUserOpen } from "@/lib/access";
import { billName, expenseHeadLabel, paymentModeLabels } from "@/lib/labels";
import { customCodeUserIds } from "@/lib/passwords";
import { checkCredit, cleanCharges, toMT } from "@/lib/sales";
import { lorryMissing } from "@/lib/lorries";
import { isLowStock } from "@/lib/limits";
import { damageLine, type DamageLine } from "@/lib/damaged-bags";
import { getSysAdminMeta } from "@/lib/sysadmin-auth";
import { SYSADMIN_USER_ID } from "@/lib/sysadmin-session";
import * as base from "./masters";
import { loadAppName } from "./app-name";
import { loadAboutUs, loadFaqs } from "./faq-about";
import { buildBackupPayload, readBackupOverview, saveBackupSnapshot, type BackupCounts, type BackupOverview, type BackupSummary } from "./backups";
import { addExpenseHeadRecord, expenseHeadLabelMap, readExpenseHeadsFile, removeExpenseHeadRecord, renameExpenseHeadRecord, type ExpenseHeadItem } from "./expense-heads";
import { loadFirms } from "./firms";
import { readPolicies, writePolicies } from "./policies";
import { addLocalAreas, addLocalRegion, localRegions, removeLocalArea, removeLocalRegion, type Region, addLocalCustomer, addLocalDestination, addLocalPartyType, localPartyTypes, removeLocalPartyType, addLocalUser, addLocalNote, addLocalRentDriver, adminDesignations, loadLocal, localRentDrivers, removeLocalChit, removeLocalDestination, removeLocalGodown, removeLocalLorry, removeLocalParty, saveLocalPartyEdit, removeLocalProduct, removeLocalRentDriver, removeLocalRental, localChits, localDestinations, localRentals, saveLocalChit, saveLocalGodown, saveLocalRental, localLorries, isEditableUser, notesOf, ownerDesignation, profilePhoto, removeLocalNote, updateLocalNote, saveLocalDriverVehicle, saveLocalLorry, saveLocalProduct, saveLocalProfileEdit, saveLocalUserDetails, saveLocalVehicle, type VehicleChange, addLocalBusinessBank, addLocalPersonalBank, removeLocalBankAccount, updateLocalBankAccount, localPurchases, saveLocalPurchase, localSales, saveLocalSale, localStockMovements, saveLocalStockMovements, updateLocalStockMovements, localOrders, saveLocalOrder, removeLocalOrder, localBanners, saveLocalBanner, removeLocalBanner, type Banner, localQuotations, saveLocalQuotation, removeLocalQuotation, localExpenses, saveLocalExpense, removeLocalExpense, removeLocalReceipt, removeLocalPayment, localReceipts, saveLocalReceipt, localPayments, saveLocalPayment, deletedPurchases, removeLocalPurchase, deletedSales, removeLocalSale, localVehicleLoads, removeLocalVehicleLoad, saveLocalVehicleLoad, localTransfers, saveLocalTransfer, removeLocalTransfer, localStockOuts, saveLocalStockOut, removeLocalStockOut, localDebitNotes, saveLocalDebitNote, removeLocalDebitNote, localDocuments, saveLocalDocument, removeLocalDocument, localLeads, saveLocalLead, removeLocalLead, localTargets, saveLocalTarget, allAttendance, addLocalAttendance, verifyLocalAttendance, type StoredAttendance, dailyTasksOf, addLocalDailyTask, setLocalDailyTaskDone, removeLocalDailyTask, type StoredDailyTask, loyaltyEntriesOf, addLocalLoyaltyEntry, localLoyaltyEntries, removeLocalLoyaltyEntry, localLoyaltySettings, saveLocalLoyaltySettings, localOffers, saveLocalOffer, removeLocalOffer, type StoredLoyaltyEntry } from "./local-data";
import { offerConditions, offerShortBy, offerStatus, offerText, productsSummary, type OfferLine, type OfferStatus } from "@/lib/offers";
import type { LoyaltySettings, Offer, OfferKind } from "./types";
import { readReminderSetupFile, resetReminderSetupFile, writeReminderSetupFile } from "./reminders";
import { readProductCategories, writeProductCategories } from "./product-categories";
import { cadences, periodOf, readChecklist, writeChecklist, type Cadence, type ChecklistItem } from "./checklist";
import { localHandovers, removeLocalAttendance, removeLocalHandover, saveLocalAttendance, saveLocalHandover, type AttendanceStatus } from "./local-data";
import type { Firm, ProductStock } from "./types";
import { categoryLabel } from "@/lib/product-options";
import { dataVersion, readRecord, saving, syncRecords, whenRecordsChange } from "./store";
import type { Ageing, BankEntry, DebitNote, CashCount, CashHandover, CashHolder, Chit, Delivery, Expense, Godown, InsurancePolicy, Lead, LedgerEntry, Loan, Lorry, Order, OrderPaymentStatus, OrderStatus, Party, Payment, Product, Profile, Purchase, Quotation, Receipt, Reminder, ReminderRules, ReminderTemplate, Rental, Role, SalarySlip, Sale, SaleLine, SaleStatus, ServiceRecord, StaffTarget, StockMovement, StockOut, StockSource, StockTransfer, TourVisit, TransportMode, Trip, Vehicle, VaultDocument, VehicleLoad } from "./types";
import { isOpenOrderStatus } from "./types";
import { mobileOf } from "@/lib/mobile";
import { isBuyer, partyKindLabel, type BuyerKind, type PartyType } from "@/lib/party-kinds";

// Every type from types.ts (it has only types, so a plain re-export is the same; graphify's parser can't read `export type *`).
export * from "./types";

/**
 * What is not saved in the records yet: these screens show nothing until a way to enter them is built. Kept as typed
 * empty lists so the screens and reports that read them stay in shape.
 */
const notStoredYet = {
  cashCounts: [] as CashCount[],
  reminders: [] as Reminder[],
  bankExtras: [] as BankEntry[],
  visits: [] as TourVisit[],
  loans: [] as Loan[],
  salarySlips: [] as SalarySlip[],
  deliveries: [] as Delivery[],
  serviceLog: [] as ServiceRecord[],
  trips: [] as Trip[],
};

// When the records change on another server (online), every list built from them is built again, in the order they
// depend on each other.
whenRecordsChange(() => {
  loadLocal();
  base.loadFleet();
  base.loadMasters();
  base.loadBanks();
  base.loadEmployees();
});

/** The latest records, fetched once per request (online; on a computer there is nothing to fetch). */
const synced = cache(syncRecords);

/** Today in India (YYYY-MM-DD), as of the request being answered (set by live()). */
let today = todayISO();

/**
 * Today's date in India (YYYY-MM-DD), with the latest records. Every reader of records awaits this first. It waits
 * for the request (connection), so neither a date nor a record is ever frozen into a page at build time.
 */
async function live() {
  await connection();
  await synced();
  today = todayISO();
  return today;
}

/** Today (YYYY-MM-DD) in India time, for every screen. */
export async function getToday() {
  return live();
}

/** The time now (ms since 1970), read at request time; clocks on the page tick on from it. */
export async function getNow() {
  await connection();
  return Date.now();
}

export type PartyWithBalance = Party & {
  /** Positive = they owe us (Dr); negative = we owe them (Cr). */
  balance: number;
  overdue30: number;
};
export type SaleWithParty = Sale & { partyName: string };

// ── Masters ──────────────────────────────────────────────────────────────────

/** The primary firm: sales are billed from it, and it heads the sign-in page, reports and statements. */
export async function getFirm() {
  const firms = await loadFirms();
  return firms.find((f) => f.primary) ?? firms[0];
}

/** Every firm the owner has, in the order they were added (one of them is marked primary). */
export async function getFirms() {
  return loadFirms();
}

/** The app's own name and short name (Settings › App name); the primary firm's name until one is saved. */
export async function getAppName() {
  return loadAppName();
}

/** Frequently asked questions (Settings › FAQ) with built-in defaults until customized. */
export async function getFaqs() {
  return loadFaqs();
}

/** Business overview & highlights (Settings › About us) shown in Settings and the Customer App. */
export async function getAboutUs() {
  return loadAboutUs();
}

/** The signed-in person, from the session (signing in again if there is none). */
const sysAdminProfile = (): Profile => ({
  id: SYSADMIN_USER_ID,
  fullName: "System Admin",
  initials: "SA",
  role: "owner",
  mobile: "",
  active: true,
});

export async function getCurrentUser(): Promise<Profile> {
  const { userId } = await requireSession();
  await synced();
  if (userId === SYSADMIN_USER_ID) return sysAdminProfile();
  return base.profiles.find((p) => p.id === userId) ?? base.profiles[0];
}

// ── Destinations (New sale › Destination) ─────────────────────────────────────────────────────────────────────

/** The villages and towns we deliver to, A to Z. */
export async function getDestinations(): Promise<string[]> {
  await live();
  return [...localDestinations()].sort((a, b) => a.localeCompare(b));
}

export async function deleteDestination(name: string): Promise<boolean> {
  return saving(() => removeLocalDestination(name));
}

// ── Party types (Settings › Lists › Party types) ───────────────────────────────────────────────────────────────────

/** The types of party we sell to, in the saved order: Customer, Sub-dealer… plus any added in the app. */
export async function getPartyTypes(): Promise<PartyType[]> {
  await live();
  return localPartyTypes().map((value) => ({ value, label: partyKindLabel(value) }));
}

// ── Regions and areas ───────────────────────────────────────────────────────────────────────────────────────────

export type { Region };

/** The regions we sell in, each with its areas, and how many parties are in each region and area. */
export async function getRegions(): Promise<(Region & { parties: number; areaParties: Record<string, number> })[]> {
  await live();
  return localRegions().map((r) => {
    const mine = base.parties.filter((p) => p.region === r.name);
    const areaParties = Object.fromEntries(r.areas.map((a) => [a, mine.filter((p) => (p.place ?? "").toLowerCase() === a.toLowerCase()).length]));
    return { ...r, areas: [...r.areas], parties: mine.length, areaParties };
  });
}

/** Adds a region unless one with that name is there (any capitals); returns the name as saved. */
export async function addRegion(name: string): Promise<{ name: string; added: boolean }> {
  await live();
  return saving(() => {
    const taken = localRegions().find((r) => r.name.toLowerCase() === name.toLowerCase());
    if (taken) return { name: taken.name, added: false };
    addLocalRegion(name);
    return { name, added: true };
  });
}

/** Deletes a region no party is in. */
export async function deleteRegion(name: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  await live();
  return saving(() => {
    const usedBy = base.parties.filter((p) => p.region === name).length;
    if (usedBy) return { ok: false as const, problem: `${usedBy} ${usedBy === 1 ? "party is" : "parties are"} in ${name}. Move ${usedBy === 1 ? "it" : "them"} to another region first.` };
    if (!removeLocalRegion(name)) return { ok: false as const, problem: "That region is no longer in the list." };
    return { ok: true as const };
  });
}

/** Adds an area to a region unless the region has it already; returns the name as saved. */
export async function addArea(region: string, name: string): Promise<{ ok: true; name: string; added: boolean } | { ok: false; problem: string }> {
  await live();
  return saving(() => {
    const r = localRegions().find((x) => x.name === region);
    if (!r) return { ok: false as const, problem: "That region is no longer in the list." };
    const taken = r.areas.find((a) => a.toLowerCase() === name.toLowerCase());
    if (taken) return { ok: true as const, name: taken, added: false };
    addLocalAreas(region, [name]);
    return { ok: true as const, name, added: true };
  });
}

/** Deletes an area from a region when no party in that region is in it. */
export async function deleteArea(region: string, name: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  await live();
  return saving(() => {
    const usedBy = base.parties.filter((p) => p.region === region && (p.place ?? "").toLowerCase() === name.toLowerCase()).length;
    if (usedBy) return { ok: false as const, problem: `${usedBy} ${usedBy === 1 ? "party is" : "parties are"} in ${name}. Move ${usedBy === 1 ? "it" : "them"} first.` };
    if (!removeLocalArea(region, name)) return { ok: false as const, problem: "That area is no longer in the list." };
    return { ok: true as const };
  });
}

/** Adds a party type unless one with that name is already there (any capitals); returns the name as saved. */
export async function addPartyType(name: string): Promise<{ name: string; added: boolean }> {
  await live();
  return saving(() => {
    const taken = [...localPartyTypes(), "cash", "company", "lorry_owner"].find(
      (t) => t.toLowerCase() === name.toLowerCase() || partyKindLabel(t).toLowerCase() === name.toLowerCase(),
    );
    if (taken) return { name: partyKindLabel(taken), added: false };
    addLocalPartyType(name);
    return { name, added: true };
  });
}

/**
 * Deletes a party type, found by its name. Refused while any party is of that type (change them first), and the
 * last type stays so there is always one to pick.
 */
export async function deletePartyType(name: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  await live();
  return saving(() => {
    const types = localPartyTypes();
    const value = types.find((t) => partyKindLabel(t) === name);
    if (!value) return { ok: false as const, problem: "That party type is no longer in the list." };
    if (types.length === 1) return { ok: false as const, problem: "Keep at least one party type." };
    const usedBy = base.parties.filter((p) => p.kind === value).length;
    if (usedBy) return { ok: false as const, problem: `${usedBy} ${usedBy === 1 ? "party is" : "parties are"} ${name}. Change ${usedBy === 1 ? "it" : "them"} to another type first.` };
    removeLocalPartyType(value);
    return { ok: true as const };
  });
}

/** Adds a destination unless it is already there (any capitals); returns the name as saved. */
export async function addDestination(name: string): Promise<{ name: string; added: boolean }> {
  return saving(() => {
    const existing = localDestinations().find((d) => d.toLowerCase() === name.toLowerCase());
    if (existing) return { name: existing, added: false };
    addLocalDestination(name);
    return { name, added: true };
  });
}

/** Drivers of rented vehicles, A to Z (New sale › Rent › Driver). */
export async function getRentDrivers(): Promise<string[]> {
  await live();
  const seen = new Map<string, string>();
  for (const name of localRentDrivers()) {
    const clean = name.trim();
    if (clean) seen.set(clean.toLowerCase(), clean);
  }
  for (const v of base.vehicles) {
    if (v.category === "rented" && v.rentDriver?.name) {
      const clean = v.rentDriver.name.trim();
      if (clean && !seen.has(clean.toLowerCase())) seen.set(clean.toLowerCase(), clean);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export async function deleteRentDriver(name: string): Promise<boolean> {
  return saving(() => removeLocalRentDriver(name));
}

/** Adds a rent driver unless already there (any capitals); returns the name as saved. */
export async function addRentDriver(name: string): Promise<{ name: string; added: boolean }> {
  return saving(() => {
    const existing = localRentDrivers().find((d) => d.toLowerCase() === name.toLowerCase());
    if (existing) return { name: existing, added: false };
    addLocalRentDriver(name);
    return { name, added: true };
  });
}

// ── Quick notes (the floating notes ball): each signed-in person's own ─────────────────────────────────────────

/** A quick note; remindAt (ISO time) when it should remind, done once ticked off. */
export type QuickNote = { id: string; text: string; at: string; remindAt?: string; done?: boolean };

export async function getMyQuickNotes(): Promise<QuickNote[]> {
  const me = await getCurrentUser();
  return notesOf(me.id).map(({ id, text, at, remindAt, done }) => ({ id, text, at, remindAt, done }));
}

export async function addMyQuickNote(text: string, remindAt?: string): Promise<QuickNote> {
  const me = await getCurrentUser();
  const note = { id: `note-${Date.now().toString(36)}`, profileId: me.id, text, at: new Date().toISOString(), ...(remindAt ? { remindAt } : {}) };
  await saving(() => addLocalNote(note));
  return { id: note.id, text: note.text, at: note.at, remindAt };
}

/** Ticks one of my notes off (or back on); false when it is gone. */
export async function setMyQuickNoteDone(id: string, done: boolean): Promise<boolean> {
  const me = await getCurrentUser();
  return saving(() => updateLocalNote(me.id, id, { done }));
}

export async function removeMyQuickNote(id: string): Promise<boolean> {
  const me = await getCurrentUser();
  return saving(() => removeLocalNote(me.id, id));
}

/** The people the app's frame needs: everyone for the owner ("View as" previews a role's first person), only themself for anyone else. */
export async function getShellProfiles(): Promise<Profile[]> {
  const me = await getCurrentUser();
  if (me.id === SYSADMIN_USER_ID) return [me, ...base.profiles];
  return me.role === "owner" ? base.profiles : [me];
}

/**
 * Changes the signed-in person's own name and/or photo (Settings › Account). The lists built from the people are built
 * again, so every screen shows the change.
 */
export async function updateMyProfile(change: { name?: string; photo?: string | null }): Promise<Profile> {
  const { userId } = await requireSession();
  if (userId === SYSADMIN_USER_ID) return sysAdminProfile();
  return saving(() => {
    saveLocalProfileEdit(userId, change);
    base.loadMasters();
    return base.profiles.find((p) => p.id === userId) ?? base.profiles[0];
  });
}

/** A person's photo (a JPEG data URL), for /profile-photo/{id}. */
export async function getProfilePhoto(id: string): Promise<string | undefined> {
  await live();
  return profilePhoto(id);
}

export async function getProfiles() {
  await live();
  return base.profiles;
}

/** The owner's name as saved in Settings › Users, for the sign-in page and messages ("" if none is set). */
export async function getOwnerName() {
  await live();
  return base.profiles.find((p) => p.role === "owner" && p.active)?.fullName ?? "";
}

export async function getProfile(id: string | undefined) {
  await live();
  return base.profiles.find((p) => p.id === id);
}

/** Every godown (for names and lookups); lists a person sees use getMyGodowns. */
export async function getGodowns() {
  await live();
  return base.godowns;
}

/**
 * The godowns the signed-in person may see. Someone who is a godown's in-charge (Settings › Godowns) sees only the
 * godowns they look after, with only those godowns' stock, purchases, sales and transfers; the owner and staff who
 * look after no godown see them all. Null means every godown.
 */
async function visibleGodowns(): Promise<Set<string> | null> {
  const user = await getCurrentUser();
  if (user.role === "owner") return null;
  const mine = base.godowns.filter((g) => g.inCharge?.includes(user.id)).map((g) => g.id);
  return mine.length > 0 ? new Set(mine) : null;
}

const canSee = (visible: Set<string> | null, godownId: string | undefined) => visible === null || (godownId !== undefined && visible.has(godownId));

/** The godowns the signed-in person may see and pick (stock, Load from, Unload at…). */
export async function getMyGodowns() {
  const visible = await visibleGodowns();
  return base.godowns.filter((g) => canSee(visible, g.id));
}

/** Settings › Godowns: saves a godown (new or edited), with in-charges and linked products. */
export async function saveGodown(godown: Godown): Promise<Godown> {
  return saving(() => {
    return saveLocalGodown(base.godowns, godown);
  });
}

/** Settings › Godowns: deletes a godown. Returns an error message if it cannot be deleted. */
export async function deleteGodown(id: string): Promise<string | null> {
  return saving(() => {
    const usedInPurchases = localPurchases().some((p) => p.godownId === id);
    const usedInSales = localSales().some((s) => s.godownId === id);
    if (usedInPurchases || usedInSales) {
      return "This godown has recorded purchases or sales, so it cannot be deleted.";
    }
    removeLocalGodown(base.godowns, id);
    return null;
  });
}

export async function getProducts() {
  await live();
  return base.products;
}

/** Settings › Products: deletes a product; a reason when it can't be (e.g. one on a saved lorry). */
export async function deleteProduct(id: string): Promise<string | null> {
  return saving(() => {
    if (localLorries().some((l) => l.lines.some((x) => x.productId === id))) return "A saved lorry has this product, so it can't be deleted.";
    removeLocalProduct(base.products, id);
    return null;
  });
}

/** Settings › Products: adds a product (a company's cement type, a steel item, or a custom product). It has no rate; the owner prices each bill. */
export async function addProduct(input: { brand: string; variant: string; category: string; unit?: string; image?: string }): Promise<Product> {
  const slug = `${input.brand}-${input.variant}`.toLowerCase().replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return saving(() => {
    let id = `p-${slug}`;
    for (let n = 2; base.products.some((p) => p.id === id); n++) id = `p-${slug}-${n}`;
    const category = input.category.trim().toLowerCase();
    const defaultUnit = category === "cement" ? "bag" : category === "steel" ? "kg" : "unit";
    const unit = (input.unit?.trim().toLowerCase() || defaultUnit) as Product["unit"];
    const product: Product = {
      id,
      name: `${input.brand} ${input.variant}`.trim(),
      brand: input.brand.trim(),
      variant: input.variant.trim(),
      category: input.category.trim(),
      unit,
      active: true,
      image: typeof input.image === "string" && input.image.trim() ? input.image : undefined,
    };
    saveLocalProduct(base.products, product);
    return product;
  });
}

// ── The owner's checklist: daily, monthly and quarterly activities ───────────────

export type { Cadence, ChecklistItem };
export type ChecklistView = { cadence: Cadence; period: string; items: (ChecklistItem & { done: boolean; doneAt?: string })[] };

const OWNER_ONLY = "Only the owner keeps this checklist.";

/** The signed-in owner's three lists, each item ticked or not for this day, this month and this quarter. */
export async function getChecklist(): Promise<ChecklistView[] | null> {
  await live();
  const me = await getCurrentUser();
  if (me.role !== "owner") return null;
  const today = await getToday();
  const { items, ticks } = readChecklist();
  return cadences.map((cadence) => {
    const period = periodOf(cadence, today);
    return {
      cadence,
      period,
      items: items
        .filter((i) => i.cadence === cadence)
        .map((i) => {
          const tick = ticks.find((t) => t.itemId === i.id && t.period === period && t.profileId === me.id);
          return { ...i, done: Boolean(tick), doneAt: tick?.at };
        }),
    };
  });
}

/** Ticks or unticks an item for the current day, month or quarter. */
export async function setChecklistDone(itemId: string, done: boolean): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: OWNER_ONLY };
  const today = await getToday();
  return saving(() => {
    const { items, ticks } = readChecklist();
    const item = items.find((i) => i.id === itemId);
    if (!item) return { ok: false as const, problem: "That activity is no longer in the list." };
    const period = periodOf(item.cadence, today);
    const rest = ticks.filter((t) => !(t.itemId === itemId && t.period === period && t.profileId === me.id));
    writeChecklist(items, done ? [...rest, { itemId, period, profileId: me.id, at: new Date().toISOString() }] : rest);
    return { ok: true as const };
  });
}

/** Adds, renames, deletes or moves an activity (owner only). Deleting one drops its ticks too. */
export async function editChecklist(
  change: { add: { cadence: Cadence; text: string } } | { rename: { id: string; text: string } } | { remove: string } | { move: { id: string; by: -1 | 1 } },
): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: OWNER_ONLY };
  return saving(() => {
    const { items, ticks } = readChecklist();
    if ("add" in change) {
      writeChecklist([...items, { id: `chk-${Date.now().toString(36)}`, text: change.add.text, cadence: change.add.cadence }], ticks);
      return { ok: true as const };
    }
    if ("rename" in change) {
      if (!items.some((i) => i.id === change.rename.id)) return { ok: false as const, problem: "That activity is no longer in the list." };
      writeChecklist(items.map((i) => (i.id === change.rename.id ? { ...i, text: change.rename.text } : i)), ticks);
      return { ok: true as const };
    }
    if ("remove" in change) {
      writeChecklist(items.filter((i) => i.id !== change.remove), ticks.filter((t) => t.itemId !== change.remove));
      return { ok: true as const };
    }
    // Move within its own list: swap with the next one up or down of the same cadence.
    const at = items.findIndex((i) => i.id === change.move.id);
    if (at < 0) return { ok: false as const, problem: "That activity is no longer in the list." };
    const same = items.map((i, n) => [i, n] as const).filter(([i]) => i.cadence === items[at].cadence).map(([, n]) => n);
    const to = same[same.indexOf(at) + change.move.by];
    if (to === undefined) return { ok: true as const };
    const next = [...items];
    [next[at], next[to]] = [next[to], next[at]];
    writeChecklist(next, ticks);
    return { ok: true as const };
  });
}

// ── Customer app: the catalogue customers see in the portal ───────────────────

export type ProductEdit = {
  brand: string;
  variant: string;
  category: string;
  unit: string;
  /** A new picture (data URL), null to take it off, undefined to keep it. */
  image?: string | null;
  price?: number;
  stock: ProductStock;
  note?: string;
  /** In use on every screen (sales, purchases, quotations, the portal). */
  active: boolean;
  /** Kept off the customer's page only. */
  hidden: boolean;
};

/** Customer app: changes any field of a product. Bills keep pointing at it by id, so old bills show the new name. */
export async function updateProduct(id: string, edit: ProductEdit): Promise<Product | string> {
  return saving(() => {
    const product = base.products.find((p) => p.id === id);
    if (!product) return "This product is no longer there. Reload the page.";
    const name = `${edit.brand} ${edit.variant}`.trim();
    if (base.products.some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase())) return "Another product already has this brand and name.";
    const sameName = product.brand === edit.brand && (product.variant ?? "") === edit.variant;
    const updated: Product = {
      ...product,
      // An unchanged brand and type keep the saved name exactly as it was.
      name: sameName ? product.name : name,
      brand: edit.brand,
      variant: edit.variant,
      category: edit.category,
      unit: edit.unit as Product["unit"],
      image: edit.image === null ? undefined : (edit.image ?? product.image),
      price: edit.price,
      stock: edit.stock,
      note: edit.note,
      active: edit.active,
      hidden: edit.hidden || undefined,
    };
    saveLocalProduct(base.products, updated);
    return updated;
  });
}

/** Customer app: only the price customers see (undefined clears it, "Ask for price"). */
export async function setProductPrice(id: string, price: number | undefined): Promise<boolean> {
  return saving(() => {
    const product = base.products.find((p) => p.id === id);
    if (!product) return false;
    saveLocalProduct(base.products, { ...product, price });
    return true;
  });
}

/** Customer app: shows a product on the customer's page or keeps it off. Staff screens are unaffected. */
export async function setProductHidden(id: string, hidden: boolean): Promise<boolean> {
  return saving(() => {
    const product = base.products.find((p) => p.id === id);
    if (!product) return false;
    saveLocalProduct(base.products, { ...product, hidden: hidden || undefined });
    return true;
  });
}

/** Customer app: in stock, out of stock, or follow the godown stock. */
export async function setProductStock(id: string, stock: ProductStock): Promise<boolean> {
  return saving(() => {
    const product = base.products.find((p) => p.id === id);
    if (!product) return false;
    saveLocalProduct(base.products, { ...product, stock });
    return true;
  });
}

const sameCategory = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Cement and steel are kept in small letters (the screens check them by that name); any other as typed. */
const categoryKey = (name: string) => (["cement", "steel"].includes(name.trim().toLowerCase()) ? name.trim().toLowerCase() : name.trim());

/** Good bags (or kg, pieces…) of each product across every godown, and which products have any stock record at all. */
function stockByProduct() {
  const totals = new Map<string, number>();
  for (const m of localStockMovements()) {
    if (m.damaged) continue;
    totals.set(m.productId, (totals.get(m.productId) ?? 0) + m.qty);
  }
  return totals;
}

/** Whether customers see a product as in stock: by hand, or from the godown stock (a product never stocked counts as in stock). */
function inStockFor(p: Product, totals: Map<string, number>) {
  if (p.stock === "out") return false;
  if (p.stock === "auto") return !totals.has(p.id) || (totals.get(p.id) ?? 0) > 0;
  return true;
}

export type ProductCategory = { name: string; label: string; shown: boolean; count: number; saved: boolean };

/** Every category, in the owner's order (saved ones first, then any only products name), with how many products each has. */
export async function getProductCategories(): Promise<ProductCategory[]> {
  await live();
  const saved = readProductCategories();
  const out: ProductCategory[] = saved.map((c) => ({ name: c.name, label: categoryLabel(c.name), shown: c.shown, count: 0, saved: true }));
  for (const p of base.products) {
    const row = out.find((c) => sameCategory(c.name, p.category));
    if (row) row.count++;
    else out.push({ name: p.category, label: categoryLabel(p.category), shown: true, count: 1, saved: false });
  }
  return out;
}

/** The saved list with every category a product names added at the end, so a change never drops one. */
function categoryList() {
  const list = readProductCategories();
  for (const p of base.products) if (!list.some((c) => sameCategory(c.name, p.category))) list.push({ name: p.category, shown: true });
  return list;
}

/** Customer app: a new, empty category. */
export async function addProductCategory(name: string): Promise<string | null> {
  return saving(() => {
    const list = categoryList();
    if (list.some((c) => sameCategory(c.name, name))) return "That category is already in the list.";
    writeProductCategories([...list, { name: categoryKey(name), shown: true }]);
    return null;
  });
}

/** Customer app: renames a category, and every product in it. */
export async function renameProductCategory(from: string, to: string): Promise<string | null> {
  return saving(() => {
    const list = categoryList();
    if (!list.some((c) => sameCategory(c.name, from))) return "This category is no longer there. Reload the page.";
    if (!sameCategory(from, to) && list.some((c) => sameCategory(c.name, to))) return "Another category already has that name.";
    const name = categoryKey(to);
    writeProductCategories(list.map((c) => (sameCategory(c.name, from) ? { ...c, name } : c)));
    for (const p of base.products.filter((x) => sameCategory(x.category, from))) saveLocalProduct(base.products, { ...p, category: name });
    return null;
  });
}

/** Customer app: shows or hides a whole category on the customer's page. Billing is unaffected. */
export async function setProductCategoryShown(name: string, shown: boolean): Promise<string | null> {
  return saving(() => {
    const list = categoryList();
    if (!list.some((c) => sameCategory(c.name, name))) return "This category is no longer there. Reload the page.";
    writeProductCategories(list.map((c) => (sameCategory(c.name, name) ? { ...c, shown } : c)));
    return null;
  });
}

/** Customer app: moves a category one place up or down on the customer's page. */
export async function moveProductCategory(name: string, by: -1 | 1): Promise<string | null> {
  return saving(() => {
    const list = categoryList();
    const at = list.findIndex((c) => sameCategory(c.name, name));
    if (at < 0) return "This category is no longer there. Reload the page.";
    const to = at + by;
    if (to < 0 || to >= list.length) return null;
    [list[at], list[to]] = [list[to], list[at]];
    writeProductCategories(list);
    return null;
  });
}

/** Customer app: deletes a category, only once no product is in it. */
export async function deleteProductCategory(name: string): Promise<string | null> {
  return saving(() => {
    const used = base.products.filter((p) => sameCategory(p.category, name)).length;
    if (used > 0) return `${used} ${used === 1 ? "product is" : "products are"} in this category. Move or delete ${used === 1 ? "it" : "them"} first.`;
    writeProductCategories(readProductCategories().filter((c) => !sameCategory(c.name, name)));
    return null;
  });
}

export type CatalogueProduct = Product & { categoryLabel: string; inStock: boolean; stockQty: number | null };

/** Customer app: every product with its category label, stock across all godowns and whether customers see it in stock. */
export async function getCatalogueProducts(): Promise<CatalogueProduct[]> {
  await live();
  const totals = stockByProduct();
  return base.products.map((p) => ({ ...p, categoryLabel: categoryLabel(p.category), inStock: inStockFor(p, totals), stockQty: totals.has(p.id) ? (totals.get(p.id) ?? 0) : null }));
}

/**
 * The customer portal's catalogue: shown products of shown categories, grouped in the owner's order, each with its
 * price and in/out of stock. Reads no staff session, so the portal can call it.
 */
export async function getCustomerCatalogue(): Promise<{ name: string; label: string; products: (Product & { inStock: boolean })[] }[]> {
  await live();
  const totals = stockByProduct();
  const order = categoryList();
  return order
    .filter((c) => c.shown)
    .map((c) => ({
      name: c.name,
      label: categoryLabel(c.name),
      products: base.products
        .filter((p) => p.active && !p.hidden && sameCategory(p.category, c.name))
        .sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name))
        .map((p) => ({ ...p, inStock: inStockFor(p, totals) })),
    }))
    .filter((c) => c.products.length > 0);
}

// ── Parties and ledgers ──────────────────────────────────────────────────────

function ledgerFor(partyId: string): LedgerEntry[] {
  const party = base.parties.find((p) => p.id === partyId);
  if (!party) return [];
  const rows: Omit<LedgerEntry, "balance">[] = [];
  if (party.openingBalance !== 0) {
    rows.push({
      date: openingDate(),
      kind: "opening",
      ref: "Opening",
      narration: "Opening balance",
      debit: Math.max(party.openingBalance, 0),
      credit: Math.max(-party.openingBalance, 0),
    });
  }
  localSales()
    .filter((s) => s.partyId === partyId && s.status === "saved")
    .forEach((s) =>
      rows.push({
        date: s.billDate,
        kind: "sale",
        ref: `Bill ${s.billNo}`,
        href: `/sales/${s.id}`,
        narration: s.lines.map((l) => base.products.find((p) => p.id === l.productId)?.name).join(", "),
        debit: s.total,
        credit: 0,
      }),
    );

  // Lorry sales to this party
  localLorries().forEach((l) => {
    (l.sale?.bills ?? []).forEach((b) => {
      const isThisParty = b.partyId === partyId || (Boolean(b.soldTo) && b.soldTo?.trim().toLowerCase() === party.name.trim().toLowerCase());
      if (isThisParty && b.amount > 0) {
        rows.push({
          date: b.date ?? l.invoiceDate,
          kind: "sale",
          ref: `Bill ${b.billNo} (Lorry ${l.lorryNo})`,
          href: `/sales/lorries/${l.id}`,
          narration: b.lines
            .map((bl) => {
              const p = base.products.find((prod) => prod.id === bl.productId);
              return `${bl.qty} ${p?.name ?? "bags"}`;
            })
            .join(", ") + ` · off lorry ${l.lorryNo}`,
          debit: b.amount,
          credit: 0,
        });
      }
    });
  });
  localReceipts()
    .filter((r) => r.partyId === partyId)
    .forEach((r) =>
      rows.push({
        date: r.date,
        kind: "receipt",
        ref: `Receipt ${r.receiptNo}`,
        narration: [
          `Received by ${paymentModeLabels[r.mode]}`,
          r.bankName ? `${r.bankName}${r.bankIfsc ? ` (IFSC ${r.bankIfsc})` : ""}` : undefined,
          r.reference,
        ]
          .filter(Boolean)
          .join(" · "),
        debit: 0,
        credit: r.amount,
      }),
    );
  localPurchases()
    .filter((p) => p.companyId === partyId && p.status !== "pending_approval")
    .forEach((p) =>
      rows.push({
        date: p.invoiceDate,
        kind: "purchase",
        ref: `Purchase Receipt #${p.purchaseNo}`,
        href: `/purchases/${p.id}`,
        narration: `Company Invoice ${p.invoiceNo} · lorry ${p.lorryNo}`,
        debit: 0,
        credit: p.total,
      }),
    );
  localPayments()
    .filter((p) => p.partyId === partyId)
    .forEach((p) =>
      rows.push({
        date: p.date,
        kind: "payment",
        ref: `Payment ${p.paymentNo}`,
        narration: [
          `Paid by ${paymentModeLabels[p.mode]}`,
          p.bankName ? `${p.bankName}${p.bankIfsc ? ` (IFSC ${p.bankIfsc})` : ""}` : undefined,
          p.reference,
        ]
          .filter(Boolean)
          .join(" · "),
        debit: p.amount,
        credit: 0,
      }),
    );

  // Rent freight: each trip on a rented vehicle this party owns is owed to them (bags × rate per bag).
  const theirVehicles = new Set(base.vehicles.filter((v) => v.category === "rented" && v.ownerPartyId === partyId).map((v) => v.id));
  if (theirVehicles.size)
    localSales()
      .filter((s) => {
        const vid = resolveTripVehicle(s)?.id;
        return vid && theirVehicles.has(vid) && (s.freight ?? 0) > 0 && s.status !== "cancelled" && !s.sample;
      })
      .forEach((s) =>
        rows.push({
          date: s.billDate,
          kind: "freight",
          ref: s.billNo ? `Freight, Bill ${s.billNo}` : "Freight, sale request",
          href: `/sales/${s.id}`,
          narration: `${tripBags(s)} bags × ${formatRate(s.freightPerBag ?? 0)} · ${s.vehicleNo ?? "vehicle"} · to ${partyName(s.partyId)}${s.destination ? `, ${s.destination}` : ""}${s.rentDriver ? ` · driver ${s.rentDriver.name}` : ""}`,
          debit: 0,
          credit: s.freight ?? 0,
        }),
      );

  // Debit notes: charges the owner added to this party's account apart from sales; on a supplier, the credit notes
  // they gave us (both bring the account up: a customer owes more, we owe a supplier less).
  localDebitNotes()
    .filter((n) => n.partyId === partyId)
    .forEach((n) =>
      rows.push({
        date: n.date,
        kind: "debit_note",
        ref: `${noteLabel(n)} #${n.noteNo}`,
        href: `/parties/${partyId}/debit-notes/${n.id}/edit`,
        narration: [n.head, n.note].filter(Boolean).join(" · "),
        debit: n.amount,
        credit: 0,
      }),
    );

  const order = { opening: 0, sale: 1, purchase: 1, freight: 1, debit_note: 1, receipt: 2, payment: 2 };
  rows.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind]);
  let balance = 0;
  return rows.map((r) => {
    balance += r.debit - r.credit;
    return { ...r, balance };
  });
}

/** The first day of the financial year we are in (1 April): the date a party's opening balance is shown on. */
function openingDate() {
  const year = Number(today.slice(0, 4)) - (today.slice(5, 7) < "04" ? 1 : 0);
  return `${year}-04-01`;
}

function daysBetween(fromIso: string, toIso: string) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86_400_000);
}

/** Unpaid amounts by age from an already-computed ledger; payments clear the oldest bills first. */
function ageingFromLedger(entries: LedgerEntry[]): Ageing {
  const ageing: Ageing = { "0-7": 0, "8-30": 0, "31-60": 0, "61-90": 0, "90+": 0 };
  let credits = entries.reduce((s, e) => s + e.credit, 0);
  for (const e of entries.filter((x) => x.debit > 0)) {
    const unpaid = Math.max(0, e.debit - credits);
    credits = Math.max(0, credits - e.debit);
    if (unpaid === 0) continue;
    // The opening balance is treated as at least 45 days old.
    const age = e.kind === "opening" ? Math.max(45, daysBetween(e.date, today)) : daysBetween(e.date, today);
    const bucket = age <= 7 ? "0-7" : age <= 30 ? "8-30" : age <= 60 ? "31-60" : age <= 90 ? "61-90" : "90+";
    ageing[bucket] += unpaid;
  }
  return ageing;
}

function ageingFor(partyId: string): Ageing {
  return ageingFromLedger(ledgerFor(partyId));
}

function buildPartySummary(party: Party, entries = ledgerFor(party.id)): { party: PartyWithBalance; ageing: Ageing } {
  const ageing = ageingFromLedger(entries);
  return {
    party: {
      ...party,
      balance: entries.at(-1)?.balance ?? 0,
      overdue30: ageing["31-60"] + ageing["61-90"] + ageing["90+"],
    },
    ageing,
  };
}

// Memoized per (today, dataVersion) so dashboard, notifications, parties, and ageing reuse one pass.
let partyCache: { key: string; parties: PartyWithBalance[]; byId: Map<string, PartyWithBalance>; ageingById: Map<string, Ageing> } | null = null;

function partySnapshot() {
  const key = `${today}|${dataVersion()}`;
  if (partyCache?.key === key) return partyCache;
  const parties: PartyWithBalance[] = [];
  const byId = new Map<string, PartyWithBalance>();
  const ageingById = new Map<string, Ageing>();
  for (const p of base.parties) {
    const { party, ageing } = buildPartySummary(p);
    parties.push(party);
    byId.set(party.id, party);
    ageingById.set(party.id, ageing);
  }
  partyCache = { key, parties, byId, ageingById };
  return partyCache;
}

export async function getParties(): Promise<PartyWithBalance[]> {
  await live();
  return [...partySnapshot().parties];
}

/** Adds a customer or sub-dealer (New sale › New customer); they can be billed straight away. No credit until the owner sets a limit. */
export async function addCustomer(input: { name: string; mobile: string; place: string; kind: BuyerKind }): Promise<PartyWithBalance> {
  return addParty({ name: input.name, kind: input.kind, place: input.place || undefined, mobile: input.mobile, creditLimit: null, openingBalance: 0 });
}

/** Parties › New party: a customer, sub-dealer, supplier or lorry owner, saved straight away. */
export async function addParty(input: Omit<Party, "id" | "original">): Promise<PartyWithBalance> {
  await live();
  const party: Party = { ...input, id: `c-${Date.now().toString(36)}` };
  await saving(() => addLocalCustomer(base.parties, party));
  return buildPartySummary(party).party;
}

/**
 * Parties › Import from Excel: adds many parties in one save. A party whose name or mobile number is already taken
 * (by a saved party or an earlier one in the list) is left out and named in `skipped`.
 */
export async function addParties(list: Omit<Party, "id" | "original">[]): Promise<{ added: number; skipped: string[] }> {
  await live();
  return saving(() => {
    const names = new Set(base.parties.map((p) => p.name.toLowerCase()));
    const mobiles = new Set(base.parties.map((p) => p.mobile).filter(Boolean));
    const stamp = Date.now().toString(36);
    const skipped: string[] = [];
    let added = 0;
    list.forEach((p, i) => {
      if (names.has(p.name.toLowerCase()) || (p.mobile && mobiles.has(p.mobile))) {
        skipped.push(p.name);
        return;
      }
      names.add(p.name.toLowerCase());
      if (p.mobile) mobiles.add(p.mobile);
      // A party in a saved region: its place becomes one of that region's areas (added when new).
      const region = p.region && localRegions().some((r) => r.name === p.region) ? p.region : undefined;
      if (region && p.place) addLocalAreas(region, [p.place]);
      addLocalCustomer(base.parties, { ...p, region, id: `c-${stamp}-${i.toString(36)}` });
      added++;
    });
    return { added, skipped };
  });
}

/** Changes a party added in the app or a supplier; false when it can't be changed here. */
export async function updateParty(id: string, change: Omit<Party, "id" | "original">): Promise<boolean> {
  await live();
  return saving(() => {
    const old = base.parties.find((p) => p.id === id);
    if (!old) return false;
    return saveLocalPartyEdit(base.parties, { ...old, ...change, id });
  });
}

/** Deletes a party added in the app or a supplier; false when there is no such party. */
export async function deleteParty(id: string): Promise<boolean> {
  return saving(() => removeLocalParty(base.parties, id));
}

export async function getParty(id: string): Promise<PartyWithBalance | undefined> {
  await live();
  return partySnapshot().byId.get(id);
}

// ── Customer portal (only ever one party's own account) ────────────────────────────────────────────────────

/** The party we sell to (customer, sub-dealer, contractor or builder) with this mobile number, for portal sign-in. */
export async function findBuyerByMobile(mobile: string): Promise<Party | undefined> {
  await live();
  const wanted = mobileOf(mobile);
  if (wanted.length !== 10) return undefined;
  return base.parties.find((p) => isBuyer(p.kind) && mobileOf(p.mobile ?? "") === wanted);
}

/**
 * Everything a signed-in party sees in the portal: their balance, ageing and statement (bills from the godown and off
 * lorries, payments). The links to staff pages are left out.
 */
export async function getCustomerAccount(partyId: string) {
  await live();
  const party = base.parties.find((p) => p.id === partyId && isBuyer(p.kind));
  if (!party) return undefined;
  const fullLedger = ledgerFor(partyId);
  const { party: summary, ageing } = buildPartySummary(party, fullLedger);
  const ledger: LedgerEntry[] = fullLedger.map((e) => ({
    date: e.date,
    kind: e.kind,
    ref: e.ref,
    narration: e.narration,
    debit: e.debit,
    credit: e.credit,
    balance: e.balance,
  }));
  return { party: summary, ledger, ageing };
}

export async function getPartyLedger(id: string) {
  await live();
  return ledgerFor(id);
}

// ── Parties › Debit notes (customers) and credit notes (from suppliers) ──────

/** Supplier companies and lorry owners: who we buy from. A note on one of them is a credit note they gave us. */
const isSupplierKind = (kind: string) => kind === "company" || kind === "lorry_owner";

/** "Debit note" (an extra amount a customer owes us) or "Credit note" (from a supplier). */
export function noteLabel(n: Pick<DebitNote, "kind">) {
  return n.kind === "supplier" ? "Credit note" : "Debit note";
}

export type DebitNoteRow = DebitNote & { partyName: string; partyPlace?: string };

/** Every note for the Parties › Credit notes tab, newest first, with the party's name. */
export async function getAllDebitNotes(): Promise<DebitNoteRow[]> {
  await live();
  return localDebitNotes()
    .map((n) => {
      const party = base.parties.find((p) => p.id === n.partyId);
      return { ...n, partyName: party?.name ?? "Party removed", partyPlace: party?.place };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.noteNo - a.noteNo);
}

/** A party's debit notes, oldest first. */
export async function getDebitNotes(partyId: string): Promise<DebitNote[]> {
  await live();
  return localDebitNotes()
    .filter((n) => n.partyId === partyId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.noteNo - b.noteNo);
}

export async function getDebitNote(id: string): Promise<DebitNote | undefined> {
  await live();
  return localDebitNotes().find((n) => n.id === id);
}

/** What debit notes have been for so far, most used first: offered as suggestions on the form. */
export async function getDebitNoteHeads(): Promise<string[]> {
  await live();
  const count = new Map<string, number>();
  for (const n of localDebitNotes()) count.set(n.head, (count.get(n.head) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([h]) => h);
}

export type DebitNoteInput = Pick<DebitNote, "date" | "partyId" | "head" | "amount" | "note">;

/**
 * Adds a note: the amount goes on the party's account as a debit. On a supplier it is a credit note they gave us,
 * numbered in its own series; on anyone else, a debit note. Owner only.
 */
export async function addDebitNote(input: DebitNoteInput): Promise<DebitNote> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can add a debit or credit note.");
  return saving(() => {
    const party = base.parties.find((p) => p.id === input.partyId);
    if (!party) throw new Error("That party wasn't found.");
    if (party.kind === "cash") throw new Error("Choose a saved party, not the cash counter.");
    const kind = isSupplierKind(party.kind) ? "supplier" : "customer";
    const noteNo = Math.max(0, ...localDebitNotes().filter((n) => (n.kind ?? "customer") === kind).map((n) => n.noteNo)) + 1;
    return saveLocalDebitNote({ ...input, id: `dn-${Date.now().toString(36)}`, noteNo, kind, createdBy: user.id });
  });
}

/** Changes a debit note (date, what for, amount, note); its number and party stay. Owner only. */
export async function editDebitNote(id: string, input: Omit<DebitNoteInput, "partyId">): Promise<DebitNote | undefined> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can change a debit note.");
  return saving(() => {
    const old = localDebitNotes().find((n) => n.id === id);
    if (!old) return undefined;
    return saveLocalDebitNote({ ...old, ...input });
  });
}

/** Deletes a debit note; the amount comes off the party's account. Owner only. */
export async function deleteDebitNote(id: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can delete a debit note.");
  return saving(() => removeLocalDebitNote(id));
}

export async function getPartyAgeing(id: string) {
  await live();
  return ageingFor(id);
}

// ── Sales, quotations, purchases, money ─────────────────────────────────────

const partyName = (id: string) => base.parties.find((p) => p.id === id)?.name ?? "Unknown party";
const oldestFirst = <T extends { date?: string; billDate?: string }>(a: T, b: T) =>
  (a.billDate ?? a.date ?? "").localeCompare(b.billDate ?? b.date ?? "");

// Within a day, sales still waiting for a bill no. come first.
const billOrder = (s: Sale) => s.billNo ?? Number.MAX_SAFE_INTEGER;

/** The number the next bill would take: one after the highest so far. The owner can change it when approving. */
/**
 * The next number in the one bill series that godown and lorry bills share (1, 2, 3…: bills 1 and 2 from a godown,
 * bill 3 from a lorry). Only bills actually saved count; it starts at 1.
 */
export async function getNextBillNo(): Promise<number> {
  await live();
  return nextBillNumberNow();
}

/** The latest saved bill number plus one, read straight from the records (for numbering bills as they are saved). */
function nextBillNumberNow(): number {
  const lorry = localLorries()
    .flatMap((l) => l.sale?.bills ?? [])
    .reduce((max, b) => (/^\d+$/.test(b.billNo) ? Math.max(max, Number(b.billNo)) : max), 0);
  const salesMax = localSales().reduce((max, s) => (s.billNo ? Math.max(max, s.billNo) : max), 0);
  return Math.max(lorry, salesMax) + 1;
}

/**
 * Saves a lorry's sale with its bills numbered: a bill already saved keeps its number, each new one (no number yet)
 * takes the next in the series, in order. Numbered inside saving(), so two bills saved at once never share a number.
 */
export async function updateLorryBills(
  id: string,
  patch: Pick<Lorry, "sale" | "sold" | "invoicePaperKept" | "unloadingCharges">,
): Promise<{ saved: boolean; numbers: string[] }> {
  const fresh = patch.sale?.bills?.filter((b) => !b.billNo).length ?? 0;
  if (!fresh) return { saved: await updateLorry(id, patch), numbers: [] };
  return saving(() => {
    const lorry = localLorries().find((l) => l.id === id);
    if (!lorry) return { saved: false, numbers: [] };
    let next = nextBillNumberNow();
    const numbers: string[] = [];
    const bills = (patch.sale?.bills ?? []).map((b) => {
      if (b.billNo) return b;
      const billNo = String(next++);
      numbers.push(billNo);
      return { ...b, billNo };
    });
    const sale = patch.sale && { ...patch.sale, bills, invoiceNo: bills.map((b) => b.billNo).join(", ") || undefined };
    saveLocalLorry({ ...lorry, ...patch, sale });
    return { saved: true, numbers };
  });
}

export type AddSaleInput = {
  firmId?: string;
  billNo?: number;
  partyId: string;
  billDate: string;
  receivedDate?: string;
  source: StockSource;
  godownId?: string;
  vehicleNo?: string;
  transportMode: TransportMode;
  transportCharge: number;
  unloadingCharge: number;
  otherCharge: number;
  /** Named charges added to the bill; their total becomes otherCharge. */
  charges?: { name: string; amount: number }[];
  discountAmount: number;
  subtotal: number;
  total: number;
  destination?: string;
  remarks?: string;
  status: SaleStatus;
  lines: SaleLine[];
  /** Billing a suspense load: its id. The load is marked billed and its stock is counted back before the bill takes it. */
  suspenseLoadId?: string;
} & TripInput;

/** The vehicle side of a sale: which vehicle and driver took it, rent freight per bag and the vehicle's own costs. */
export type TripInput = {
  vehicleId?: string;
  driverId?: string;
  freightPerBag?: number;
  vehicleCosts?: { name: string; amount: number }[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

const normPlate = (v?: string) => v?.replace(/[\s-]+/g, "").toUpperCase() ?? "";

/** Resolves the fleet vehicle for a sale by `vehicleId`, or falls back to matching `vehicleNo` by plate. */
function resolveTripVehicle(s: Pick<Sale, "vehicleId" | "vehicleNo">) {
  if (s.vehicleId) {
    const byId = base.vehicles.find((v) => v.id === s.vehicleId);
    if (byId) return byId;
  }
  const plate = normPlate(s.vehicleNo);
  return plate ? base.vehicles.find((v) => normPlate(v.number) === plate) : undefined;
}

/**
 * Cleans a sale's trip details: EX (the customer's vehicle) has none. FOR keeps our vehicle and driver; RENT keeps the
 * rented vehicle, its own driver and the freight (rate × bags of the bag items). Vehicle costs are kept for FOR and RENT.
 */
function tripOf(input: TripInput & { transportMode: TransportMode; lines: SaleLine[]; vehicleNo?: string }) {
  if (input.transportMode === "EX")
    return { vehicleId: undefined, driverId: undefined, rentDriver: undefined, freightPerBag: undefined, freight: undefined, vehicleCosts: undefined, vehicleNo: input.vehicleNo };
  const rented = input.transportMode === "RENT";
  const vehicle = base.vehicles.find((v) => v.id === input.vehicleId && (rented ? v.category === "rented" : v.category !== "rented"));
  const rate = rented ? round2(Math.max(0, Number(input.freightPerBag) || 0)) : 0;
  const bags = input.lines.filter((l) => base.products.find((p) => p.id === l.productId)?.unit === "bag").reduce((s, l) => s + Math.abs(l.qty), 0);
  const costs = input.vehicleCosts === undefined ? undefined : cleanCharges(input.vehicleCosts);
  return {
    vehicleId: vehicle?.id,
    vehicleNo: vehicle?.number ?? input.vehicleNo,
    driverId: !rented && base.profiles.some((p) => p.id === input.driverId) ? input.driverId : undefined,
    rentDriver: rented ? vehicle?.rentDriver : undefined,
    freightPerBag: rate || undefined,
    freight: rate ? round2(rate * bags) : undefined,
    vehicleCosts: costs?.length ? costs : undefined,
  };
}

export type ApproveSaleInput = {
  saleId: string;
  billNo: number;
  rates: { productId: string; rate: number }[];
  discountAmount?: number;
  freightPerBag?: number;
  vehicleCosts?: { name: string; amount: number }[];
};

export async function addSale(input: AddSaleInput): Promise<Sale> {
  const user = await getCurrentUser();
  return saving(() => {
    let billNo = input.billNo;
    if (input.status === "saved" && !billNo) {
      billNo = nextBillNumberNow();
    }
    const id = `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // From a suspense load: only one still waiting for a buyer, and only by the owner (who loads them).
    const load = input.suspenseLoadId ? localVehicleLoads().find((l) => l.id === input.suspenseLoadId) : undefined;
    if (input.suspenseLoadId) {
      if (!load) throw new Error("That suspense load wasn't found.");
      if (load.assigned) throw new Error(`Suspense load #${load.loadNo} has already been billed.`);
      if (load.cancelled) throw new Error(`Suspense load #${load.loadNo} was cancelled.`);
      if (user?.role !== "owner") throw new Error("Only the owner can bill a suspense load.");
    }

    // Named charges: kept clean, and the bill's other charges and total follow them.
    const charges = input.charges === undefined ? undefined : cleanCharges(input.charges);
    const otherCharge = charges ? Math.round(charges.reduce((s, c) => s + c.amount, 0) * 100) / 100 : input.otherCharge;
    const loadDriverId =
      !load?.rented && !input.driverId && load?.driver?.name
        ? base.profiles.find((p) => p.role === "driver" && p.fullName.trim().toLowerCase() === load.driver!.name.trim().toLowerCase())?.id
        : undefined;
    const sale: Sale = {
      ...input,
      charges: charges?.length ? charges : undefined,
      otherCharge,
      total: Math.max(0, Math.round((input.total - (input.otherCharge || 0) + otherCharge) * 100) / 100),
      id,
      ...tripOf({
        ...input,
        vehicleId: input.vehicleId ?? load?.vehicleId,
        driverId: input.driverId ?? loadDriverId,
        vehicleNo: input.vehicleNo ?? load?.vehicleNo,
      }),
      billNo: input.status === "saved" ? (billNo ?? nextBillNumberNow()) : undefined,
      createdBy: user?.id ?? "u-office",
    };

    saveLocalSale(sale);

    if (load) {
      // The load's stock left the godown when it was loaded: count it back, then the bill takes what was sold.
      saveLocalStockMovements(
        load.lines.map((l, i) => ({
          id: `sm-load-${load.id}-back-${Date.now()}-${i}`,
          date: sale.receivedDate || sale.billDate,
          godownId: load.godownId,
          productId: l.productId,
          qty: Math.abs(l.qty),
          kind: "suspense" as const,
          ref: `Suspense load #${load.loadNo} billed`,
        })),
      );
      saveLocalVehicleLoad({ ...load, assigned: { partyId: sale.partyId, saleId: sale.id, date: sale.billDate } });
    }

    // If billed from a godown, deduct inventory via stock movement
    if (sale.godownId && sale.lines?.length) {
      const movements: StockMovement[] = sale.lines.map((l, i) => ({
        id: `sm-sale-${Date.now()}-${i}`,
        date: sale.receivedDate || sale.billDate,
        godownId: sale.godownId!,
        productId: l.productId,
        qty: -Math.abs(l.qty),
        kind: "sale",
        ref: saleRef(sale),
        saleId: sale.id,
      }));
      saveLocalStockMovements(movements);
    }

    return sale;
  });
}

/** How a sale's stock movements are named: its bill no., or a request for the party while it waits for approval. */
const saleRef = (sale: Pick<Sale, "billNo" | "partyId">) => (sale.billNo ? `Sale Bill #${sale.billNo}` : `Sale Request (${partyName(sale.partyId) || "Customer"})`);

/**
 * The stock movements a sale made, one per item line: tagged with its id, or (older sales) the sale movement at its
 * godown with the same item, quantity and bill or request name. Lines with none found are left out.
 */
function saleMovements(movements: StockMovement[], sale: Sale): StockMovement[] {
  const tagged = movements.filter((m) => m.saleId === sale.id);
  if (tagged.length) return tagged;
  const refs = [`Sale Bill #${sale.billNo}`, `Sale Request (${partyName(sale.partyId) || "Customer"})`];
  const taken = new Set<StockMovement>();
  for (const l of sale.lines) {
    const m = movements.find(
      (x) => !taken.has(x) && !x.saleId && x.kind === "sale" && x.godownId === sale.godownId && x.productId === l.productId && x.qty === -Math.abs(l.qty) && refs.includes(x.ref),
    );
    if (m) taken.add(m);
  }
  return [...taken];
}

export type UpdateSaleInput = Pick<
  Sale,
  "firmId" | "partyId" | "billDate" | "godownId" | "transportMode" | "transportCharge" | "otherCharge" | "charges" | "discountAmount" | "destination" | "remarks" | "lines"
> & { billNo?: number } & TripInput;

/**
 * Changes a saved bill or a sale waiting for approval: party, date, godown, items, rates and charges (and the bill no.
 * of a saved bill, if no other bill has it). The godown stock is redone: what the old sale took goes back, the new
 * items go out. A cancelled sale can't be changed.
 */
export async function updateSale(id: string, input: UpdateSaleInput): Promise<Sale> {
  return saving(() => {
    const old = localSales().find((s) => s.id === id);
    if (!old || deletedSales().includes(id)) throw new Error("This sale is no longer there. Reload the page.");
    if (old.status === "cancelled") throw new Error("A cancelled bill can't be changed.");
    let billNo = old.billNo;
    if (old.status === "saved" && input.billNo && input.billNo !== old.billNo) {
      const lorryNos = localLorries().flatMap((l) => l.sale?.bills ?? []).map((b) => b.billNo);
      const used = localSales().some((s) => s.id !== id && s.billNo === input.billNo && !deletedSales().includes(s.id)) || lorryNos.includes(String(input.billNo));
      if (used) throw new Error(`Bill #${input.billNo} is already used. Choose another number.`);
      billNo = input.billNo;
    }
    const subtotal = input.lines.reduce((s, l) => s + l.qty * (l.rate || 0), 0);
    // Named charges, when given, decide the other charges.
    const charges = input.charges === undefined ? old.charges : cleanCharges(input.charges);
    const otherCharge = input.charges === undefined ? input.otherCharge : Math.round((charges ?? []).reduce((s, c) => s + c.amount, 0) * 100) / 100;
    const total = Math.max(0, subtotal - input.discountAmount + input.transportCharge + otherCharge);
    const sale: Sale = {
      ...old,
      firmId: input.firmId,
      partyId: input.partyId,
      billDate: input.billDate,
      godownId: input.godownId,
      transportMode: input.transportMode,
      transportCharge: input.transportCharge,
      otherCharge,
      charges: charges?.length ? charges : undefined,
      discountAmount: input.discountAmount,
      destination: input.destination,
      remarks: input.remarks,
      lines: input.lines,
      id: old.id,
      status: old.status,
      billNo,
      receivedDate: input.billDate,
      subtotal,
      total,
      unloadingCharge: old.unloadingCharge ?? 0,
      // Vehicle, driver, freight and vehicle costs: as sent, or the old ones when the form didn't send them.
      ...("vehicleId" in input
        ? tripOf({
            ...input,
            vehicleNo: input.transportMode === "EX" ? undefined : input.vehicleId ? old.vehicleNo : undefined,
            vehicleCosts: input.vehicleCosts ?? old.vehicleCosts,
          })
        : tripOf({ ...old, transportMode: input.transportMode, lines: input.lines })),
    };
    saveLocalSale(sale);

    const stamp = Date.now();
    updateLocalStockMovements((movements) => {
      const before = old.godownId ? saleMovements(movements, old) : [];
      const kept = movements.filter((m) => !before.includes(m));
      movements.length = 0;
      movements.push(...kept);
      // Lines of an older sale whose movement wasn't found are counted back by hand.
      if (old.godownId) {
        const found = new Map<string, number>();
        for (const m of before) found.set(m.productId, (found.get(m.productId) ?? 0) + Math.abs(m.qty));
        old.lines.forEach((l, i) => {
          const back = Math.abs(l.qty) - (found.get(l.productId) ?? 0);
          found.set(l.productId, Math.max(0, (found.get(l.productId) ?? 0) - Math.abs(l.qty)));
          if (back > 0)
            movements.push({ id: `sm-edit-sale-back-${stamp}-${i}`, date: todayISO(), godownId: old.godownId!, productId: l.productId, qty: back, kind: "transfer", ref: `Edited ${saleRef(old)}` });
        });
      }
      if (sale.godownId) {
        sale.lines.forEach((l, i) =>
          movements.push({ id: `sm-sale-${stamp}-${i}`, date: sale.billDate, godownId: sale.godownId!, productId: l.productId, qty: -Math.abs(l.qty), kind: "sale", ref: saleRef(sale), saleId: sale.id }),
        );
      }
    });
    return sale;
  });
}

export async function approveSale(input: ApproveSaleInput): Promise<Sale> {
  return saving(() => {
    const all = localSales();
    const sale = all.find((s) => s.id === input.saleId);
    if (!sale) throw new Error("Sale not found");

    const rateMap = new Map(input.rates.map((r) => [r.productId, r.rate]));
    const updatedLines = sale.lines.map((l) => ({
      ...l,
      rate: rateMap.get(l.productId) ?? l.rate ?? 0,
    }));

    const subtotal = updatedLines.reduce((acc, l) => acc + l.qty * l.rate, 0);
    const discountAmount = input.discountAmount ?? sale.discountAmount ?? 0;
    const total = Math.max(0, subtotal - discountAmount + (sale.transportCharge ?? 0) + (sale.otherCharge ?? 0));
    const hasCosts = input.vehicleCosts !== undefined;
    const hasRate = input.freightPerBag !== undefined;
    const approvedTrip =
      hasRate || hasCosts
        ? tripOf({
            transportMode: sale.transportMode,
            lines: updatedLines,
            vehicleId: sale.vehicleId,
            driverId: sale.driverId,
            vehicleNo: sale.vehicleNo,
            freightPerBag: hasRate ? input.freightPerBag : sale.freightPerBag,
            vehicleCosts: hasCosts ? input.vehicleCosts : sale.vehicleCosts,
          })
        : undefined;

    const updatedSale: Sale = {
      ...sale,
      billNo: input.billNo,
      lines: updatedLines,
      subtotal,
      discountAmount,
      total,
      status: "saved",
      ...(approvedTrip
        ? {
            ...approvedTrip,
            rentDriver: approvedTrip.rentDriver ?? sale.rentDriver,
          }
        : {}),
    };

    saveLocalSale(updatedSale);

    // This sale's stock movements now name the approved bill.
    updateLocalStockMovements((movements) => {
      for (const m of saleMovements(movements, sale)) {
        m.ref = `Sale Bill #${input.billNo}`;
        m.saleId = sale.id;
      }
    });

    return updatedSale;
  });
}

export async function rejectSale(saleId: string, reason?: string): Promise<Sale> {
  return saving(() => {
    const all = localSales();
    const sale = all.find((s) => s.id === saleId);
    if (!sale) throw new Error("Sale not found");

    const updatedSale: Sale = {
      ...sale,
      status: "cancelled",
      overrideReason: reason || "Rejected by owner",
    };

    saveLocalSale(updatedSale);

    // Restore stock if cancelled
    if (sale.godownId && sale.lines?.length) {
      const movements: StockMovement[] = sale.lines.map((l, i) => ({
        id: `sm-cancel-${Date.now()}-${i}`,
        date: todayISO(),
        godownId: sale.godownId!,
        productId: l.productId,
        qty: Math.abs(l.qty),
        kind: "transfer",
        ref: `Cancelled Sale Request`,
      }));
      saveLocalStockMovements(movements);
    }

    return updatedSale;
  });
}

export async function getSales(): Promise<SaleWithParty[]> {
  await live();
  const visible = await visibleGodowns();
  const deleted = deletedSales();
  return localSales()
    .filter((s) => !deleted.includes(s.id) && canSee(visible, s.godownId))
    .map((s) => ({ ...s, partyName: s.samplePartyName ?? partyName(s.partyId) }))
    .sort((a, b) => oldestFirst(a, b) || billOrder(b) - billOrder(a));
}

export async function getSale(id: string): Promise<SaleWithParty | undefined> {
  await live();
  const visible = await visibleGodowns();
  const deleted = deletedSales();
  if (deleted.includes(id)) return undefined;
  const sale = localSales().find((s) => s.id === id && canSee(visible, s.godownId));
  return sale && { ...sale, partyName: sale.samplePartyName ?? partyName(sale.partyId) };
}

export async function deleteSale(id: string): Promise<boolean> {
  return saving(() => {
    const all = localSales();
    const sale = all.find((s) => s.id === id);
    if (!sale) return false;

    // Restore stock if it was deducted from a godown
    if (sale.godownId && sale.lines?.length) {
      updateLocalStockMovements((movements) => {
        // A cancelled sale already had its stock counted back when it was cancelled.
        const own = sale.status === "cancelled" ? [] : saleMovements(movements, sale);
        let removed = false;
        if (own.length) {
          const filtered = movements.filter((m) => !own.includes(m));
          movements.length = 0;
          movements.push(...filtered);
          removed = true;
        }
        if (!removed && sale.status !== "cancelled") {
          sale.lines.forEach((l, i) => {
            movements.push({
              id: `sm-del-sale-${Date.now()}-${i}`,
              date: todayISO(),
              godownId: sale.godownId!,
              productId: l.productId,
              qty: Math.abs(l.qty),
              kind: "transfer",
              ref: `Deleted Sale Bill #${sale.billNo || id}`,
            });
          });
        }
      });
    }

    return removeLocalSale(id);
  });
}

export async function getQuotations(): Promise<Quotation[]> {
  await live();
  const combined = localQuotations();
  return combined.sort((a, b) => a.date.localeCompare(b.date));
}

export async function getQuotation(id: string): Promise<Quotation | undefined> {
  await live();
  const combined = localQuotations();
  return combined.find((q) => q.id === id);
}

export async function addQuotation(input: Omit<Quotation, "id">): Promise<Quotation> {
  return saving(() => {
    const id = `q-${Date.now()}`;
    const quotation: Quotation = { ...input, id };
    saveLocalQuotation(quotation);
    return quotation;
  });
}


/** Deletes a quotation (and so takes it out of the customer's account); null when done, else why not. */
export async function deleteQuotation(id: string): Promise<string | null> {
  return saving(() => (removeLocalQuotation(id) ? null : "That quotation is no longer there. Reload the page."));
}

/** What the form sends: everything but the id and the sending history. */
export type QuotationInput = Omit<Quotation, "id" | "whatsappSentAt" | "portalSharedAt">;

/**
 * A quotation's firm (its own, else the primary firm) with the bank tied to that firm for quotations, for the
 * letterhead and the bank details at the foot.
 */
export async function getQuotationFirm(firmId?: string): Promise<Firm & { bank?: { bank: string; name?: string; accountNo: string; ifsc?: string; branch?: string } }> {
  const [firms] = await Promise.all([loadFirms(), live()]);
  const firm = firms.find((f) => f.id === firmId) ?? firms.find((f) => f.primary) ?? firms[0];
  // Business accounts only: a personal account is never printed on a quotation.
  const account = firm.quoteBankId ? base.bankAccounts.find((a) => a.id === firm.quoteBankId && a.scope === "business") : undefined;
  return account ? { ...firm, bank: { bank: account.bank, name: account.name, accountNo: account.accountNo, ifsc: account.ifsc, branch: account.branch } } : firm;
}

export async function updateQuotation(id: string, input: QuotationInput): Promise<Quotation> {
  return saving(() => {
    const old = localQuotations().find((q) => q.id === id);
    if (!old) throw new Error("This quotation can't be changed.");
    // Keeps its number, how far it got (sent stays sent) and where it was sent.
    return saveLocalQuotation({
      ...input,
      id,
      quoteNo: old.quoteNo,
      status: old.status === "draft" ? input.status : old.status,
      whatsappSentAt: old.whatsappSentAt,
      portalSharedAt: old.portalSharedAt,
    });
  });
}

/** The party a quotation belongs to: the one picked on the form, or else the buyer with its contact number. */
async function quotationParty(q: Quotation) {
  const picked = q.partyId ? base.parties.find((p) => p.id === q.partyId && isBuyer(p.kind)) : undefined;
  return picked ?? (q.contact ? await findBuyerByMobile(q.contact) : undefined);
}

export async function markQuotationSentOnWhatsApp(id: string): Promise<Quotation> {
  return saving(() => {
    const q = localQuotations().find((x) => x.id === id);
    if (!q) throw new Error("This quotation can't be changed.");
    return saveLocalQuotation({ ...q, status: q.status === "draft" ? "sent" : q.status, whatsappSentAt: new Date().toISOString() });
  });
}

/** Puts the quotation in (or takes it out of) the client's portal account, where they can open and download it. */
export async function setQuotationInPortal(id: string, show: boolean): Promise<Quotation> {
  await live();
  const q = localQuotations().find((x) => x.id === id);
  if (!q) throw new Error("This quotation can't be changed.");
  const party = show ? await quotationParty(q) : undefined;
  if (show && !party) {
    throw new Error("This client has no account. Pick them from Existing party (with a mobile number) on the quotation first.");
  }
  return saving(() => {
    // Read again inside the save, in case it changed on another server meanwhile.
    const now = localQuotations().find((x) => x.id === id);
    if (!now) throw new Error("This quotation can't be changed.");
    return saveLocalQuotation({
      ...now,
      partyId: party?.id ?? now.partyId,
      status: show && now.status === "draft" ? "sent" : now.status,
      portalSharedAt: show ? new Date().toISOString() : undefined,
    });
  });
}

/** Portal: the quotations put in this party's account, oldest first. */
export async function getCustomerQuotations(partyId: string): Promise<Quotation[]> {
  await live();
  return localQuotations()
    .filter((q) => q.partyId === partyId && q.portalSharedAt)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Standard terms printed on every new quotation; editable per quotation. */
export async function getQuotationTerms() {
  return base.defaultTerms();
}

export type AddPurchaseInput = {
  firmId?: string;
  companyId: string;
  invoiceNo: string;
  invoiceDate: string;
  receivedDate: string;
  lorryNo: string;
  driverMobile?: string;
  godownId: string;
  onLorry?: boolean;
  lines: { productId: string; qty: number; rate?: number }[];
  total: number;
  /** Optional torn and clotted bags; checked by the caller (checkDamaged). */
  damaged?: { productId: string; torn: number; clotted: number }[];
};

export async function addPurchase(input: AddPurchaseInput, by?: { pending?: boolean; createdBy?: string }): Promise<Purchase> {
  return saving(() => {
    const all = localPurchases();
    const maxNo = all.reduce((max, p) => Math.max(max, p.purchaseNo || 0), 0);
    const purchaseNo = maxNo + 1;
    const id = `pur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const totalQty = input.lines.reduce((s, l) => s + (l.qty || 0), 0);
    const avgRate = totalQty > 0 ? Math.round(input.total / totalQty) : 0;
    const lines = input.lines.map((l) => ({
      productId: l.productId,
      qty: l.qty,
      rate: l.rate ?? avgRate,
    }));

    const purchase: Purchase = {
      id,
      firmId: input.firmId,
      purchaseNo,
      companyId: input.companyId,
      invoiceNo: input.invoiceNo,
      invoiceDate: input.invoiceDate,
      receivedDate: input.receivedDate,
      lorryNo: input.lorryNo,
      driverMobile: input.driverMobile,
      godownId: input.godownId,
      onLorry: input.onLorry,
      lines,
      total: input.total,
      ...(input.damaged?.length ? { damaged: input.damaged } : {}),
      ...(by?.createdBy ? { createdBy: by.createdBy } : {}),
      ...(by?.pending ? { status: "pending_approval" as const } : {}),
    };

    saveLocalPurchase(purchase);

    // Staff purchases wait for an admin: their stock comes in only when approved (approvePurchase).
    if (input.godownId && !input.onLorry && !by?.pending) {
      saveLocalStockMovements(
        purchaseInward(
          lines,
          purchase.damaged,
          { date: input.receivedDate || input.invoiceDate, godownId: input.godownId, kind: "inward", ref: `Purchase Receipt #${purchaseNo} (${input.invoiceNo})` },
          `sm-pur-${Date.now()}`,
        ),
      );
    }

    return purchase;
  });
}

/**
 * A godown purchase's inward stock: per line, the good bags, and the torn and clotted ones (from `damaged`) as their
 * own damaged line, so the godown shows "Maha PPC (Damaged)" apart and only good bags can be billed.
 */
function purchaseInward(
  lines: { productId: string; qty: number }[],
  damaged: { productId: string; torn: number; clotted: number }[] | undefined,
  base: Omit<StockMovement, "id" | "productId" | "qty" | "damaged" | "damage">,
  idPrefix: string,
): StockMovement[] {
  // Torn and clotted bags still to place for each item; a line takes torn first, then clotted, up to its quantity.
  const left = new Map((damaged ?? []).map((d) => [d.productId, { torn: d.torn, clotted: d.clotted }]));
  const out: StockMovement[] = [];
  lines.forEach((l, i) => {
    const qty = Math.abs(l.qty);
    const still = left.get(l.productId) ?? { torn: 0, clotted: 0 };
    const torn = Math.min(qty, still.torn);
    const clotted = Math.min(qty - torn, still.clotted);
    still.torn -= torn;
    still.clotted -= clotted;
    if (qty - torn - clotted > 0) out.push({ ...base, id: `${idPrefix}-${i}`, productId: l.productId, qty: qty - torn - clotted });
    if (torn > 0) out.push({ ...base, id: `${idPrefix}-${i}-torn`, productId: l.productId, qty: torn, damaged: true, damage: "torn" });
    if (clotted > 0) out.push({ ...base, id: `${idPrefix}-${i}-clotted`, productId: l.productId, qty: clotted, damaged: true, damage: "clotted" });
  });
  return out;
}

/** A stock movement made by purchase receipt `no` ("Purchase Receipt #12 (INV-1)"), not #120. */
const isPurchaseRef = (ref: string | undefined, no: number) => ref === `Purchase Receipt #${no}` || Boolean(ref?.startsWith(`Purchase Receipt #${no} `));

/**
 * Changes a godown purchase: everything on the form, keeping its receipt no. Its stock is redone: the old receipt's
 * inward movements are taken out (or counted back when they can't be found) and the new items come in.
 */
export async function updatePurchase(id: string, input: AddPurchaseInput, by: { admin: boolean } = { admin: false }): Promise<Purchase> {
  return saving(() => {
    const old = localPurchases().find((p) => p.id === id);
    if (!old) throw new Error("This purchase is no longer there. Reload the page.");
    // An approved purchase's stock is in; only an admin can change it now. Staff fix theirs while it still waits.
    if (!by.admin && old.status !== "pending_approval") throw new Error("This purchase is approved; only an admin can change it now.");
    const totalQty = input.lines.reduce((s, l) => s + (l.qty || 0), 0);
    const avgRate = totalQty > 0 ? Math.round(input.total / totalQty) : 0;
    const lines = input.lines.map((l) => ({ productId: l.productId, qty: l.qty, rate: l.rate ?? avgRate }));
    const { damaged: _oldDamaged, ...rest } = old;
    void _oldDamaged;
    const purchase: Purchase = {
      ...rest,
      firmId: input.firmId,
      companyId: input.companyId,
      invoiceNo: input.invoiceNo,
      invoiceDate: input.invoiceDate,
      receivedDate: input.receivedDate,
      lorryNo: input.lorryNo,
      driverMobile: input.driverMobile,
      godownId: input.godownId,
      lines,
      total: input.total,
      ...(input.damaged?.length ? { damaged: input.damaged } : {}),
    };
    saveLocalPurchase(purchase);

    // A purchase still waiting for approval has no stock in yet, so there is none to redo.
    if (!old.onLorry && old.status !== "pending_approval") {
      const stamp = Date.now();
      updateLocalStockMovements((movements) => {
        const kept = movements.filter((m) => !(m.kind === "inward" && isPurchaseRef(m.ref, old.purchaseNo)));
        const found = kept.length < movements.length;
        movements.length = 0;
        movements.push(...kept);
        if (!found && old.godownId) {
          old.lines.forEach((l, i) =>
            movements.push({ id: `sm-edit-pur-back-${stamp}-${i}`, date: todayISO(), godownId: old.godownId, productId: l.productId, qty: -Math.abs(l.qty), kind: "transfer", ref: `Edited Purchase Receipt #${old.purchaseNo}` }),
          );
        }
        if (purchase.godownId) {
          movements.push(
            ...purchaseInward(
              lines,
              purchase.damaged,
              { date: purchase.receivedDate || purchase.invoiceDate, godownId: purchase.godownId, kind: "inward", ref: `Purchase Receipt #${old.purchaseNo} (${purchase.invoiceNo})` },
              `sm-pur-${stamp}`,
            ),
          );
        }
      });
    }
    return purchase;
  });
}

/** The next purchase receipt number in our internal inward sequence (independent from sales bills). */
export async function getNextPurchaseReceiptNo(): Promise<number> {
  await live();
  const all = localPurchases();
  const maxNo = all.reduce((max, p) => Math.max(max, p.purchaseNo || 0), 0);
  return maxNo + 1;
}

export type PurchaseWithCompany = Purchase & { companyName: string };

/** Approved purchases (what stock, accounts and reports count); `pending: true` adds the ones waiting for approval. */
export async function getPurchases({ pending = false }: { pending?: boolean } = {}): Promise<PurchaseWithCompany[]> {
  await live();
  const visible = await visibleGodowns();
  const deleted = deletedPurchases();
  const combined = localPurchases().filter((p) => !deleted.includes(p.id) && (pending || p.status !== "pending_approval"));
  return combined
    .filter((p) => canSee(visible, p.godownId))
    .map((p) => ({ ...p, companyName: partyName(p.companyId) }))
    .sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate));
}

export async function getPurchase(id: string) {
  await live();
  const visible = await visibleGodowns();
  const deleted = deletedPurchases();
  if (deleted.includes(id)) return undefined;
  const combined = localPurchases().filter((p) => !deleted.includes(p.id));
  const purchase = combined.find((p) => p.id === id && canSee(visible, p.godownId));
  return purchase && { ...purchase, companyName: partyName(purchase.companyId) };
}

/**
 * An admin approves a purchase staff saved: from now on it counts in the company's account, and its stock comes in
 * (good bags, and torn and clotted as their own lines), dated the day it was received.
 */
export async function approvePurchase(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: "Only an admin can approve purchases." };
  return saving(() => {
    const p = localPurchases().find((x) => x.id === id);
    if (!p) return { ok: false as const, problem: "This purchase is no longer there. Reload the page." };
    if (p.status !== "pending_approval") return { ok: true as const };
    const { status: _waiting, ...rest } = p;
    void _waiting;
    saveLocalPurchase({ ...rest, approvedBy: me.id });
    if (p.godownId && !p.onLorry) {
      saveLocalStockMovements(
        purchaseInward(
          p.lines,
          p.damaged,
          { date: p.receivedDate || p.invoiceDate, godownId: p.godownId, kind: "inward", ref: `Purchase Receipt #${p.purchaseNo} (${p.invoiceNo})` },
          `sm-pur-${Date.now()}`,
        ),
      );
    }
    return { ok: true as const };
  });
}

export async function deletePurchase(id: string): Promise<boolean> {
  return saving(() => {
    const all = localPurchases();
    const purchase = all.find((p) => p.id === id);
    if (!purchase) return false;

    // Remove inward stock movements or deduct from stock (a purchase still waiting for approval never added any)
    if (purchase.godownId && purchase.lines?.length && purchase.status !== "pending_approval") {
      updateLocalStockMovements((movements) => {
        const before = movements.length;
        const filtered = movements.filter((m) => !(m.kind === "inward" && isPurchaseRef(m.ref, purchase.purchaseNo)));
        if (filtered.length < before) {
          movements.length = 0;
          movements.push(...filtered);
        } else {
          purchase.lines.forEach((l, i) => {
            movements.push({
              id: `sm-del-pur-${Date.now()}-${i}`,
              date: todayISO(),
              godownId: purchase.godownId,
              productId: l.productId,
              qty: -Math.abs(l.qty),
              kind: "transfer",
              ref: `Deleted Purchase Receipt #${purchase.purchaseNo}`,
            });
          });
        }
      });
    }

    return removeLocalPurchase(id);
  });
}

export async function getReceipts(): Promise<(Receipt & { partyName: string })[]> {
  await live();
  const all = localReceipts();
  return all
    .map((r) => ({ ...r, partyName: partyName(r.partyId) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.receiptNo - b.receiptNo);
}

const EMPTY_BANK_META = {
  bankAccountId: undefined,
  bankName: undefined,
  bankAccountNo: undefined,
  bankIfsc: undefined,
  bankBranch: undefined,
  firmId: undefined,
  firmName: undefined,
} as const;

/** Resolves denormalized bank, IFSC, account number, and firm identification from a business bank account id. */
function bankMetaOf(mode: string, bankAccountId: string | undefined, firms: { id: string; name: string }[]) {
  if (mode === "cash" || !bankAccountId) return EMPTY_BANK_META;
  const account = base.bankAccounts.find((a) => a.id === bankAccountId);
  if (!account) return EMPTY_BANK_META;
  const firm = account.firmId ? firms.find((f) => f.id === account.firmId) : undefined;
  return {
    bankAccountId: account.id,
    bankName: account.bank,
    bankAccountNo: account.accountNo,
    bankIfsc: account.ifsc,
    bankBranch: account.branch,
    firmId: account.firmId,
    firmName: firm?.name,
  };
}

export async function addReceipt(input: Omit<Receipt, "id" | "receiptNo">): Promise<Receipt> {
  await live();
  const me = await getCurrentUser();
  if (!canUserOpen(me.role, "/money", me.accessPaths)) throw new Error("You can't record receipts.");
  const firms = await loadFirms();
  // Staff bring cash only, and it stays with them until they give or submit it; banks are the admin's.
  const banks = handlesBanks(me);
  if (!banks && input.mode !== "cash") throw new Error("Bank receipts are recorded by the admin. Record the cash you collected.");
  const amount = cleanAmount(input.amount);
  const date = cleanDate(input.date, true);
  const collectedBy = banks ? (input.collectedBy && base.profiles.some((p) => p.id === input.collectedBy) ? input.collectedBy : undefined) : me.id;
  return saving(() => {
    const existing = localReceipts();
    const receiptNo = existing.reduce((max, r) => Math.max(max, r.receiptNo), 0) + 1;
    const id = `rec-${Date.now()}`;
    const meta = bankMetaOf(input.mode, input.bankAccountId, firms);
    const receipt: Receipt = {
      ...input,
      amount,
      date,
      collectedBy,
      ...(meta.bankAccountId || input.mode === "cash" ? meta : {}),
      id,
      receiptNo,
    };
    saveLocalReceipt(receipt);
    return receipt;
  });
}

/** Changes a receipt; it keeps its id and receipt no. */
export async function updateReceipt(id: string, input: Omit<Receipt, "id" | "receiptNo">): Promise<Receipt> {
  const firms = await loadFirms();
  return saving(() => {
    const old = localReceipts().find((r) => r.id === id);
    if (!old) throw new Error("This receipt is no longer there. Reload the page.");
    const { partyId, reference, collectedBy, remarks, bankAccountId, mode } = input;
    const amount = cleanAmount(input.amount);
    const date = cleanDate(input.date, true);
    // Taking cash off a collector (less, moved to bank, someone else) mustn't leave them with less than nothing.
    const problem = cashShortfall({ type: "receipt", id }, mode === "cash" ? [{ holder: cashHolderFor(collectedBy), date, amount }] : []);
    if (problem) throw new Error(problem);
    const meta = bankMetaOf(mode, bankAccountId, firms);
    return saveLocalReceipt({
      id,
      receiptNo: old.receiptNo,
      partyId,
      date,
      amount,
      mode,
      reference,
      collectedBy,
      remarks,
      ...meta,
    });
  });
}

/** Changes a payment; it keeps its id and payment no. */
export async function updatePayment(id: string, input: Omit<Payment, "id" | "paymentNo">): Promise<Payment> {
  const firms = await loadFirms();
  return saving(() => {
    const old = localPayments().find((p) => p.id === id);
    if (!old) throw new Error("This payment is no longer there. Reload the page.");
    const { partyId, mode, reference, remarks, bankAccountId, paidBy } = input;
    const amount = cleanAmount(input.amount);
    const date = cleanDate(input.date, true);
    const by = mode === "cash" && paidBy && base.profiles.some((p) => p.id === paidBy) ? paidBy : undefined;
    const problem = cashShortfall({ type: "payment", id }, mode === "cash" ? [{ holder: cashHolderFor(by), date, amount: -amount }] : []);
    if (problem) throw new Error(problem);
    const meta = bankMetaOf(mode, bankAccountId, firms);
    return saveLocalPayment({
      id,
      paymentNo: old.paymentNo,
      partyId,
      date,
      amount,
      mode,
      reference,
      remarks,
      // Who paid out the cash; a bank payment has nobody.
      paidBy: by,
      ...meta,
    });
  });
}

export async function getPayments(): Promise<(Payment & { partyName: string })[]> {
  await live();
  const all = localPayments();
  return all
    .map((p) => ({ ...p, partyName: partyName(p.partyId) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.paymentNo - b.paymentNo);
}

export async function addPayment(input: Omit<Payment, "id" | "paymentNo">): Promise<Payment> {
  await live();
  const me = await getCurrentUser();
  if (!canUserOpen(me.role, "/money/payments", me.accessPaths)) throw new Error("You can't record payments.");
  if (input.mode !== "cash" && !handlesBanks(me)) throw new Error("Bank payments are made by the admin.");
  const amount = cleanAmount(input.amount);
  const date = cleanDate(input.date, true);
  const named = input.mode === "cash" && input.paidBy && base.profiles.some((p) => p.id === input.paidBy) ? input.paidBy : undefined;
  // Only the admins and the office pay out of someone else's cash; anyone else given Payments pays from their own.
  const paidBy = input.mode !== "cash" ? undefined : recordsAnyCash(me) ? named : me.id;
  const firms = await loadFirms();
  return saving(() => {
    if (input.mode === "cash") {
      const problem = cashShortfall(null, [{ holder: cashHolderFor(paidBy), date, amount: -amount }]);
      if (problem) throw new Error(problem);
    }
    const existing = localPayments();
    const paymentNo = existing.reduce((max, p) => Math.max(max, p.paymentNo), 0) + 1;
    const id = `pay-${Date.now()}`;
    const meta = bankMetaOf(input.mode, input.bankAccountId, firms);
    const payment: Payment = {
      ...input,
      amount,
      date,
      paidBy,
      ...(meta.bankAccountId || input.mode === "cash" ? meta : {}),
      id,
      paymentNo,
    };
    saveLocalPayment(payment);
    return payment;
  });
}

// ── Stock ────────────────────────────────────────────────────────────────────

/** Good stock per godown and item: what can be billed. Damaged bags are apart (getDamagedStock). */
export async function getStockBalances() {
  return stockTotals(false);
}

/** Damaged bags per godown, item and kind ("Maha PPC (Torn)", "Maha PPC (Clotted)"), from the purchases they were noted on. */
export async function getDamagedStock() {
  return (await stockTotals(true)).filter((r) => r.qty > 0);
}

async function stockTotals(damaged: boolean) {
  await live();
  const visible = await visibleGodowns();
  const totals = new Map<string, { godownId: string; productId: string; qty: number; line: DamageLine }>();
  const movements = localStockMovements();
  for (const m of movements.filter((x) => canSee(visible, x.godownId) && Boolean(x.damaged) === damaged)) {
    // Damaged bags: one line per kind (torn, clotted, or older ones simply "damaged").
    const line = damageLine(m);
    const key = `${m.godownId}|${m.productId}|${line}`;
    const row = totals.get(key) ?? { godownId: m.godownId, productId: m.productId, qty: 0, line };
    row.qty += m.qty;
    totals.set(key, row);
  }
  return [...totals.values()];
}

/** Every movement including opening stock, for the stock summary report. */
export async function getAllStockMovements() {
  await live();
  const visible = await visibleGodowns();
  const movements = localStockMovements();
  return movements.filter((m) => canSee(visible, m.godownId));
}

export async function getStockMovements() {
  await live();
  const visible = await visibleGodowns();
  const movements = localStockMovements();
  return movements.filter((m) => m.kind !== "opening" && canSee(visible, m.godownId)).sort((a, b) => a.date.localeCompare(b.date));
}

// ── Dashboard ────────────────────────────────────────────────────────────────

/** The dashboard's "right now" figures and the sales waiting for approval; notifications also read the personal dues. */
export async function getDashboard() {
  await live();
  const parties = await getParties();
  const customers = parties.filter((p) => p.kind !== "company" && p.kind !== "lorry_owner");

  const pending = localSales().filter((s) => s.status === "pending_approval");
  const approvals = pending.map((s) => {
    const party = parties.find((p) => p.id === s.partyId);
    const credit = party && checkCredit(party.creditLimit, party.balance, s.total);
    return {
      id: s.id,
      /** Godown or lorry sale: the home card shows them under their own titles. */
      source: s.source,
      /** The godown the goods go out from: the home card groups approvals under it. */
      godown: s.godownId ? godownName(s.godownId) : "Godown not set",
      title: `${s.samplePartyName ? `${s.samplePartyName} (sample)` : (party?.name ?? "Customer")} · ${billName(s)}`,
      detail: credit?.overLimit ? `Over credit limit by ₹${credit.over.toLocaleString("en-IN")}` : "Staff sale: add the bill no. and prices, then approve",
      href: `/sales/${s.id}`,
    };
  });

  const cashWithStaff = (await getCashSummary()).filter((h) => h.role === "field").map((h) => ({ id: h.holder, name: h.name, amount: h.closing }));

  // The owner's personal dues in the next week, for notifications.
  const upcoming = [
    // A premium a week ahead; a cover that ends (electronics, warranties) a month ahead, so there is time to renew.
    ...(await getPolicies())
      .filter((p) => p.daysLeft >= 0 && p.daysLeft <= (p.frequency === "one-time" ? 30 : 7))
      .map((p) => ({ id: p.id, title: p.frequency === "one-time" ? `${p.title} cover renewal` : `${p.title} insurance`, when: inDays(p.daysLeft), href: p.kind === "electronics" ? "/personal/warranties" : "/personal/insurance" })),
    ...(await getChits()).filter((c) => c.daysToDue >= 0 && c.daysToDue <= 7).map((c) => ({ id: c.id, title: "Chit instalment", when: inDays(c.daysToDue), href: "/personal/chits" })),
    ...(await getRentals()).filter((r) => r.status === "overdue").map((r) => ({ id: r.id, title: `Rent ${r.direction === "received" ? "from" : "to"} ${r.counterparty}`, when: "overdue", href: "/personal/rents" })),
  ];

  return {
    outstanding: customers.reduce((s, p) => s + Math.max(p.balance, 0), 0),
    overdue30: customers.reduce((s, p) => s + p.overdue30, 0),
    approvals,
    upcoming,
    cashWithStaff,
  };
}

function inDays(days: number) {
  return days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
}

export type ActivityKind = "sale" | "lorry_sale" | "purchase" | "lorry_purchase" | "receipt" | "payment" | "expense";

/** One thing that happened in the business, for the dashboard. */
export type Activity = {
  id: string;
  date: string;
  kind: ActivityKind;
  title: string;
  detail?: string;
  amount: number;
  /** "in": a sale or money received; "out": a purchase, a payment or an expense. */
  flow: "in" | "out";
  href: string;
  /** A sale still waiting for the owner's prices and approval. */
  pending?: boolean;
};

/**
 * Everything that happened in the business, oldest first: godown bills, bills from company lorries, godown and
 * lorry purchases, money received and paid, and expenses. Cancelled sales are left out. Lorries are the owner's
 * alone (getLorries gives nobody else any).
 */
export async function getActivity(): Promise<Activity[]> {
  await live();
  const [sales, purchases, receipts, payments, expenses, lorries] = await Promise.all([getSales(), getPurchases(), getReceipts(), getPayments(), getExpenses(), getLorries()]);
  const items: Activity[] = [];
  for (const s of sales) {
    if (s.status === "cancelled") continue;
    const pending = s.status === "pending_approval";
    items.push({ id: `sale-${s.id}`, date: s.billDate, kind: "sale", title: pending ? "Sale waiting for approval" : `Bill #${s.billNo}`, detail: s.partyName, amount: s.total, flow: "in", href: `/sales/${s.id}`, pending });
  }
  for (const l of lorries) {
    items.push({ id: `lorry-${l.id}`, date: l.invoiceDate, kind: "lorry_purchase", title: `Lorry ${l.lorryNo}`, detail: l.companyName, amount: l.invoiceValue ?? 0, flow: "out", href: `/sales/lorries/${l.id}` });
    (l.sale?.bills ?? []).forEach((b, i) => {
      const buyer = (b.partyId && base.parties.find((p) => p.id === b.partyId)?.name) || b.soldTo || b.cashName;
      items.push({ id: `lorry-${l.id}-bill-${i}`, date: b.date ?? l.sale!.updatedOn, kind: "lorry_sale", title: `Bill #${b.billNo}`, detail: [buyer, `from lorry ${l.lorryNo}`].filter(Boolean).join(", "), amount: b.amount, flow: "in", href: `/sales/lorries/${l.id}` });
    });
  }
  for (const p of purchases) {
    items.push({ id: `purchase-${p.id}`, date: p.invoiceDate, kind: "purchase", title: `Purchase #${p.purchaseNo}`, detail: p.companyName, amount: p.total, flow: "out", href: `/purchases/${p.id}` });
  }
  for (const r of receipts) {
    items.push({ id: `receipt-${r.id}`, date: r.date, kind: "receipt", title: `Receipt #${r.receiptNo}`, detail: `${r.partyName}, ${paymentModeLabels[r.mode]}`, amount: r.amount, flow: "in", href: `/parties/${r.partyId}` });
  }
  for (const p of payments) {
    items.push({ id: `payment-${p.id}`, date: p.date, kind: "payment", title: `Payment #${p.paymentNo}`, detail: `${p.partyName}, ${paymentModeLabels[p.mode]}`, amount: p.amount, flow: "out", href: `/parties/${p.partyId}` });
  }
  const expenseLabels = expenseHeadLabelMap();
  for (const e of expenses) {
    const label = expenseHeadLabel(e.head, expenseLabels);
    items.push({ id: `expense-${e.id}`, date: e.date, kind: "expense", title: e.description || label, detail: `${label}, ${e.paidFromLabel}`, amount: e.amount, flow: "out", href: "/money/expenses" });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

// ── Staff cash ───────────────────────────────────────────────────────────────

/** New cash an admin puts in from outside the books (their own money): only ever the `from` of a handover, never a holder. */
export const ADMIN_CASH = "admin";

export type CashEntry = {
  date: string;
  kind: "collection" | "handover_in" | "handover_out" | "expense" | "payment" | "deposit" | "pending";
  description: string;
  /** Positive = cash came in, negative = cash went out. */
  amount: number;
  /** The other side: the customer it was collected from, the person it was given to, the expense head… */
  with: string;
  /** When the other side is a person, the office or a bank: its holder id. */
  withHolder?: CashHolder;
  href?: string;
  /** The receipt, payment, expense or cash handover behind it, for Edit and Delete. */
  record?: { type: "receipt" | "payment" | "expense" | "handover"; id: string };
};

export type CashDay = {
  date: string;
  opening: number;
  cashIn: number;
  cashOut: number;
  closing: number;
  counted?: number;
};

/** Expenses that count: approved ones (or from before approvals). One waiting for the admin, or rejected, doesn't. */
const isCounted = (e: Expense) => !e.status || e.status === "approved";
const countedExpenses = () => localExpenses().filter(isCounted);

/** Rupees to whole paise and back: every cash sum is added in paise, so no rounding error can creep in. */
const toPaise = (rupees: number) => Math.round(rupees * 100);
const fromPaise = (paise: number) => paise / 100;

/**
 * Whose cash a person's money is. There is no office cash box: cash with the owner and the admins is "the admin"
 * (kept as the holder id "office" in older records) and is not counted; it leaves the staff books when submitted and
 * enters them when given. Every other staff member holds their own, also one no longer on the staff list, so their
 * cash never drops out of the count.
 */
function cashHolderFor(id: string | undefined): CashHolder {
  if (!id || id === base.OFFICE || id === "u-office" || id === "u-owner") return base.OFFICE;
  if (id === ADMIN_CASH || id.startsWith("bank:")) return id;
  return base.profiles.find((p) => p.id === id)?.role === "owner" ? base.OFFICE : id;
}

function holderName(holder: CashHolder) {
  if (holder === base.OFFICE || holder === ADMIN_CASH) return "Admin";
  if (holder.startsWith("bank:")) return base.bankAccounts.find((a) => `bank:${a.id}` === holder)?.name ?? "Bank";
  return base.profiles.find((p) => p.id === holder)?.fullName ?? "Former staff";
}

/**
 * Every cash movement of one holder, oldest first: what they collected, were given, spent, paid, gave and submitted.
 * `withPending` adds the expenses still waiting for the admin (kind "pending"), as claims on the cash.
 */
function cashEntries(holder: CashHolder, withPending = false): CashEntry[] {
  const entries: CashEntry[] = [];
  for (const r of localReceipts()) {
    if (r.mode !== "cash" || cashHolderFor(r.collectedBy) !== holder) continue;
    const name = partyName(r.partyId);
    entries.push({ date: r.date, kind: "collection", description: `Receipt ${r.receiptNo} · ${name}`, amount: r.amount, with: name, href: `/parties/${r.partyId}`, record: { type: "receipt", id: r.id } });
  }
  for (const h of localHandovers()) {
    const from = cashHolderFor(h.from);
    const to = cashHolderFor(h.to);
    if (from === to || (from !== holder && to !== holder)) continue;
    const note = h.note ? ` · ${h.note}` : "";
    const record = { type: "handover" as const, id: h.id };
    if (from === holder) {
      const toBank = to.startsWith("bank:");
      const words = toBank ? `Deposited in ${holderName(to)}` : to === base.OFFICE ? "Submitted to the admin" : `Given to ${holderName(to)}`;
      entries.push({ date: h.date, kind: toBank ? "deposit" : "handover_out", description: `${words}${note}`, amount: -h.amount, with: holderName(to), withHolder: to, record });
    } else {
      const words = from === ADMIN_CASH || from === base.OFFICE ? "Given by the admin" : from.startsWith("bank:") ? `Drawn from ${holderName(from)}` : `Received from ${holderName(from)}`;
      entries.push({ date: h.date, kind: "handover_in", description: `${words}${note}`, amount: h.amount, with: holderName(from), withHolder: from, record });
    }
  }
  const headLabels = expenseHeadLabelMap();
  for (const e of localExpenses()) {
    if (e.paidFrom !== "cash" || cashHolderFor(e.paidBy) !== holder) continue;
    const pending = e.status === "pending";
    if (!isCounted(e) && !(pending && withPending)) continue;
    entries.push({
      date: e.date,
      kind: pending ? "pending" : "expense",
      description: `${pending ? "Waiting for approval · " : "Expense · "}${e.description}`,
      amount: -e.amount,
      with: expenseHeadLabel(e.head, headLabels),
      href: "/money/expenses",
      record: { type: "expense", id: e.id },
    });
  }
  for (const p of localPayments()) {
    // A cash payment comes out of the cash of whoever paid it out; none named means the office paid it.
    if (p.mode !== "cash" || cashHolderFor(p.paidBy) !== holder) continue;
    const name = partyName(p.partyId);
    entries.push({ date: p.date, kind: "payment", description: `Payment ${p.paymentNo} · ${name}`, amount: -p.amount, with: name, href: `/parties/${p.partyId}`, record: { type: "payment", id: p.id } });
  }
  // Stable: entries of one day keep the order above.
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** Each day's closing, in paise, after the day's entries: [day, closing] oldest first. */
function closingsByDay(entries: CashEntry[]): [string, number][] {
  const byDay = new Map<string, number>();
  for (const e of entries) byDay.set(e.date, (byDay.get(e.date) ?? 0) + toPaise(e.amount));
  let balance = 0;
  return [...byDay.keys()].sort().map((day) => [day, (balance += byDay.get(day)!)]);
}

/** The closing (paise) at the end of a day: the last closing on or before it, nothing before the first entry. */
function closingOn(closings: [string, number][], day: string) {
  let found = 0;
  for (const [d, c] of closings) {
    if (d > day) break;
    found = c;
  }
  return found;
}

/** Day by day: opening + cash in − cash out = closing (the owner's own formula from the notebook), up to today. */
function cashDays(holder: CashHolder): CashDay[] {
  const entries = cashEntries(holder);
  const inByDay = new Map<string, number>();
  const outByDay = new Map<string, number>();
  for (const e of entries) {
    const p = toPaise(e.amount);
    if (p > 0) inByDay.set(e.date, (inByDay.get(e.date) ?? 0) + p);
    else outByDay.set(e.date, (outByDay.get(e.date) ?? 0) - p);
  }
  const days: CashDay[] = [];
  let balance = 0;
  const first = entries[0]?.date;
  const last = entries.at(-1)?.date;
  // Through today, or through the last entry when one is dated later, so nothing recorded is ever left out.
  const end = last && last > today ? last : today;
  for (let day = first && first < today ? first : today; day <= end; day = nextDay(day)) {
    const cashIn = inByDay.get(day) ?? 0;
    const cashOut = outByDay.get(day) ?? 0;
    const opening = balance;
    balance = opening + cashIn - cashOut;
    if (cashIn || cashOut || day === today) {
      days.push({
        date: day,
        opening: fromPaise(opening),
        cashIn: fromPaise(cashIn),
        cashOut: fromPaise(cashOut),
        closing: fromPaise(balance),
        counted: notStoredYet.cashCounts.find((c) => c.holder === holder && c.date === day)?.counted,
      });
    }
  }
  return days;
}

function nextDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Everyone who holds business cash: sales and collection staff, godown staff and drivers, and anyone else who has ever
 * had cash recorded against them (office staff who collected, someone no longer on the staff list). The admin is not
 * one: there is no office cash box.
 */
function cashHolders(): { holder: CashHolder; name: string; role: Role }[] {
  const list: { holder: CashHolder; name: string; role: Role }[] = [
    ...base.profiles.filter((p) => p.role === "field" || p.role === "godown" || p.role === "driver").map((p) => ({ holder: p.id, name: p.fullName, role: p.role })),
  ];
  const listed = new Set<string>([base.OFFICE, ...list.map((h) => h.holder)]);
  const touched = [
    ...localReceipts().filter((r) => r.mode === "cash").map((r) => cashHolderFor(r.collectedBy)),
    ...localHandovers().flatMap((h) => [cashHolderFor(h.from), cashHolderFor(h.to)]),
    ...localExpenses().filter((e) => e.paidFrom === "cash").map((e) => cashHolderFor(e.paidBy)),
    ...localPayments().filter((p) => p.mode === "cash").map((p) => cashHolderFor(p.paidBy)),
  ];
  for (const id of touched) {
    if (listed.has(id) || id === ADMIN_CASH || id.startsWith("bank:")) continue;
    listed.add(id);
    list.push({ holder: id, name: holderName(id), role: base.profiles.find((p) => p.id === id)?.role ?? "field" });
  }
  return list;
}

export async function getCashSummary() {
  await live();
  return cashHolders().map((h) => {
    const days = cashDays(h.holder);
    const now = days.find((d) => d.date === today) ?? days.at(-1)!;
    const latest = days.at(-1)!;
    const todaysEntries = cashEntries(h.holder).filter((e) => e.date === now.date);
    return {
      ...h,
      ...now,
      // What they hold after every entry recorded (the same as today's closing unless something is dated later).
      closing: latest.closing,
      collections: fromPaise(todaysEntries.filter((e) => e.kind === "collection").reduce((s, e) => s + toPaise(e.amount), 0)),
      difference: now.counted === undefined ? undefined : now.counted - now.closing,
    };
  });
}

/** One line of a cash statement: a total, and who or what it was with. */
export type CashStatementLine = { total: number; parts: { name: string; holder?: CashHolder; amount: number }[] };

/**
 * A holder's cash for some dates, as the owner reads it: with them before, + collected from customers, + received from
 * others, − spent on expenses, − paid to suppliers, − given to others, − submitted to the office, − deposited in banks,
 * = with them at the end. `tallies` checks the sum against the day-by-day book, so a wrong figure can never show quietly.
 */
export type CashStatement = {
  from: string;
  to: string;
  opening: number;
  collected: CashStatementLine;
  received: CashStatementLine;
  spent: CashStatementLine;
  paid: CashStatementLine;
  given: CashStatementLine;
  submitted: CashStatementLine;
  deposited: CashStatementLine;
  closing: number;
  tallies: boolean;
  /** Expenses recorded by a manager and waiting for the admin (any date): not in the figures above until approved. */
  pending: CashStatementLine;
};

function cashStatement(holder: CashHolder, entries: CashEntry[], from: string, to: string): CashStatement {
  const closings = closingsByDay(entries);
  const opening = from ? closingOn(closings, prevDay(from)) : 0;
  const inRange = entries.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
  const line = (pick: (e: CashEntry) => boolean, source = inRange): CashStatementLine => {
    const parts = new Map<string, { name: string; holder?: CashHolder; paise: number }>();
    for (const e of source.filter(pick)) {
      const key = e.withHolder ?? e.with;
      const part = parts.get(key) ?? { name: e.with, holder: e.withHolder, paise: 0 };
      part.paise += Math.abs(toPaise(e.amount));
      parts.set(key, part);
    }
    const list = [...parts.values()].sort((a, b) => b.paise - a.paise);
    return { total: fromPaise(list.reduce((s, p) => s + p.paise, 0)), parts: list.map((p) => ({ name: p.name, holder: p.holder, amount: fromPaise(p.paise) })) };
  };
  const collected = line((e) => e.kind === "collection");
  const received = line((e) => e.kind === "handover_in");
  const spent = line((e) => e.kind === "expense");
  const paid = line((e) => e.kind === "payment");
  const given = line((e) => e.kind === "handover_out" && e.withHolder !== base.OFFICE);
  const submitted = line((e) => e.kind === "handover_out" && e.withHolder === base.OFFICE);
  const deposited = line((e) => e.kind === "deposit");
  const closing = to ? closingOn(closings, to) : (closings.at(-1)?.[1] ?? 0);
  const sum =
    opening +
    toPaise(collected.total) +
    toPaise(received.total) -
    toPaise(spent.total) -
    toPaise(paid.total) -
    toPaise(given.total) -
    toPaise(submitted.total) -
    toPaise(deposited.total);
  const pending = line((e) => e.kind === "pending", cashEntries(holder, true));
  return { from, to, opening: fromPaise(opening), collected, received, spent, paid, given, submitted, deposited, closing: fromPaise(closing), tallies: sum === closing, pending };
}

function prevDay(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function getCashBook(holder: CashHolder, dates?: { from: string; to: string }) {
  await live();
  const info = cashHolders().find((h) => h.holder === holder);
  if (!info) return undefined;
  const days = cashDays(holder);
  const entries = cashEntries(holder);
  return {
    ...info,
    days: [...days].reverse(),
    entries: [...entries].reverse(),
    today: days.find((d) => d.date === today) ?? days.at(-1)!,
    statement: cashStatement(holder, entries, dates?.from ?? "", dates?.to ?? ""),
  };
}

/**
 * Would a change leave anyone with less than nothing? `drop` is the record being changed or deleted (its old entries
 * go), `add` the new entries per holder. Every day from the change on is checked; a day that was already short only
 * blocks the change if the change makes it shorter. Banks and the admin's new cash are not counted here.
 */
function cashShortfall(drop: { type: NonNullable<CashEntry["record"]>["type"]; id: string } | null, add: { holder: CashHolder; date: string; amount: number }[]): string | null {
  const isDropped = (e: CashEntry) => !!drop && e.record?.type === drop.type && e.record.id === drop.id;
  const holders = new Set(add.map((a) => a.holder));
  if (drop) for (const h of cashHolders()) if (cashEntries(h.holder, true).some(isDropped)) holders.add(h.holder);
  for (const holder of holders) {
    // The admin's cash and banks aren't counted here: only staff cash must never go below zero.
    if (holder === ADMIN_CASH || holder === base.OFFICE || holder.startsWith("bank:")) continue;
    // Expenses waiting for approval count here as claims on the cash, so approving them can never leave anyone short.
    const before = cashEntries(holder, true);
    const changed = [...before.filter(isDropped), ...add.filter((a) => a.holder === holder)];
    if (changed.length === 0) continue;
    const since = changed.map((c) => c.date).sort()[0];
    const after = [
      ...before.filter((e) => !isDropped(e)),
      ...add.filter((a) => a.holder === holder).map((a) => ({ date: a.date, kind: "expense" as const, description: "", amount: a.amount, with: "" })),
    ];
    const was = closingsByDay(before);
    for (const [day, closing] of closingsByDay(after)) {
      if (day < since || closing >= 0) continue;
      if (closing >= closingOn(was, day)) continue;
      return `${holderName(holder)} would be short by ${formatINR(fromPaise(-closing))} on ${formatDate(day)}. That much cash isn't with them: check the amount, or record the cash given to them first.`;
    }
  }
  return null;
}

/** Whether this person handles banks: the owner, and anyone the admin gave Money › Banks. */
function handlesBanks(user: Profile) {
  return canUserOpen(user.role, "/money/banks", user.accessPaths);
}

/** The owner (the admins) and the office (the account manager) record any cash movement; other staff only their own. */
const recordsAnyCash = (user: Profile) => user.role === "owner" || user.role === "office";

/** A valid amount of money, rounded to the paisa, or an error. */
function cleanAmount(amount: unknown): number {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) throw new Error("Enter the amount.");
  const exact = fromPaise(toPaise(amount));
  if (exact <= 0) throw new Error("Enter the amount.");
  return exact;
}

function cleanDate(date: unknown, allowFuture = false): string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Choose the date.");
  if (!allowFuture && date > today) throw new Error("The date can't be after today.");
  return date;
}

/** A cash holder someone can be: the admin, or a staff member on the list who isn't an admin. */
function isStaffHolder(id: string) {
  return id === base.OFFICE || base.profiles.some((p) => p.id === id && p.role !== "owner");
}

export type CashHandoverView = CashHandover & { fromName: string; toName: string };

/** Checks a cash handover against who is recording it; returns it cleaned, or throws why not. */
function checkedHandover(me: Profile, input: { date: string; from: string; to: string; amount: number; note?: string }) {
  const amount = cleanAmount(input.amount);
  const date = cleanDate(input.date);
  const from = cashHolderFor(input.from);
  const to = cashHolderFor(input.to);
  if (from === to) throw new Error("Choose two different people.");
  const bankOk = (h: string) => h.startsWith("bank:") && base.bankAccounts.some((a) => `bank:${a.id}` === h && a.scope === "business");
  if (from === ADMIN_CASH || from === base.OFFICE) {
    if (!recordsAnyCash(me)) throw new Error("Only the admin gives cash.");
  } else if (from.startsWith("bank:")) {
    if (!handlesBanks(me) || !bankOk(from)) throw new Error("Only the admin draws cash from a bank.");
  } else if (!isStaffHolder(from)) throw new Error("Choose who the cash is from.");
  if (to === ADMIN_CASH) throw new Error("Choose who gets the cash.");
  if (to.startsWith("bank:")) {
    if (!handlesBanks(me) || !bankOk(to)) throw new Error("Only the admin deposits cash in a bank.");
  } else if (!isStaffHolder(to)) throw new Error("Choose who gets the cash.");
  if (!recordsAnyCash(me) && from !== cashHolderFor(me.id)) throw new Error("You can give only the cash you are holding.");
  const note = typeof input.note === "string" && input.note.trim() ? input.note.trim().slice(0, 200) : undefined;
  return { date, from, to, amount, note };
}

export async function getCashHandover(id: string): Promise<CashHandoverView | undefined> {
  await live();
  const h = localHandovers().find((x) => x.id === id);
  return h && { ...h, fromName: holderName(cashHolderFor(h.from)), toName: holderName(cashHolderFor(h.to)) };
}

/** Records cash given, taken back, submitted or deposited. Refused when it would leave the giver short. */
export async function addCashHandover(input: { date: string; from: string; to: string; amount: number; note?: string }): Promise<CashHandover> {
  await live();
  const me = await getCurrentUser();
  if (!canUserOpen(me.role, "/money/cash", me.accessPaths)) throw new Error("You can't record cash moves.");
  return saving(() => {
    const h = checkedHandover(me, input);
    const problem = cashShortfall(null, [
      { holder: h.from, date: h.date, amount: -h.amount },
      { holder: h.to, date: h.date, amount: h.amount },
    ]);
    if (problem) throw new Error(problem);
    const handoverNo = localHandovers().reduce((max, x) => Math.max(max, x.handoverNo ?? 0), 0) + 1;
    return saveLocalHandover({ id: `cash-${Date.now()}`, handoverNo, ...h, by: me.id, at: new Date().toISOString() });
  });
}

/** Changes one (the owner and the office); the same checks as a new one, against the books without the old one. */
export async function updateCashHandover(id: string, input: { date: string; from: string; to: string; amount: number; note?: string }): Promise<CashHandover> {
  await live();
  const me = await getCurrentUser();
  if (!recordsAnyCash(me)) throw new Error("Only the owner and the office can change it.");
  return saving(() => {
    const old = localHandovers().find((x) => x.id === id);
    if (!old) throw new Error("This entry is no longer there. Reload the page.");
    const h = checkedHandover(me, input);
    const problem = cashShortfall({ type: "handover", id }, [
      { holder: h.from, date: h.date, amount: -h.amount },
      { holder: h.to, date: h.date, amount: h.amount },
    ]);
    if (problem) throw new Error(problem);
    return saveLocalHandover({ ...old, ...h, note: h.note, by: me.id, at: new Date().toISOString() });
  });
}

/** Deletes one (owner only). Refused when the person who got it has already spent or passed it on. */
export async function deleteCashHandover(id: string): Promise<boolean> {
  await live();
  if ((await getCurrentUser()).role !== "owner") throw new Error("Only the owner can delete it.");
  return saving(() => {
    if (!localHandovers().some((x) => x.id === id)) return false;
    const problem = cashShortfall({ type: "handover", id }, []);
    if (problem) throw new Error(`It can't be deleted: ${problem}`);
    return removeLocalHandover(id);
  });
}

/**
 * What the signed-in person may do with money: `banks` (the admin, or whoever the admin gave Banks) and `payments`.
 * Everyone else records cash receipts only, collected by themselves.
 */
export async function getMoneyAbilities() {
  const me = await getCurrentUser();
  return { banks: handlesBanks(me), payments: canUserOpen(me.role, "/money/payments", me.accessPaths), me: me.id };
}

/** For the Give / take back form: every holder with the cash they hold now, and the banks for those who handle them. */
export async function getCashMoveOptions() {
  await live();
  const me = await getCurrentUser();
  // The admin first (no balance: the admin's cash isn't counted), then every staff member with what they hold now.
  const holders = [
    { value: base.OFFICE, label: "Admin", role: "owner" as Role, has: undefined as number | undefined },
    ...(await getCashSummary()).map((h) => ({ value: h.holder, label: h.name, role: h.role, has: h.closing as number | undefined })),
  ];
  const banks = handlesBanks(me)
    ? base.bankAccounts.filter((a) => a.scope === "business").map((a) => ({ value: `bank:${a.id}`, label: a.name, has: undefined as number | undefined }))
    : [];
  return {
    holders,
    banks,
    me: cashHolderFor(me.id),
    canRecordAny: recordsAnyCash(me),
    canAddNewCash: me.role === "owner",
    today,
  };
}

/** Whether a bank statement line (Money › From the bank) was made into, or matched to, this receipt or payment. */
function bankLinked(id: string) {
  const doc = readRecord("bank-lines.json") as { lines?: { receiptId?: string; paymentId?: string }[] } | undefined;
  return (doc?.lines ?? []).some((l) => l && (l.receiptId === id || l.paymentId === id));
}

/** Deletes a receipt; the party's ledger and the cash book follow. Owner only; not one matched to a bank line. */
export async function deleteReceipt(id: string): Promise<boolean> {
  if ((await getCurrentUser()).role !== "owner") throw new Error("Only the owner can delete a receipt.");
  return saving(() => {
    if (bankLinked(id)) throw new Error("This receipt is matched to a bank statement line, so it can't be deleted here.");
    const problem = cashShortfall({ type: "receipt", id }, []);
    if (problem) throw new Error(`It can't be deleted: ${problem}`);
    return removeLocalReceipt(id);
  });
}

/** Deletes a payment; the party's ledger and the cash book follow. Owner only; not one matched to a bank line. */
export async function deletePayment(id: string): Promise<boolean> {
  if ((await getCurrentUser()).role !== "owner") throw new Error("Only the owner can delete a payment.");
  return saving(() => {
    if (bankLinked(id)) throw new Error("This payment is matched to a bank statement line, so it can't be deleted here.");
    return removeLocalPayment(id);
  });
}

/** Deletes an expense; the cash book and reports follow. Owner only. */
export async function deleteExpense(id: string): Promise<boolean> {
  if ((await getCurrentUser()).role !== "owner") throw new Error("Only the owner can delete an expense.");
  return saving(() => removeLocalExpense(id));
}

// ── Expenses ─────────────────────────────────────────────────────────────────

/** The firm's vehicles by name, for charging an expense to one (personal cars and bikes are left out). */
export async function getVehicleNames() {
  await live();
  return base.vehicles.filter((v) => !isPersonalVehicle(v)).map(base.vehicleLabel);
}

export async function getExpenses(): Promise<(Expense & { paidFromLabel: string; headLabel: string })[]> {
  await live();
  const labels = expenseHeadLabelMap();
  const all = countedExpenses();
  return all
    .map((e) => ({
      ...e,
      headLabel: expenseHeadLabel(e.head, labels),
      paidFromLabel: e.paidFrom === "cash" ? `Cash · ${holderName(e.paidBy ?? base.OFFICE)}` : holderName(`bank:${e.paidFrom}`),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.expenseNo - b.expenseNo);
}

/** Whether this person records expenses straight into the books: the admin and the account manager (Expenses). */
const recordsExpenses = (me: Profile) => canUserOpen(me.role, "/money/expenses", me.accessPaths);

/** Whose cash a manager may record an expense from: their own, and that of anyone they have given cash to (a driver). */
function spendableBy(me: Profile): CashHolder[] {
  const mine = cashHolderFor(me.id);
  const gaveTo = localHandovers()
    .filter((h) => cashHolderFor(h.from) === mine)
    .map((h) => cashHolderFor(h.to))
    .filter((h) => h !== base.OFFICE && !h.startsWith("bank:"));
  return [...new Set([mine, ...gaveTo])].filter((h) => h !== base.OFFICE);
}

/**
 * An expense checked against who records it and whose cash pays it; throws why not. The admin and the account
 * manager record any; a manager holding staff cash records one from their own cash or from cash they gave someone,
 * and it waits for the admin's approval before it counts.
 */
function checkedExpense(me: Profile, input: Omit<Expense, "id" | "expenseNo">, old: Expense | null) {
  const direct = recordsExpenses(me);
  if (!direct && !canUserOpen(me.role, "/money/cash", me.accessPaths)) throw new Error("Expenses are recorded by the account manager and the admin.");
  const amount = cleanAmount(input.amount);
  const date = cleanDate(input.date, true);
  if (!input.description?.trim()) throw new Error("Say what it was for.");
  const fromCash = input.paidFrom === "cash";
  if (!fromCash && (!direct || !handlesBanks(me))) throw new Error("Expenses from a bank are recorded by the admin.");
  // Paid from someone's cash: the admin's (not counted), or a staff member's.
  const paidBy = fromCash ? cashHolderFor(input.paidBy ?? (direct ? undefined : me.id)) : undefined;
  if (paidBy && paidBy !== base.OFFICE && !isStaffHolder(paidBy)) throw new Error("Choose whose cash paid it.");
  if (!direct && (!paidBy || !spendableBy(me).includes(paidBy))) throw new Error("You can record expenses only from your own cash, or from cash you gave someone.");
  const problem = cashShortfall(old ? { type: "expense", id: old.id } : null, paidBy ? [{ holder: paidBy, date, amount: -amount }] : []);
  if (problem) throw new Error(problem);
  return {
    ...input,
    amount,
    date,
    paidBy: paidBy === base.OFFICE ? undefined : paidBy,
    description: input.description.trim(),
    // A manager's waits for the admin; a change by the admin or the office keeps where it stood.
    status: direct ? old?.status : ("pending" as const),
    by: old?.by ?? me.id,
    decidedBy: old?.decidedBy,
    decidedAt: old?.decidedAt,
    rejectReason: old?.rejectReason,
  };
}

export async function addExpense(input: Omit<Expense, "id" | "expenseNo">): Promise<Expense> {
  await live();
  const me = await getCurrentUser();
  return saving(() => {
    const checked = checkedExpense(me, input, null);
    const existing = localExpenses();
    const expenseNo = existing.reduce((max, e) => Math.max(max, e.expenseNo), 0) + 1;
    const id = `exp-${Date.now()}`;
    const expense: Expense = { ...checked, id, expenseNo };
    saveLocalExpense(expense);
    return expense;
  });
}

/** Changes an expense; it keeps its id and number. */
export async function updateExpense(id: string, input: Omit<Expense, "id" | "expenseNo">): Promise<Expense> {
  await live();
  const me = await getCurrentUser();
  return saving(() => {
    const old = localExpenses().find((e) => e.id === id);
    if (!old) throw new Error("This expense is no longer there. Reload the page.");
    const { date, head, amount, paidFrom, paidBy, tag, description, hasPhoto, status, by, decidedBy, decidedAt, rejectReason } = checkedExpense(me, input, old);
    return saveLocalExpense({ id, expenseNo: old.expenseNo, date, head, amount, paidFrom, paidBy, tag, description, hasPhoto, status, by, decidedBy, decidedAt, rejectReason });
  });
}

export type PendingExpense = Expense & { paidFromLabel: string; headLabel: string; byName: string };

/**
 * Expenses managers recorded from staff cash, waiting for the admin, oldest first. The admin and the account manager
 * see all of them; a manager sees the ones they recorded or that come out of cash they can spend from.
 */
export async function getPendingExpenses(): Promise<PendingExpense[]> {
  await live();
  const me = await getCurrentUser();
  const labels = expenseHeadLabelMap();
  const mine = recordsExpenses(me) ? null : new Set(spendableBy(me));
  return localExpenses()
    .filter((e) => e.status === "pending" && (!mine || e.by === me.id || mine.has(cashHolderFor(e.paidBy))))
    .map((e) => ({
      ...e,
      headLabel: expenseHeadLabel(e.head, labels),
      paidFromLabel: `Cash · ${holderName(cashHolderFor(e.paidBy))}`,
      byName: e.by ? (base.profiles.find((p) => p.id === e.by)?.fullName ?? "Former staff") : "–",
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.expenseNo - b.expenseNo);
}

/** The admin approves an expense a manager recorded (it then counts everywhere) or rejects it (it never does). */
export async function decideExpense(id: string, decision: "approved" | "rejected", reason?: string): Promise<Expense> {
  await live();
  const me = await getCurrentUser();
  if (me.role !== "owner") throw new Error("Only the admin approves expenses.");
  return saving(() => {
    const e = localExpenses().find((x) => x.id === id);
    if (!e) throw new Error("This expense is no longer there. Reload the page.");
    if (e.status !== "pending") throw new Error(e.status === "rejected" ? "It was already rejected." : "It was already approved.");
    // Waiting expenses already count as claims on the cash, so approving one can't leave anyone short; checked again anyway.
    if (decision === "approved") {
      const problem = cashShortfall({ type: "expense", id }, e.paidFrom === "cash" ? [{ holder: cashHolderFor(e.paidBy), date: e.date, amount: -e.amount }] : []);
      if (problem) throw new Error(problem);
    }
    return saveLocalExpense({
      ...e,
      status: decision,
      decidedBy: me.id,
      decidedAt: new Date().toISOString(),
      rejectReason: decision === "rejected" ? reason?.trim().slice(0, 200) || undefined : undefined,
    });
  });
}

/** For a manager's New expense: whose cash they may record from, with what each holds now. */
export async function getExpenseCashChoices() {
  await live();
  const me = await getCurrentUser();
  const allowed = recordsExpenses(me) ? null : new Set(spendableBy(me));
  const summary = await getCashSummary();
  return { direct: !allowed, holders: summary.filter((h) => !allowed || allowed.has(h.holder)).map((h) => ({ holder: h.holder, name: h.name, closing: h.closing })) };
}

// ── Ageing and reminders ─────────────────────────────────────────

export async function getAgeingReport() {
  await live();
  const { parties, ageingById } = partySnapshot();
  return parties
    .filter((p) => isBuyer(p.kind))
    .map((p) => {
      const ageing = ageingById.get(p.id) ?? ageingFor(p.id);
      const unpaid = Object.values(ageing).reduce((s, v) => s + v, 0);
      const lastReminder = notStoredYet.reminders.filter((r) => r.partyId === p.id).sort((a, b) => b.date.localeCompare(a.date))[0];
      const overdue = unpaid - ageing["0-7"];
      return {
        id: p.id,
        name: p.name,
        place: p.place,
        staff: base.profiles.find((s) => s.id === p.assignedTo)?.fullName,
        ageing,
        unpaid,
        overdue,
        lastReminder,
        // Rule from the plan: remind once a bill passes 7 days, then weekly.
        dueForReminder: overdue > 0 && (!lastReminder || daysBetween(lastReminder.date, today) >= 7),
      };
    })
    .filter((p) => p.unpaid > 0)
    .sort((a, b) => b.overdue - a.overdue);
}

export async function getReminders() {
  await live();
  return [...notStoredYet.reminders].map((r) => ({ ...r, partyName: partyName(r.partyId) })).sort((a, b) => a.date.localeCompare(b.date));
}

// ── Banks ────────────────────────────────────────────────────────────────────

/** An account's book: expenses paid from it and cash deposited into it. Receipts and payments don't name an account yet. */
function bankEntries(accountId: string): (BankEntry & { balance: number })[] {
  const entries: BankEntry[] = [];
  localReceipts()
    .filter((r) => r.mode !== "cash" && r.bankAccountId === accountId)
    .forEach((r) =>
      entries.push({
        id: r.id,
        accountId,
        date: r.date,
        amount: r.amount,
        description: `Receipt #${r.receiptNo} · ${partyName(r.partyId)} (${paymentModeLabels[r.mode]})${r.bankIfsc ? ` · IFSC ${r.bankIfsc}` : ""}`,
        ref: r.reference,
        href: `/money/receipts/${r.id}/edit`,
      }),
    );
  localPayments()
    .filter((p) => p.mode !== "cash" && p.bankAccountId === accountId)
    .forEach((p) =>
      entries.push({
        id: p.id,
        accountId,
        date: p.date,
        amount: -p.amount,
        description: `Payment #${p.paymentNo} · ${partyName(p.partyId)} (${paymentModeLabels[p.mode]})${p.bankIfsc ? ` · IFSC ${p.bankIfsc}` : ""}`,
        ref: p.reference,
        href: `/money/payments/${p.id}/edit`,
      }),
    );
  countedExpenses()
    .filter((e) => e.paidFrom === accountId)
    .forEach((e) => entries.push({ id: e.id, accountId, date: e.date, amount: -e.amount, description: e.description, href: "/money/expenses" }));
  // Cash deposited in this bank, or drawn from it, through Money › Cash & expenses.
  localHandovers()
    .filter((h) => h.to === `bank:${accountId}` || h.from === `bank:${accountId}`)
    .forEach((h) =>
      entries.push(
        h.to === `bank:${accountId}`
          ? { id: h.id, accountId, date: h.date, amount: h.amount, description: `Cash deposited by ${holderName(cashHolderFor(h.from))}` }
          : { id: h.id, accountId, date: h.date, amount: -h.amount, description: `Cash drawn for ${holderName(cashHolderFor(h.to))}` },
      ),
    );
  notStoredYet.bankExtras.filter((e) => e.accountId === accountId).forEach((e) => entries.push(e));

  entries.sort((a, b) => a.date.localeCompare(b.date));
  let balance = base.bankAccounts.find((a) => a.id === accountId)?.openingBalance ?? 0;
  return entries.map((e) => ({ ...e, balance: (balance += e.amount) }));
}

export async function getBankAccounts(scope: "business" | "personal" = "business") {
  await live();
  return base.bankAccounts
    .filter((a) => a.scope === scope)
    .map((a) => ({ ...a, balance: bankEntries(a.id).at(-1)?.balance ?? a.openingBalance }));
}

/** Business bank accounts formatted for pickers and filters, with firm name, account number, IFSC, and branch. */
export async function getBusinessBankOptions() {
  const [accounts, firms] = await Promise.all([getBankAccounts("business"), loadFirms()]);
  const firmById = new Map(firms.map((f) => [f.id, f.name]));
  return accounts.map((a) => ({
    id: a.id,
    bank: a.bank,
    name: a.name,
    accountNo: a.accountNo,
    ifsc: a.ifsc,
    branch: a.branch,
    firmName: a.firmId ? firmById.get(a.firmId) : undefined,
  }));
}

/** Adds one of the owner's personal bank accounts (Personal › Banks › Add bank), saved in the records. */
export async function addPersonalBankAccount(account: { bank: string; name: string; accountNo: string; ifsc?: string; branch?: string; openingBalance: number }) {
  return saving(() => {
    const saved = addLocalPersonalBank(account);
    base.loadBanks();
    return saved;
  });
}

/** Adds a business bank account (Money › Banks › Add bank) linked to a firm, saved in banks.json. */
export async function addBusinessBankAccount(account: {
  firmId: string;
  bank: string;
  name: string;
  accountNo: string;
  ifsc?: string;
  branch?: string;
  openingBalance: number;
}) {
  return saving(() => {
    const saved = addLocalBusinessBank(account);
    base.loadBanks();
    return saved;
  });
}

/** Updates a business or personal bank account in banks.json. */
export async function updateBusinessBankAccount(
  id: string,
  change: Partial<{ firmId: string; bank: string; name: string; accountNo: string; ifsc: string; branch: string; openingBalance: number }>,
) {
  return saving(() => {
    const updated = updateLocalBankAccount(id, change);
    if (!updated) return null;
    base.loadBanks();
    return updated;
  });
}

/** Removes a bank account from banks.json (when no receipts, payments, or expenses point to it). */
export async function deleteBusinessBankAccount(id: string) {
  return saving(() => {
    const inUse =
      localReceipts().some((r) => r.bankAccountId === id) ||
      localPayments().some((p) => p.bankAccountId === id) ||
      localExpenses().some((e) => e.paidFrom === id);
    if (inUse) throw new Error("This bank account is linked to existing transactions and cannot be deleted.");
    const ok = removeLocalBankAccount(id);
    if (ok) base.loadBanks();
    return ok;
  });
}

export async function getBankEntries(accountId: string) {
  await live();
  return bankEntries(accountId).reverse();
}

// ── Personal (owner only) ────────────────────────────────────────────────────

function monthOffset(iso: string, months: number, day: number) {
  const [y, m] = iso.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

/** The owner's chits, with what is paid and the next instalment. */
export async function getChits() {
  await live();
  const today = todayISO();
  return localChits().map((c) => {
    const recorded = c.payments ?? [];
    const paidMonths = c.paidMonths + recorded.length;
    const nextDue = paidMonths < c.months ? monthOffset(c.startDate, paidMonths, c.dueDay) : undefined;
    return {
      ...c,
      paidMonths,
      paid: (c.paidBefore ?? c.paidMonths * c.instalment) + recorded.reduce((s, p) => s + p.amount, 0),
      remainingMonths: c.months - paidMonths,
      nextDue,
      daysToDue: nextDue ? daysBetween(today, nextDue) : -1,
    };
  });
}

/** Personal › Chits › Add chit. */
export async function addChitRecord(chit: Omit<Chit, "id" | "original">): Promise<Chit> {
  const saved = { ...chit, id: `chit-${Date.now().toString(36)}` };
  await saving(() => saveLocalChit(saved));
  return saved;
}

/** Personal › Chits › Edit: saves changes to a chit (its instalments and lifting stay); null when it's gone. */
export async function editChitRecord(id: string, change: Omit<Chit, "id" | "original" | "payments" | "lifted">): Promise<{ saved: Chit; before: Chit } | null> {
  return saving(() => {
    const before = localChits().find((c) => c.id === id);
    if (!before) return null;
    const saved: Chit = { ...before, ...change, id };
    saveLocalChit(saved);
    return { saved, before };
  });
}

export async function deleteChit(id: string): Promise<boolean> {
  return saving(() => removeLocalChit(id));
}

/** Records the next instalment on a chit entered in the app; false when it isn't one. */
export async function recordChitPayment(id: string, payment: NonNullable<Chit["payments"]>[number]): Promise<boolean> {
  return saving(() => {
    const chit = localChits().find((c) => c.id === id);
    if (!chit) return false;
    saveLocalChit({ ...chit, payments: [...(chit.payments ?? []), payment] });
    return true;
  });
}

/** Records the month the chit was lifted and what was received; false when it isn't one entered in the app. */
export async function recordChitLifted(id: string, lifted: NonNullable<Chit["lifted"]>): Promise<boolean> {
  return saving(() => {
    const chit = localChits().find((c) => c.id === id);
    if (!chit) return false;
    saveLocalChit({ ...chit, lifted });
    return true;
  });
}

/** Rent received and paid, with what is due this month. */
export async function getRentals() {
  await live();
  const today = todayISO();
  const thisMonth = today.slice(0, 7);
  const day = Number(today.slice(8, 10));
  return localRentals().map((r) => {
    const status = r.paidThrough >= thisMonth ? ("paid" as const) : day > r.dueDay ? ("overdue" as const) : ("due" as const);
    const [py, pm] = r.paidThrough.split("-").map(Number);
    const [ty, tm] = thisMonth.split("-").map(Number);
    const monthsDue = Math.max(0, ty * 12 + tm - (py * 12 + pm));
    return { ...r, status, amountDue: monthsDue * r.monthlyRent };
  });
}

/** Personal › Rents › Add rent. */
export async function addRentalRecord(rental: Omit<Rental, "id" | "original">): Promise<Rental> {
  const saved = { ...rental, id: `rent-${Date.now().toString(36)}` };
  await saving(() => saveLocalRental(saved));
  return saved;
}

export async function deleteRental(id: string): Promise<boolean> {
  return saving(() => removeLocalRental(id));
}

/** Records the next month's rent on a rent entered in the app; false when it isn't one. */
export async function recordRentPayment(id: string, payment: NonNullable<Rental["payments"]>[number]): Promise<boolean> {
  return saving(() => {
    const rental = localRentals().find((r) => r.id === id);
    if (!rental) return false;
    saveLocalRental({ ...rental, paidThrough: payment.month, payments: [...(rental.payments ?? []), payment] });
    return true;
  });
}

export async function getPolicies() {
  await live();
  return readPolicies()
    .map((p) => ({ ...p, daysLeft: daysBetween(today, p.nextDue) }))
    .sort((a, b) => a.nextDue.localeCompare(b.nextDue));
}

/** Personal › Insurance: adds a policy (no id) or saves changes to one. */
export async function savePolicyRecord(policy: Omit<InsurancePolicy, "id"> & { id?: string }): Promise<InsurancePolicy | null> {
  await live();
  return saving(() => {
    const list = readPolicies();
    if (policy.id && !list.some((p) => p.id === policy.id)) return null;
    const saved: InsurancePolicy = { ...policy, id: policy.id ?? `policy-${Date.now().toString(36)}` };
    writePolicies(policy.id ? list.map((p) => (p.id === policy.id ? saved : p)) : [...list, saved]);
    return saved;
  });
}

export async function deletePolicyRecord(id: string): Promise<boolean> {
  await live();
  return saving(() => {
    const list = readPolicies();
    if (!list.some((p) => p.id === id)) return false;
    writePolicies(list.filter((p) => p.id !== id));
    return true;
  });
}


/** The owner's documents, newest first. Owner only. */
export async function getDocuments(): Promise<VaultDocument[]> {
  await live();
  if ((await getCurrentUser()).role !== "owner") return [];
  return [...localDocuments()].sort((a, b) => b.addedOn.localeCompare(a.addedOn) || b.id.localeCompare(a.id));
}

/** Adds a document (no id) or saves changes to one; returns the document as it was before (for its old file). Owner only. */
export async function saveDocumentRecord(doc: Omit<VaultDocument, "id" | "addedOn"> & { id?: string }): Promise<{ saved: VaultDocument; before?: VaultDocument } | null> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can change documents.");
  return saving(() => {
    const before = doc.id ? localDocuments().find((d) => d.id === doc.id) : undefined;
    if (doc.id && !before) return null;
    const saved: VaultDocument = { ...doc, id: before?.id ?? `doc-${Date.now().toString(36)}`, addedOn: before?.addedOn ?? today };
    saveLocalDocument(saved);
    return { saved, before };
  });
}

/** Deletes a document; returns it (for its file), or undefined when it was gone. Owner only. */
export async function deleteDocumentRecord(id: string): Promise<VaultDocument | undefined> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can delete documents.");
  return saving(() => {
    const doc = localDocuments().find((d) => d.id === id);
    if (!doc || !removeLocalDocument(id)) return undefined;
    return doc;
  });
}

// ── People: employees, tours, targets, salary ───────────────────────────────

const staffName = (id: string | undefined) => base.profiles.find((p) => p.id === id)?.fullName ?? "Office";

function loanBalance(loan: (typeof notStoredYet.loans)[number]) {
  return loan.amount - loan.repayments.reduce((s, r) => s + r.amount, 0);
}

/** Each person's designation ("Wholesale manager", "Owner"…), so any page can show it. */
export async function getDesignations(): Promise<Record<string, string>> {
  await live();
  return designationsNow();
}

function designationsNow(): Record<string, string> {
  const owner = base.profiles.find((p) => p.role === "owner");
  return {
    ...(owner ? { [owner.id]: ownerDesignation ?? "Owner" } : {}),
    ...adminDesignations(),
    ...Object.fromEntries(base.employees.map((e) => [e.profileId, e.designation])),
  };
}

/** Everyone who can sign in, with their designation, from one fetch of the records. Drivers sign in only if granted access. */
export async function getSignInPeople(): Promise<(Profile & { designation: string })[]> {
  const [, app] = await Promise.all([live(), loadAppName()]);
  const designations = designationsNow();
  return base.profiles
    .filter((p) => p.active && (p.role !== "driver" || (p.accessPaths?.length ?? 0) > 0) && isEmployeeSignInAllowed(p, app.employee.access))
    .map((p) => ({ ...p, designation: designations[p.id] ?? "" }));
}

export async function getEmployees() {
  await live();
  return base.employees.map((e) => {
    const profile = base.profiles.find((p) => p.id === e.profileId)!;
    // The vehicle they drive: the one the owner set them on (Vehicles and New sale read the same).
    const drives = base.vehicles.find((v) => v.driverId === e.profileId);
    const godownsCount = base.godowns.filter((g) => g.inCharge?.includes(e.profileId)).length;
    return {
      ...profile,
      ...e,
      vehicle: drives ? base.vehicleLabel(drives) : e.vehicle,
      vehicleId: drives?.id,
      godownsCount,
      partiesCount: base.parties.filter((p) => p.assignedTo === e.profileId).length,
      loanBalance: notStoredYet.loans.filter((l) => l.profileId === e.profileId).reduce((s, l) => s + loanBalance(l), 0),
    };
  });
}

export async function getEmployee(id: string) {
  await live();
  const profile = base.profiles.find((p) => p.id === id);
  if (!profile) return undefined;
  const existingEmp = (await getEmployees()).find((e) => e.id === id);
  const designations = designationsNow();
  const drives = base.vehicles.find((v) => v.driverId === id);

  const baseRecord = existingEmp ?? {
    ...profile,
    profileId: profile.id,
    designation: designations[profile.id] ?? "Admin",
    joinedOn: "",
    monthlySalary: 0,
    areas: [],
    vehicle: drives ? base.vehicleLabel(drives) : undefined,
    vehicleId: drives?.id,
    godownsCount: base.godowns.filter((g) => g.inCharge?.includes(profile.id)).length,
    partiesCount: base.parties.filter((p) => p.assignedTo === profile.id).length,
    loanBalance: 0,
  };

  const [allParties, cashSummary, allSales, allPurchases, allOrders, allReceipts, allExpenses, allProducts] = await Promise.all([
    getParties(),
    getCashSummary(),
    getSales(),
    getPurchases(),
    getOrders(),
    getReceipts(),
    getExpenses(),
    getProducts(),
  ]);

  const parties = allParties.filter((p) => p.assignedTo === id);
  const partyIds = new Set(parties.map((p) => p.id));
  const assignedGodowns = base.godowns.filter((g) => g.inCharge?.includes(id));
  const assignedGodownIds = new Set(assignedGodowns.map((g) => g.id));
  const godownName = (gid?: string) => base.godowns.find((g) => g.id === gid)?.name ?? "";
  const qtyTotal = (lines: SaleLine[]) =>
    lines.reduce((s, l) => s + (allProducts.find((p) => p.id === l.productId)?.unit === "bag" ? l.qty : 0), 0);

  // Driver trips: matched by explicit driverId on the sale, or (when unset) the assigned driver on the vehicle.
  const driverTrips = allSales
    .filter((s) => !s.sample && s.status !== "cancelled" && s.transportMode === "FOR" && (s.driverId ? s.driverId === id : resolveTripVehicle(s)?.driverId === id))
    .map((s) => ({
      saleId: s.id,
      billNo: s.billNo,
      date: s.billDate,
      partyName: s.partyName,
      destination: s.destination,
      vehicleNo: s.vehicleNo ?? resolveTripVehicle(s)?.number,
      bags: qtyTotal(s.lines),
      freight: s.transportCharge,
    }));

  // Godown sales & purchases at their assigned godowns (plus bills they entered).
  const godownSales = allSales
    .filter((s) => s.status !== "cancelled" && (assignedGodownIds.has(s.godownId ?? "") || (profile.role === "godown" && s.createdBy === id)))
    .map((s) => ({
      id: s.id,
      billNo: s.billNo,
      date: s.billDate,
      partyName: s.partyName,
      godownName: godownName(s.godownId),
      status: s.status,
      total: s.total,
      bags: qtyTotal(s.lines),
    }));

  const godownPurchases = allPurchases
    .filter((p) => assignedGodownIds.has(p.godownId ?? ""))
    .map((p) => ({
      id: p.id,
      purchaseNo: p.purchaseNo,
      date: p.invoiceDate,
      companyName: p.companyName,
      godownName: godownName(p.godownId),
      total: p.total,
    }));

  // Staff sales (created by them or for their assigned parties).
  const staffSales = allSales
    .filter((s) => s.status !== "cancelled" && (s.createdBy === id || partyIds.has(s.partyId)))
    .map((s) => ({
      id: s.id,
      billNo: s.billNo,
      date: s.billDate,
      partyName: s.partyName,
      status: s.status,
      total: s.total,
      createdByMe: s.createdBy === id,
    }));

  const staffReceipts = allReceipts
    .filter((r) => r.collectedBy === id)
    .map((r) => ({
      id: r.id,
      receiptNo: r.receiptNo,
      date: r.date,
      partyId: r.partyId,
      partyName: r.partyName,
      mode: r.mode,
      amount: r.amount,
    }));

  const staffOrders = allOrders
    .filter((o) => o.takenBy === id || (o.godownId && assignedGodownIds.has(o.godownId)))
    .map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      date: o.date,
      partyName: o.partyName,
      status: o.status,
      godownName: godownName(o.godownId),
    }));

  const staffExpenses = allExpenses
    .filter((e) => e.paidBy === id)
    .map((e) => ({
      id: e.id,
      expenseNo: e.expenseNo,
      date: e.date,
      headLabel: e.headLabel,
      description: e.description,
      amount: e.amount,
    }));

  const cashEntriesList = cashEntries(id);
  const month = today.slice(0, 7);
  const inMonthCash = cashEntriesList.filter((c) => c.date.startsWith(month));
  const cashClosing = cashSummary.find((c) => c.holder === id)?.closing ?? 0;

  return {
    ...baseRecord,
    editable: isEditableUser(id),
    assignedGodownIds: assignedGodowns.map((g) => g.id),
    parties,
    target: computeTargetFor(id, today),
    visits: (await getVisits()).filter((v) => v.profileId === id),
    loans: (await getLoans()).filter((l) => l.profileId === id),
    slips: notStoredYet.salarySlips.filter((s) => s.profileId === id),
    activity: {
      trips: driverTrips,
      cash: {
        closing: cashClosing,
        advances: inMonthCash.filter((c) => c.kind === "handover_in").reduce((s, c) => s + c.amount, 0),
        spent: -inMonthCash.filter((c) => c.kind === "expense").reduce((s, c) => s + c.amount, 0),
        returned: -inMonthCash.filter((c) => c.kind === "handover_out").reduce((s, c) => s + c.amount, 0),
        entries: [...cashEntriesList].reverse().slice(0, 12),
      },
      godowns: assignedGodowns,
      godownSales,
      godownPurchases,
      sales: staffSales,
      receipts: staffReceipts,
      orders: staffOrders,
      expenses: staffExpenses,
    },
  };
}

/** Builds every list made from people and vehicles again, so sales, People and Vehicles show a change at once. */
function rebuildPeopleAndFleet() {
  base.loadFleet();
  base.loadMasters();
  base.loadEmployees();
}

/**
 * The owner's changes to a user: name (shown everywhere; their records stay theirs), role, mobile number,
 * email, designation, vehicle (for drivers), godown assignments, and custom screen access.
 */
export async function updateStaffDetails(
  id: string,
  change: {
    name: string;
    role?: Role;
    mobile: string;
    email?: string;
    designation: string;
    vehicleId?: string;
    godownIds?: string[];
    accessPaths?: string[] | null;
  },
): Promise<{ ok: true } | { ok: false; problem: string }> {
  const person = (await getProfiles()).find((p) => p.id === id);
  if (!person || id === "u-owner") return { ok: false, problem: "That user cannot be edited here." };
  if (!isEditableUser(id)) return { ok: false, problem: "That person is not on the staff list." };
  const profiles = await getProfiles();
  if (change.mobile !== person.mobile && profiles.some((p) => p.id !== id && p.mobile === change.mobile)) {
    return { ok: false, problem: "Someone else already signs in with that mobile number." };
  }
  const email = change.email?.trim().toLowerCase();
  if (email && profiles.some((p) => p.id !== id && p.email?.toLowerCase() === email)) {
    return { ok: false, problem: "Someone else already uses that email address." };
  }
  const nextRole = change.role ?? person.role;
  return saving(() => {
    if (nextRole === "driver" && change.vehicleId !== undefined && !saveLocalDriverVehicle(id, change.vehicleId)) {
      return { ok: false as const, problem: "Choose one of our own vehicles." };
    }
    if (change.name !== person.fullName) saveLocalProfileEdit(id, { name: change.name });
    saveLocalUserDetails(id, {
      name: change.name,
      role: nextRole,
      mobile: change.mobile,
      email: change.email !== undefined ? (change.email.trim() || null) : undefined,
      designation: change.designation,
      godownIds: change.godownIds,
      accessPaths: change.accessPaths,
    });
    rebuildPeopleAndFleet();
    return { ok: true as const };
  });
}

/** Settings › Users & roles / People: adds a new staff member or admin (owner only). */
export async function addUser(input: {
  name: string;
  role: Role;
  designation: string;
  mobile: string;
  email?: string;
  godownIds?: string[];
  accessPaths?: string[];
}): Promise<{ ok: true; user: Profile } | { ok: false; problem: string }> {
  if ((await getCurrentUser()).role !== "owner") return { ok: false, problem: "Only the owner can add users." };
  const profiles = await getProfiles();
  if (profiles.some((p) => p.mobile === input.mobile)) {
    return { ok: false, problem: "Someone else already signs in with that mobile number." };
  }
  const email = input.email?.trim().toLowerCase();
  if (email && profiles.some((p) => p.email?.toLowerCase() === email)) {
    return { ok: false, problem: "Someone else already uses that email address." };
  }
  return saving(() => {
    const user = addLocalUser(input);
    rebuildPeopleAndFleet();
    return { ok: true as const, user };
  });
}

/** The owner's changes to one of the firm's own vehicles; returns its id afterwards (a new number can change it). */
export async function updateVehicleDetails(id: string, change: VehicleChange): Promise<{ ok: true; id: string } | { ok: false; problem: string }> {
  await live();
  if (change.driver && !(await getProfiles()).some((p) => p.id === change.driver && p.role === "driver")) return { ok: false, problem: "Choose one of the drivers." };
  return saving(() => {
    const newId = saveLocalVehicle(id, change);
    if (!newId) return { ok: false as const, problem: "Another vehicle already has that number, or this vehicle is no longer in the list." };
    rebuildPeopleAndFleet();
    return { ok: true as const, id: newId };
  });
}

export async function getVisits() {
  await live();
  return notStoredYet.visits
    .map((v) => ({ ...v, staffName: staffName(v.profileId), partyName: v.partyId ? partyName(v.partyId) : (v.prospect ?? "New party") }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function computeTargetFor(profileId: string, day: string) {
  const month = day.slice(0, 7);
  const daysInMonth = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const saved = localTargets().find((t) => t.profileId === profileId && t.month === month);
  const mine = new Set(base.parties.filter((p) => p.assignedTo === profileId).map((p) => p.id));
  const bills = localSales().filter(
    (s) => s.status === "saved" && s.billDate.startsWith(month) && (mine.size > 0 ? mine.has(s.partyId) : s.createdBy === profileId),
  );
  const collected = localReceipts()
    .filter((r) => r.date.startsWith(month) && (mine.size > 0 ? mine.has(r.partyId) : r.collectedBy === profileId))
    .reduce((s, r) => s + r.amount, 0);
  return {
    profileId,
    month,
    sales: saved?.sales ?? 0,
    collections: saved?.collections ?? 0,
    name: staffName(profileId),
    salesActual: bills.reduce((s, x) => s + x.total, 0),
    bagsActual: bills.flatMap((s) => s.lines).filter((l) => base.products.find((p) => p.id === l.productId)?.unit === "bag").reduce((s, l) => s + l.qty, 0),
    collectionsActual: collected,
    /** Share of the month gone, to judge whether progress is on track. */
    monthElapsed: Number(day.slice(8, 10)) / daysInMonth,
  };
}

/** Individual monthly sales & collections target for one person (works for every role and admin). */
export async function getPersonTarget(profileId: string) {
  await live();
  return computeTargetFor(profileId, today);
}

/** This month's sales & collections target (never drivers) for staff with field role, sub-dealer mapping, mapped parties, or saved targets. */
export async function getTargets() {
  await live();
  const month = today.slice(0, 7);
  const withParties = new Set(base.parties.flatMap((p) => (p.assignedTo ? [p.assignedTo] : [])));
  const withSavedTargets = new Set(localTargets().filter((t) => t.month === month).map((t) => t.profileId));
  const staffIds = base.profiles
    .filter((p) => p.role !== "driver")
    .filter((p) => p.role === "field" || withParties.has(p.id) || withSavedTargets.has(p.id) || Boolean(p.accessPaths?.includes("/people/mapping")))
    .map((p) => p.id);
  return staffIds.map((profileId) => computeTargetFor(profileId, today));
}

/** People › Targets: sets a staff member's sales & collections target for the current month, owner and office only. */
export async function setTarget(profileId: string, sales: number, collections: number): Promise<StaffTarget> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") throw new Error("Only the owner and the office can set targets.");
  await live();
  const month = today.slice(0, 7);
  return saving(() => saveLocalTarget({ profileId, month, sales, collections }));
}

// ── Attendance ───────────────────────────────────────────────────────────────

export type AttendanceRecord = {
  id: string;
  profileId: string;
  name: string;
  date: string;
  markedAt: string;
  verified: boolean;
  verifiedByName?: string;
  verifiedAt?: string;
  status: AttendanceStatus;
  via?: "sign-in" | "self" | "admin";
  note?: string;
};

export type { AttendanceStatus };

function toAttendanceRecord(a: StoredAttendance): AttendanceRecord {
  return {
    id: a.id,
    profileId: a.profileId,
    name: staffName(a.profileId),
    date: a.date,
    markedAt: a.markedAt,
    verified: Boolean(a.verified),
    verifiedByName: a.verifiedBy ? staffName(a.verifiedBy) : undefined,
    verifiedAt: a.verifiedAt,
    status: a.status ?? "present",
    via: a.via,
    note: a.note,
  };
}

/** Whether the signed-in person has marked today's attendance yet, and whether it's been verified. */
export async function getMyAttendanceToday(): Promise<AttendanceRecord | null> {
  await live();
  const me = await getCurrentUser();
  const entry = allAttendance().find((a) => a.profileId === me.id && a.date === today);
  return entry ? toAttendanceRecord(entry) : null;
}

/** The signed-in person's own attendance, newest first. */
export async function getMyAttendance(): Promise<AttendanceRecord[]> {
  await live();
  const me = await getCurrentUser();
  return allAttendance()
    .filter((a) => a.profileId === me.id)
    .map(toAttendanceRecord)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Owner only: every staff member's attendance, newest first, to verify. */
export async function getAllAttendance(): Promise<AttendanceRecord[]> {
  await live();
  return [...allAttendance()].map(toAttendanceRecord).sort((a, b) => b.date.localeCompare(a.date) || b.markedAt.localeCompare(a.markedAt));
}

/** Marks the signed-in person's own attendance for today; refuses a second mark the same day. */
export async function markMyAttendance(): Promise<{ ok: true } | { ok: false; problem: string }> {
  await live();
  const me = await getCurrentUser();
  if (allAttendance().some((a) => a.profileId === me.id && a.date === today)) {
    return { ok: false, problem: "You've already marked today's attendance." };
  }
  return saving(() => {
    addLocalAttendance({ id: `att-${Date.now().toString(36)}`, profileId: me.id, date: today, markedAt: new Date().toISOString(), via: "self" });
    return { ok: true as const };
  });
}

/**
 * Staff (everyone but the owner role) may not date a new order, sale or purchase before today: a reason to refuse,
 * or null. The owner and the other admins can still enter a past day.
 */
export async function backdatedProblem(date: string | undefined, what: string): Promise<string | null> {
  const me = await getCurrentUser();
  if (me.role === "owner") return null;
  await live();
  return typeof date === "string" && date < today ? `Only an admin can enter a ${what} on a past date. Use today's date.` : null;
}

/**
 * Signing in marks the day: the first sign-in of the day records the person present at that time, waiting for an admin
 * to authorise it on the Attendance calendar. Never throws, so it can never stop a sign-in.
 */
export async function markAttendanceOnSignIn(profileId: string): Promise<void> {
  try {
    await live();
    if (allAttendance().some((a) => a.profileId === profileId && a.date === today)) return;
    await saving(() => {
      addLocalAttendance({ id: `att-${Date.now().toString(36)}`, profileId, date: today, markedAt: new Date().toISOString(), via: "sign-in" });
    });
  } catch {
    // Attendance is a convenience here; the sign-in itself goes on.
  }
}

/**
 * The people whose attendance is kept: every staff member but the owner, our own drivers among them (they drive the
 * commercial FOR vehicles). Rented vehicles' drivers are a separate list, not staff, so they are never here. A driver
 * comes with their fixed vehicle when one is set.
 */
export async function getAttendanceStaff(): Promise<{ id: string; name: string; role: Role; vehicleNo?: string }[]> {
  await live();
  const vehicleOf = (id: string) => base.vehicles.find((v) => v.category !== "rented" && v.driverId === id);
  return base.profiles.filter((p) => p.active && p.role !== "owner").map((p) => ({ id: p.id, name: p.fullName, role: p.role, vehicleNo: vehicleOf(p.id)?.number }));
}

/**
 * Admin only: sets one person's day (present, half day, leave or absent, with a note), authorised at once. Creates the
 * day when they never marked it.
 */
export async function setAttendance(input: { profileId: string; date: string; status: AttendanceStatus; note?: string }): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: "Only an admin can change attendance." };
  await live();
  if (!base.profiles.some((p) => p.id === input.profileId)) return { ok: false, problem: "That person is no longer on the staff list." };
  if (input.date > today) return { ok: false, problem: "That day hasn't come yet." };
  return saving(() => {
    const now = new Date().toISOString();
    const old = allAttendance().find((a) => a.profileId === input.profileId && a.date === input.date);
    saveLocalAttendance({
      ...(old ?? { id: `att-${Date.now().toString(36)}-${input.profileId}`, profileId: input.profileId, date: input.date, markedAt: now, via: "admin" as const }),
      status: input.status,
      note: input.note || undefined,
      verified: true,
      verifiedBy: me.id,
      verifiedAt: now,
    });
    return { ok: true as const };
  });
}

/** Admin only: clears one person's day (as if nothing was marked). */
export async function clearAttendance(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: "Only an admin can change attendance." };
  return saving(() => (removeLocalAttendance(id) ? { ok: true as const } : { ok: false as const, problem: "That entry is no longer there." }));
}

/** Admin only: authorises every entry of one day still waiting. */
export async function verifyAttendanceDay(date: string): Promise<{ ok: true; count: number } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: "Only an admin can authorise attendance." };
  return saving(() => {
    const waiting = allAttendance().filter((a) => a.date === date && !a.verified);
    for (const a of waiting) verifyLocalAttendance(a.id, me.id);
    return { ok: true as const, count: waiting.length };
  });
}

/** Owner only: verifies one person's attendance entry. */
export async function verifyAttendance(id: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: "Only an admin can verify attendance." };
  return saving(() => (verifyLocalAttendance(id, me.id) ? { ok: true as const } : { ok: false as const, problem: "Already verified, or it's gone." }));
}

// ── Daily activity (Personal › Daily activity): the owner's own tasks for the day ─────────────────────────────────

export type DailyTask = { id: string; profileId: string; text: string; date: string; at: string; done: boolean; doneAt?: string };

function toDailyTask(t: StoredDailyTask): DailyTask {
  return { id: t.id, profileId: t.profileId, text: t.text, date: t.date, at: t.at, done: Boolean(t.done), doneAt: t.doneAt };
}

/** The signed-in person's own daily tasks, newest first. */
export async function getMyDailyTasks(): Promise<DailyTask[]> {
  await live();
  const me = await getCurrentUser();
  return dailyTasksOf(me.id)
    .map(toDailyTask)
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
}

/** The signed-in person's open tasks for today, for the Home dashboard. */
export async function getMyOpenTasksToday(): Promise<DailyTask[]> {
  const mine = await getMyDailyTasks();
  return mine.filter((t) => t.date === today && !t.done);
}

/** Owner only: adds one of their own tasks for today. */
export async function addDailyTask(profileId: string, text: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, problem: "Only the owner has a daily activity list." };
  const clean = text.trim();
  if (!clean) return { ok: false, problem: "Write the task first." };
  await live();
  return saving(() => {
    addLocalDailyTask({ id: `task-${Date.now().toString(36)}`, profileId, assignedBy: me.id, text: clean, date: today, at: new Date().toISOString() });
    return { ok: true as const };
  });
}

/** Ticks one of the signed-in person's own tasks off (or back on). */
export async function setMyDailyTaskDone(id: string, done: boolean): Promise<boolean> {
  const me = await getCurrentUser();
  return saving(() => setLocalDailyTaskDone(me.id, id, done));
}

/** Owner only: removes one of their own tasks. */
export async function removeDailyTask(id: string): Promise<boolean> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return false;
  return saving(() => removeLocalDailyTask(id));
}

export async function getLoans() {
  await live();
  return notStoredYet.loans.map((l) => ({ ...l, name: staffName(l.profileId), balance: loanBalance(l) }));
}

export async function getSalarySheet(month: string) {
  await live();
  return notStoredYet.salarySlips
    .filter((s) => s.month === month)
    .map((s) => ({ ...s, name: staffName(s.profileId), role: base.profiles.find((p) => p.id === s.profileId)!.role }));
}

// ── Orders and deliveries ────────────────────────────────────────────────────

/** Orders; a godown's in-charges only get the orders loaded from their godowns. */
export async function getOrders() {
  await live();
  const visible = await visibleGodowns();
  const allOrders = localOrders();
  return allOrders
    .filter((o) => canSee(visible, o.godownId))
    .map((o) => {
      const bills = o.saleIds.map((id) => localSales().find((s) => s.id === id)).filter((s): s is Sale => Boolean(s));
      const dispatchedQty = (productId: string) => bills.flatMap((b) => b.lines).filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0);
      return {
        ...o,
        partyName: partyName(o.partyId),
        // A customer's own order shows their name; a staff order the staff member who placed it.
        takenByName: o.source === "customer" ? `${partyName(o.partyId)} (customer)` : staffName(o.takenBy),
        bills: bills.map((b) => ({ id: b.id, billNo: b.billNo, date: b.billDate, total: b.total })),
        lines: o.lines.map((l) => ({ ...l, dispatched: dispatchedQty(l.productId) })),
      };
    });
}

export async function addOrder(input: Omit<Order, "id" | "orderNo">): Promise<Order> {
  return saving(() => {
    const existing = localOrders();
    const orderNo = existing.reduce((max, o) => Math.max(max, o.orderNo), 0) + 1;
    const id = `ord-${Date.now()}`;
    const order: Order = {
      ...input,
      id,
      orderNo,
    };
    saveLocalOrder(order);
    return order;
  });
}

/** Changes an order's details; it keeps its id, number and status (and what has been sent against it). */
export async function updateOrder(id: string, input: Omit<Order, "id" | "orderNo" | "status">, by: { admin: boolean } = { admin: false }): Promise<Order> {
  return saving(() => {
    const old = localOrders().find((o) => o.id === id);
    if (!old) throw new Error("This order is no longer there. Reload the page.");
    // Once approved, an order changes only by an admin, so nobody can alter what was approved.
    if (!by.admin && old.status !== "new") throw new Error("This order is approved; only an admin can change it now.");
    // Only the form's fields change; its number, date, who took it, its bills and status stay.
    const { partyId, deliverBy, destination, godownId, lines, remarks, charges } = input;
    return saveLocalOrder({ ...old, partyId, deliverBy, destination, godownId, lines: lines.map((l) => ({ productId: l.productId, qty: l.qty })), remarks, charges: charges?.length ? charges : undefined });
  });
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
  return saving(() => {
    const all = localOrders();
    const found = all.find((o) => o.id === id);
    if (!found) throw new Error("Order not found");
    const updated: Order = { ...found, status };
    saveLocalOrder(updated);
    if ((status === "cancelled") !== (found.status === "cancelled")) settleOrderPoints(updated, status !== "cancelled");
    return updated;
  });
}

/**
 * Keeps the points an order earned in step with it: a cancelled or deleted order's points are taken back with an
 * entry of their own, and given again if the order is brought back. Only entries tied to the order count.
 */
function settleOrderPoints(order: Order, active: boolean) {
  const mine = localLoyaltyEntries().filter((e) => e.orderId === order.id);
  if (mine.length === 0) return;
  const earned = mine.filter((e) => e.points > 0 && !e.reason.startsWith(`Order #${order.orderNo} back on`)).reduce((s, e) => s + e.points, 0);
  const now = mine.reduce((s, e) => s + e.points, 0);
  const diff = (active ? earned : 0) - now;
  if (diff === 0) return;
  addLocalLoyaltyEntry({
    id: `loy-${Date.now().toString(36)}-r`,
    partyId: order.partyId,
    points: diff,
    reason: diff < 0 ? `Order #${order.orderNo} cancelled: points taken back` : `Order #${order.orderNo} back on: points given again`,
    at: new Date().toISOString(),
    orderId: order.id,
  });
}

/** Admin/employee updates offline payment status independently of order fulfilment status. */
export async function updateOrderPaymentStatus(
  id: string,
  input: { paymentStatus: OrderPaymentStatus; paidAmount?: number; paymentRef?: string },
): Promise<Order> {
  return saving(() => {
    const all = localOrders();
    const found = all.find((o) => o.id === id);
    if (!found) throw new Error("Order not found");
    const updated: Order = {
      ...found,
      paymentStatus: input.paymentStatus,
      paidAmount: input.paidAmount !== undefined ? Math.max(0, input.paidAmount) : found.paidAmount,
      paymentRef: input.paymentRef?.trim() || undefined,
      paymentUpdatedAt: new Date().toISOString(),
    };
    saveLocalOrder(updated);
    return updated;
  });
}

/** Deletes an order (owner only); the bills sent against it stay. */
export async function deleteOrder(id: string) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false as const, problem: "Only the owner can delete orders." };
  return saving(() => {
    const order = localOrders().find((o) => o.id === id);
    if (!order || !removeLocalOrder(id)) return { ok: false as const, problem: "This order is no longer there. Reload the page." };
    settleOrderPoints(order, false);
    return { ok: true as const };
  });
}

// ── Customer portal banners (Settings › Customer banners) ───────────────────────

export type { Banner };

/** The banners, newest first; `shown` keeps only the ones switched on (what customers see). */
export async function getBanners({ shown = false }: { shown?: boolean } = {}): Promise<Banner[]> {
  await live();
  return localBanners().filter((b) => !shown || b.active);
}

/** Adds a banner (admins only); the caller has checked the picture, title and link. */
export async function addBanner(input: { image: string; title?: string; link?: string }) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false as const, problem: "Only an admin can add banners." };
  return saving(() => {
    saveLocalBanner({ id: `ban-${Date.now().toString(36)}`, image: input.image, title: input.title, link: input.link, active: true, createdAt: today });
    return { ok: true as const };
  });
}

/** Shows or hides a banner on the portal (admins only). */
export async function setBannerShown(id: string, active: boolean) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false as const, problem: "Only an admin can change banners." };
  return saving(() => {
    const b = localBanners().find((x) => x.id === id);
    if (!b) return { ok: false as const, problem: "This banner is no longer there. Reload the page." };
    saveLocalBanner({ ...b, active });
    return { ok: true as const };
  });
}

/** Changes a banner's title, link or picture (admins only); the caller has checked them. */
export async function updateBanner(id: string, input: { image?: string; title?: string; link?: string }) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false as const, problem: "Only an admin can change banners." };
  return saving(() => {
    const b = localBanners().find((x) => x.id === id);
    if (!b) return { ok: false as const, problem: "This banner is no longer there. Reload the page." };
    saveLocalBanner({ ...b, image: input.image ?? b.image, title: input.title, link: input.link });
    return { ok: true as const };
  });
}

/** Deletes a banner (admins only). */
export async function deleteBanner(id: string) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false as const, problem: "Only an admin can delete banners." };
  return saving(() => (removeLocalBanner(id) ? { ok: true as const } : { ok: false as const, problem: "This banner is no longer there. Reload the page." }));
}

/** A customer's own orders in the portal, newest first, with prices, totals, fulfilment and separate payment status. */
export async function getCustomerOrders(partyId: string) {
  await live();
  const godownName = (id?: string) => base.godowns.find((g) => g.id === id)?.name ?? "Our godown";
  const productOf = (id: string) => base.products.find((x) => x.id === id);
  return localOrders()
    .filter((o) => o.partyId === partyId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.orderNo - a.orderNo)
    .map((o) => {
      const bills = o.saleIds.map((id) => localSales().find((s) => s.id === id)).filter((s): s is Sale => Boolean(s));
      const lines = o.lines.map((l) => {
        const p = productOf(l.productId);
        const sent = bills.flatMap((b) => b.lines).filter((x) => x.productId === l.productId).reduce((s, x) => s + x.qty, 0);
        const rate = l.rate ?? p?.price;
        const amount = l.amount ?? (rate ? Math.round(rate * l.qty * 100) / 100 : undefined);
        return { productId: l.productId, name: p?.name ?? "Item", unit: p?.unit ?? "bag", qty: l.qty, rate, amount, sent };
      });
      const computedTotal = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
      const totalAmount = o.totalAmount ?? (computedTotal > 0 ? Math.round(computedTotal * 100) / 100 : undefined);
      return {
        id: o.id,
        orderNo: o.orderNo,
        date: o.date,
        status: o.status,
        paymentStatus: o.paymentStatus ?? ("unpaid" as OrderPaymentStatus),
        paidAmount: o.paidAmount,
        paymentRef: o.paymentRef,
        paymentUpdatedAt: o.paymentUpdatedAt,
        fulfilment: o.fulfilment ?? ("delivery" as const),
        contactName: o.contactName,
        contactMobile: o.contactMobile,
        deliverBy: o.deliverBy,
        destination: o.destination,
        remarks: o.remarks,
        offer: o.offer,
        totalAmount,
        lines,
        bills: bills
          .filter((b) => b.status === "saved")
          .map((b) => ({
            id: b.id,
            billNo: String(b.billNo ?? ""),
            date: b.billDate,
            from: godownName(b.godownId),
            amount: b.total,
            items: b.lines.map((bl) => {
              const p = productOf(bl.productId);
              return { name: p?.name ?? "Item", qty: bl.qty, unit: p?.unit ?? "bag" };
            }),
          })),
      };
    });
}

export type CustomerOrderInput = {
  lines: { productId: string; qty: number }[];
  fulfilment?: "delivery" | "collection";
  contactName?: string;
  contactMobile?: string;
  deliverBy?: string;
  destination?: string;
  remarks?: string;
  /** A customer app offer the customer chose; kept only when it fits the order. */
  offerId?: string;
};

export async function addCustomerOrder(partyId: string, input: CustomerOrderInput): Promise<Order> {
  await live();
  return saving(() => {
    const orderNo = localOrders().reduce((max, o) => Math.max(max, o.orderNo), 0) + 1;
    const party = base.parties.find((p) => p.id === partyId);
    const lines = input.lines.map((l) => {
      const product = base.products.find((p) => p.id === l.productId);
      const rate = product?.price;
      const amount = rate ? Math.round(rate * l.qty * 100) / 100 : undefined;
      return { productId: l.productId, qty: l.qty, ...(rate ? { rate, amount } : {}) };
    });
    const total = lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
    const totalAmount = total > 0 ? Math.round(total * 100) / 100 : undefined;

    const order: Order = {
      id: `ord-${Date.now()}`,
      orderNo,
      partyId,
      date: today,
      source: "customer",
      takenBy: partyId,
      fulfilment: input.fulfilment === "collection" ? "collection" : "delivery",
      contactName: input.contactName || party?.name,
      contactMobile: input.contactMobile || party?.mobile,
      deliverBy: input.deliverBy || undefined,
      destination: input.destination || undefined,
      lines,
      totalAmount,
      saleIds: [],
      status: "new",
      paymentStatus: "unpaid",
      remarks: input.remarks || undefined,
    };
    const offer = input.offerId && party ? localOffers().find((o) => o.id === input.offerId) : undefined;
    if (offer && party && !offerProblem(offer, party, lines)) order.offer = { id: offer.id, title: offer.title, text: offerText(offer) };
    saveLocalOrder(order);
    const at = new Date().toISOString();
    const earned = orderPoints(totalAmount ?? 0);
    if (earned > 0) addLocalLoyaltyEntry({ id: `loy-${Date.now().toString(36)}`, partyId, points: earned, reason: `Order #${orderNo} placed on the customer app`, at, orderId: order.id });
    if (order.offer && offer?.kind === "points" && offer.value && offer.value > 0) {
      addLocalLoyaltyEntry({ id: `loy-${Date.now().toString(36)}-o`, partyId, points: Math.round(offer.value), reason: `Offer: ${offer.title} (order #${orderNo})`, at, orderId: order.id });
    }
    return order;
  });
}

/** A customer's loyalty points balance: earned on the customer app, given or taken away by the owner. */
export async function getLoyaltyBalance(partyId: string): Promise<number> {
  await live();
  return loyaltyEntriesOf(partyId).reduce((s, e) => s + e.points, 0);
}

// ── Loyalty settings, the owner's changes, and customer app offers ──────────────────────────────────────────────

/** Points an order of this value earns under the owner's settings (none while points are switched off). */
function orderPoints(total: number): number {
  const s = localLoyaltySettings();
  if (!s.enabled) return 0;
  const byValue = s.perAmount && total > 0 ? Math.floor(total / s.perAmount.every) * s.perAmount.points : 0;
  return Math.max(0, Math.round(s.pointsPerOrder + byValue));
}

const ownerOnlyLoyalty = { ok: false as const, problem: "Only an admin can change loyalty points and offers." };

export async function getLoyaltySettings(): Promise<LoyaltySettings> {
  await live();
  return localLoyaltySettings();
}

/** Saves how points are earned and what they are worth (admins only); the caller has checked the numbers. */
export async function saveLoyaltySettings(input: LoyaltySettings) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return ownerOnlyLoyalty;
  return saving(() => {
    saveLocalLoyaltySettings(input);
    return { ok: true as const };
  });
}

/** A customer's loyalty history: what earned or used each change of points. */
export async function getLoyaltyHistory(partyId: string, limit = 10): Promise<StoredLoyaltyEntry[]> {
  await live();
  return loyaltyEntriesOf(partyId).slice(0, limit);
}

export type LoyaltyRow = StoredLoyaltyEntry & { partyName: string; partyPlace?: string };

/** Every change of points, newest first, with the customer's name. */
export async function getLoyaltyEntries(limit = 100): Promise<LoyaltyRow[]> {
  await live();
  return localLoyaltyEntries()
    .slice(0, limit)
    .map((e) => {
      const p = base.parties.find((x) => x.id === e.partyId);
      return { ...e, partyName: p?.name ?? "Customer no longer listed", partyPlace: p?.place };
    });
}

export type LoyaltyBalance = { partyId: string; name: string; place?: string; kind: string; points: number };

/** Each customer who has points (or owes some back), most points first. */
export async function getLoyaltyBalances(): Promise<LoyaltyBalance[]> {
  await live();
  const totals = new Map<string, number>();
  for (const e of localLoyaltyEntries()) totals.set(e.partyId, (totals.get(e.partyId) ?? 0) + e.points);
  return [...totals]
    .filter(([, points]) => points !== 0)
    .map(([partyId, points]) => {
      const p = base.parties.find((x) => x.id === partyId);
      return { partyId, name: p?.name ?? "Customer no longer listed", place: p?.place, kind: p?.kind ?? "customer", points };
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

/** Takes one change of points off a customer's history (admins only). */
export async function deleteLoyaltyEntry(id: string) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return ownerOnlyLoyalty;
  return saving(() => (removeLocalLoyaltyEntry(id) ? { ok: true as const } : { ok: false as const, problem: "This entry is no longer there. Reload the page." }));
}

/** Orders (not cancelled) that used the offer, in all and by one customer. */
function offerUses(offerId: string, partyId?: string): number {
  return localOrders().filter((o) => o.offer?.id === offerId && o.status !== "cancelled" && (!partyId || o.partyId === partyId)).length;
}

/** Why this customer can't use the offer on this order, or null when they can. */
function offerProblem(o: Offer, party: Party, lines: OfferLine[]): string | null {
  const status = offerStatus(o, todayISO(), offerUses(o.id));
  if (status !== "running") return status === "used_up" ? "This offer has been used up." : "This offer is not running now.";
  if (!offerIsFor(o, party)) return "This offer is not for your account.";
  if (o.perCustomer && offerUses(o.id, party.id) >= o.perCustomer) return "You have already used this offer.";
  return offerShortBy(o, lines);
}

const offerIsFor = (o: Offer, party: Pick<Party, "id" | "kind">) =>
  o.partyIds && o.partyIds.length > 0 ? o.partyIds.includes(party.id) : !o.kinds || o.kinds.length === 0 || o.kinds.includes(party.kind);

export type OfferRow = Offer & { used: number; status: OfferStatus; text: string; conditions: string[] };

/** The chosen products in words ("all Cement", "Ramco, all types", "UltraTech PPC"), against the products in use. */
const productNameOf = (ids: string[]) =>
  productsSummary(
    ids,
    base.products.filter((p) => p.active || ids.includes(p.id)).map((p) => ({ ...p, categoryLabel: categoryLabel(p.category) })),
  );

/** Every offer for the owner's list: what it gives, its conditions, how many times it was used, and whether it is running. */
export async function getOffers(): Promise<OfferRow[]> {
  await live();
  const day = todayISO();
  return localOffers().map((o) => {
    const used = offerUses(o.id);
    return { ...o, used, status: offerStatus(o, day, used), text: offerText(o), conditions: offerConditions(o, productNameOf) };
  });
}

export async function getOffer(id: string): Promise<Offer | undefined> {
  await live();
  return localOffers().find((o) => o.id === id);
}

export type OfferInput = Omit<Offer, "id" | "createdAt">;

/** Adds an offer, or changes one with `id` (admins only); the caller has checked the input. */
export async function saveOffer(input: OfferInput, id?: string) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return ownerOnlyLoyalty;
  await live();
  const old = id ? localOffers().find((o) => o.id === id) : undefined;
  if (id && !old) return { ok: false as const, problem: "This offer is no longer there. Reload the page." };
  return saving(() => {
    const offer = saveLocalOffer({ ...input, id: old?.id ?? `off-${Date.now().toString(36)}`, createdAt: old?.createdAt ?? todayISO() });
    return { ok: true as const, id: offer.id };
  });
}

export async function setOfferShown(id: string, shown: boolean) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return ownerOnlyLoyalty;
  await live();
  const o = localOffers().find((x) => x.id === id);
  if (!o) return { ok: false as const, problem: "This offer is no longer there. Reload the page." };
  return saving(() => {
    saveLocalOffer({ ...o, shown });
    return { ok: true as const };
  });
}

/** Deletes an offer (admins only); orders that used it keep its name. */
export async function deleteOffer(id: string) {
  const me = await getCurrentUser();
  if (me.role !== "owner") return ownerOnlyLoyalty;
  return saving(() => (removeLocalOffer(id) ? { ok: true as const } : { ok: false as const, problem: "This offer is no longer there. Reload the page." }));
}

/** An offer as the customer app shows it. */
export type PortalOffer = {
  id: string;
  title: string;
  details?: string;
  kind: OfferKind;
  text: string;
  conditions: string[];
  to: string;
  productIds?: string[];
  minQty?: number;
  minValue?: number;
  /** How many more orders this customer can use it on, when it is limited. */
  usesLeft?: number;
};

/**
 * The offers running today that the customer can still use. Without a customer (signed out), only the offers for
 * everyone; with `all` (the owner's preview), every running offer.
 */
export async function getCustomerOffers(partyId?: string, { all = false }: { all?: boolean } = {}): Promise<PortalOffer[]> {
  await live();
  const day = todayISO();
  const party = partyId ? base.parties.find((p) => p.id === partyId) : undefined;
  return localOffers().flatMap((o) => {
    const used = offerUses(o.id);
    if (offerStatus(o, day, used) !== "running") return [];
    if (!all) {
      if (party ? !offerIsFor(o, party) : Boolean(o.partyIds?.length || o.kinds?.length)) return [];
    }
    const left = [o.maxUses ? o.maxUses - used : Infinity, o.perCustomer && party ? o.perCustomer - offerUses(o.id, party.id) : Infinity];
    const usesLeft = Math.min(...left);
    if (usesLeft <= 0) return [];
    return [
      {
        id: o.id,
        title: o.title,
        details: o.details,
        kind: o.kind,
        text: offerText(o),
        conditions: offerConditions(o, productNameOf),
        to: o.to,
        productIds: o.productIds,
        minQty: o.minQty,
        minValue: o.minValue,
        usesLeft: Number.isFinite(usesLeft) ? usesLeft : undefined,
      },
    ];
  });
}

/** Why the customer can't use this offer on these items (priced from the catalogue), or null when they can. */
export async function checkOrderOffer(partyId: string, offerId: string, lines: { productId: string; qty: number }[]): Promise<string | null> {
  await live();
  const party = base.parties.find((p) => p.id === partyId);
  const offer = localOffers().find((o) => o.id === offerId);
  if (!party || !offer) return "This offer is no longer there.";
  const priced = lines.map((l) => {
    const rate = base.products.find((p) => p.id === l.productId)?.price;
    return { ...l, amount: rate ? rate * l.qty : undefined };
  });
  return offerProblem(offer, party, priced);
}

export async function getOrder(id: string) {
  await live();
  return (await getOrders()).find((o) => o.id === id);
}

// ── Leads ────────────────────────────────────────────────────────────────────

/** Every lead, newest first; the staff member's own when they aren't the owner or office. */
export async function getLeads() {
  await live();
  const user = await getCurrentUser();
  const mine = user.role === "owner" || user.role === "office" ? localLeads() : localLeads().filter((l) => l.loggedBy === user.id);
  return mine.map((l) => ({ ...l, loggedByName: staffName(l.loggedBy) }));
}

export async function getLead(id: string) {
  return (await getLeads()).find((l) => l.id === id);
}

export type AddLeadInput = { name: string; place?: string; mobile?: string; kind?: string; notes?: string; photo?: string; lat: number; lng: number; interests?: string[]; items?: { productId: string; qty: number }[] };

/** Leads › New lead: a staff member's find from the field, saved straight away for the owner to review. */
export async function addLead(input: AddLeadInput): Promise<Lead> {
  const user = await getCurrentUser();
  return saving(() => {
    const lead: Lead = { id: `lead-${Date.now().toString(36)}`, date: today, status: "open", loggedBy: user.id, ...input };
    return saveLocalLead(lead);
  });
}

/** Leads › Convert: turns a reviewed lead into a real party, the owner and office only. */
export async function convertLead(id: string, input: Omit<Party, "id" | "original">): Promise<{ ok: true; partyId: string } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can convert leads." };
  const lead = localLeads().find((l) => l.id === id);
  if (!lead) return { ok: false, problem: "This lead is no longer there. Reload the page." };
  if (lead.status === "converted") return { ok: false, problem: "This lead is already converted." };
  return saving(() => {
    const party: Party = { ...input, id: `c-${Date.now().toString(36)}` };
    addLocalCustomer(base.parties, party);
    saveLocalLead({ ...lead, status: "converted", convertedPartyId: party.id });
    return { ok: true, partyId: party.id };
  });
}

/** Leads › Delete: drops a lead that went nowhere, the owner and office only. */
export async function removeLead(id: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return false;
  return saving(() => removeLocalLead(id));
}

export async function getDeliveries() {
  await live();
  return notStoredYet.deliveries.flatMap((d) => {
    const sale = localSales().find((s) => s.id === d.saleId);
    if (!sale) return [];
    return [{
      ...d,
      billNo: sale.billNo,
      partyName: partyName(sale.partyId),
      destination: sale.destination,
      lines: sale.lines,
      driverName: staffName(d.driverId),
    }];
  });
}

// ── Role home screens ────────────────────────────────────────────────────────

/** Sales and collection staff: today's visits, parties to collect from, cash in hand, target progress. */
export async function getFieldHome(profileId: string) {
  await live();
  const [visits, ageing, cash, targets, orders] = await Promise.all([getVisits(), getAgeingReport(), getCashSummary(), getTargets(), getOrders()]);
  const myParties = new Set(base.parties.filter((p) => p.assignedTo === profileId).map((p) => p.id));
  return {
    name: staffName(profileId),
    visits: visits.filter((v) => v.profileId === profileId && v.date === today),
    toCollect: ageing.filter((r) => myParties.has(r.id)).sort((a, b) => b.overdue - a.overdue),
    cash: cash.find((c) => c.holder === profileId),
    target: targets.find((t) => t.profileId === profileId),
    orders: orders.filter((o) => o.takenBy === profileId && (o.status === "new" || o.status === "confirmed")),
  };
}

/** Godown in-charge: stock on hand, today's company lorries (already in stock), bills to load and orders waiting. */
export async function getGodownHome() {
  await live();
  const [balances, products, godowns, orders, visible] = await Promise.all([getStockBalances(), getProducts(), getMyGodowns(), getOrders(), visibleGodowns()]);
  return {
    stock: godowns.map((g) => ({
      ...g,
      items: balances.filter((b) => b.godownId === g.id).map((b) => ({ ...b, product: products.find((p) => p.id === b.productId)! })),
    })),
    lorriesToday: localPurchases()
      .filter((p) => p.receivedDate === today && !p.onLorry && p.status !== "pending_approval" && canSee(visible, p.godownId))
      .map((p) => ({ ...p, companyName: partyName(p.companyId), godownName: godowns.find((g) => g.id === p.godownId)?.name })),
    toLoad: localSales()
      .filter((s) => s.billDate === today && s.status === "saved" && s.source === "godown" && canSee(visible, s.godownId))
      .map((s) => ({
        id: s.id,
        billNo: s.billNo,
        partyName: partyName(s.partyId),
        lines: s.lines,
        godownName: godowns.find((g) => g.id === s.godownId)?.name,
        transportMode: s.transportMode,
      })),
    pendingOrders: orders.filter((o) => o.status === "confirmed" || o.status === "processing" || o.status === "partly_dispatched"),
  };
}

// ── Stock movement: transfers, lorry stock, suspense loads ──────────────────

const godownName = (id: string) => base.godowns.find((g) => g.id === id)?.name ?? id;

// Stock › Transfers. Self transfers (between our godowns) and carry forwards (to someone else, no money) each keep their stock
// movements under their own id prefix, so an edit swaps them and a delete takes them away.

/** Who may record a transfer or mark one received: the owner, the office and godown staff (from godowns they can see). */
const movesStock = (role: Role) => role === "owner" || role === "office" || role === "godown";

/** Swaps every stock movement whose id starts with `prefix` for `next`, in one save. */
function replaceMovements(prefix: string, next: StockMovement[]) {
  updateLocalStockMovements((movements) => {
    const kept = movements.filter((m) => !m.id.startsWith(prefix));
    movements.length = 0;
    movements.push(...kept, ...next);
  });
}

const transferPrefix = (id: string) => `sm-tr-${id}-`;
const stockOutPrefix = (id: string) => `sm-so-${id}-`;

/** A self transfer's movements: out of `from` on its date, and into `to` once received. */
function transferMovements(t: StockTransfer): StockMovement[] {
  const out = t.lines.map((l, i) => ({
    id: `${transferPrefix(t.id)}out-${i}`,
    date: t.date,
    godownId: t.from,
    productId: l.productId,
    qty: -Math.abs(l.qty),
    kind: "transfer" as const,
    ref: `Transfer #${t.transferNo} to ${godownName(t.to)}`,
  }));
  const into =
    t.status === "received"
      ? t.lines.map((l, i) => ({
          id: `${transferPrefix(t.id)}in-${i}`,
          date: t.receivedOn ?? t.date,
          godownId: t.to,
          productId: l.productId,
          qty: Math.abs(l.qty),
          kind: "transfer" as const,
          ref: `Transfer #${t.transferNo} from ${godownName(t.from)}`,
        }))
      : [];
  return [...out, ...into];
}

/** A carry forward's movements: out of the godown for good. */
function stockOutMovements(o: StockOut): StockMovement[] {
  return o.lines.map((l, i) => ({
    id: `${stockOutPrefix(o.id)}${i}`,
    date: o.date,
    godownId: o.godownId,
    productId: l.productId,
    qty: -Math.abs(l.qty),
    kind: "transfer" as const,
    ref: `Carry forward #${o.outNo} to ${o.toName}`,
  }));
}

export type TransferView = StockTransfer & { fromName: string; toName: string };

/** Self transfers the signed-in person can see (from or to one of their godowns), oldest first. */
export async function getTransfers(): Promise<TransferView[]> {
  await live();
  const visible = await visibleGodowns();
  return localTransfers()
    .filter((t) => canSee(visible, t.from) || canSee(visible, t.to))
    .map((t) => ({ ...t, fromName: godownName(t.from), toName: godownName(t.to) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.transferNo - b.transferNo);
}

export async function getTransfer(id: string): Promise<TransferView | undefined> {
  return (await getTransfers()).find((t) => t.id === id);
}

export type TransferInput = Pick<StockTransfer, "date" | "from" | "to" | "vehicle" | "lines" | "note"> & { status?: StockTransfer["status"]; receivedOn?: string };

/** Records a self transfer: the stock leaves `from` at once and waits on the way until it is marked received. */
export async function addTransfer(input: TransferInput): Promise<StockTransfer> {
  const user = await getCurrentUser();
  if (!movesStock(user.role)) throw new Error("Only the owner, the office or godown staff can record a transfer.");
  const visible = await visibleGodowns();
  if (!canSee(visible, input.from)) throw new Error("You can only send stock from a godown you look after.");
  return saving(() => {
    const transferNo = Math.max(0, ...localTransfers().map((t) => t.transferNo)) + 1;
    const received = user.role === "owner" && input.status === "received";
    const t: StockTransfer = {
      id: `tr-${Date.now().toString(36)}`,
      transferNo,
      date: input.date,
      from: input.from,
      to: input.to,
      vehicle: input.vehicle,
      lines: input.lines,
      note: input.note,
      status: received ? "received" : "in_transit",
      receivedOn: received ? (input.receivedOn ?? input.date) : undefined,
      createdBy: user.id,
    };
    saveLocalTransfer(t);
    replaceMovements(transferPrefix(t.id), transferMovements(t));
    return t;
  });
}

/** Marks a transfer received: its stock joins the receiving godown on that day. */
export async function receiveTransfer(id: string, on: string): Promise<StockTransfer | undefined> {
  const user = await getCurrentUser();
  if (!movesStock(user.role)) throw new Error("Only the owner, the office or godown staff can mark a transfer received.");
  const visible = await visibleGodowns();
  return saving(() => {
    const t = localTransfers().find((x) => x.id === id);
    if (!t) return undefined;
    if (!canSee(visible, t.to)) throw new Error("Only the receiving godown's staff can mark it received.");
    const next: StockTransfer = { ...t, status: "received", receivedOn: on < t.date ? t.date : on };
    saveLocalTransfer(next);
    replaceMovements(transferPrefix(t.id), transferMovements(next));
    return next;
  });
}

/** Changes any field of a transfer, its number kept; its stock movements follow. Owner only. */
export async function editTransfer(id: string, input: TransferInput): Promise<StockTransfer | undefined> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can change a transfer.");
  return saving(() => {
    const old = localTransfers().find((x) => x.id === id);
    if (!old) return undefined;
    const status = input.status ?? old.status;
    const next: StockTransfer = {
      ...old,
      date: input.date,
      from: input.from,
      to: input.to,
      vehicle: input.vehicle,
      lines: input.lines,
      note: input.note,
      status,
      receivedOn: status === "received" ? (input.receivedOn ?? old.receivedOn ?? input.date) : undefined,
    };
    saveLocalTransfer(next);
    replaceMovements(transferPrefix(id), transferMovements(next));
    return next;
  });
}

/** Deletes a transfer and puts its stock back where it was. Owner only. */
export async function deleteTransfer(id: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can delete a transfer.");
  return saving(() => {
    if (!localTransfers().some((t) => t.id === id)) return false;
    replaceMovements(transferPrefix(id), []);
    return removeLocalTransfer(id);
  });
}

export type StockOutView = StockOut & { godownName: string };

/** Carry forwards the signed-in person can see, oldest first. */
export async function getStockOuts(): Promise<StockOutView[]> {
  await live();
  const visible = await visibleGodowns();
  return localStockOuts()
    .filter((o) => canSee(visible, o.godownId))
    .map((o) => ({ ...o, toName: o.partyId ? (base.parties.find((p) => p.id === o.partyId)?.name ?? o.toName) : o.toName, godownName: godownName(o.godownId) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.outNo - b.outNo);
}

export async function getStockOut(id: string): Promise<StockOutView | undefined> {
  return (await getStockOuts()).find((o) => o.id === id);
}

export type StockOutInput = Pick<StockOut, "date" | "godownId" | "partyId" | "toName" | "place" | "vehicle" | "lines" | "note">;

/** A saved party's name wins over what was typed; a party that no longer exists falls back to the typed name. */
function stockOutReceiver(input: StockOutInput) {
  const party = input.partyId ? base.parties.find((p) => p.id === input.partyId) : undefined;
  return party ? { partyId: party.id, toName: party.name, place: input.place ?? party.place } : { partyId: undefined, toName: input.toName, place: input.place };
}

/** Records stock carried forward to someone else: it leaves the godown's count for good. Bag count only, no money. */
export async function addStockOut(input: StockOutInput): Promise<StockOut> {
  const user = await getCurrentUser();
  if (!movesStock(user.role)) throw new Error("Only the owner, the office or godown staff can record a transfer.");
  const visible = await visibleGodowns();
  if (!canSee(visible, input.godownId)) throw new Error("You can only send stock from a godown you look after.");
  return saving(() => {
    const outNo = Math.max(0, ...localStockOuts().map((o) => o.outNo)) + 1;
    const o: StockOut = { ...input, ...stockOutReceiver(input), id: `so-${Date.now().toString(36)}`, outNo, createdBy: user.id };
    saveLocalStockOut(o);
    replaceMovements(stockOutPrefix(o.id), stockOutMovements(o));
    return o;
  });
}

/** Changes any field of a carry forward, its number kept; its stock movements follow. Owner only. */
export async function editStockOut(id: string, input: StockOutInput): Promise<StockOut | undefined> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can change a transfer.");
  return saving(() => {
    const old = localStockOuts().find((x) => x.id === id);
    if (!old) return undefined;
    const next: StockOut = { ...old, ...input, ...stockOutReceiver(input) };
    saveLocalStockOut(next);
    replaceMovements(stockOutPrefix(id), stockOutMovements(next));
    return next;
  });
}

/** Deletes a carry forward and puts its stock back in the godown. Owner only. */
export async function deleteStockOut(id: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can delete a transfer.");
  return saving(() => {
    if (!localStockOuts().some((o) => o.id === id)) return false;
    replaceMovements(stockOutPrefix(id), []);
    return removeLocalStockOut(id);
  });
}

/** Company lorries sold straight off the truck, oldest first. Owner only. */
export async function getLorries(): Promise<Lorry[]> {
  await live();
  if ((await getCurrentUser()).role !== "owner") return [];
  return [...localLorries()].sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate));
}

/** Purchases › Lorry › New lorry purchase: saves the lorry; selling starts on its invoice date. */
export async function addLorryPurchase(lorry: Omit<Lorry, "id" | "original">): Promise<Lorry> {
  const saved = { ...lorry, id: `lorry-${Date.now().toString(36)}` };
  await saving(() => saveLocalLorry(saved));
  return saved;
}

export async function deleteLorry(id: string): Promise<boolean> {
  return saving(() => removeLocalLorry(id));
}

/** Saves an update to a lorry entered in the app (its sale so far, tick boxes, and whether it is sold out); false when it isn't one. */
/**
 * Changes a lorry purchase (firm, company, invoice, truck, driver, items, invoice value, damaged bags). What has been
 * sold from it, its tick boxes and whether it is sold out stay as they were.
 */
export async function updateLorryPurchase(id: string, change: Omit<Lorry, "id" | "original" | "sale" | "sold" | "invoicePaperKept" | "unloadingCharges">): Promise<boolean> {
  return saving(() => {
    const lorry = localLorries().find((l) => l.id === id);
    if (!lorry) return false;
    const { damaged: _oldDamaged, ...rest } = lorry;
    void _oldDamaged;
    saveLocalLorry({ ...rest, ...change, sale: lorry.sale, sold: lorry.sold, invoicePaperKept: lorry.invoicePaperKept, unloadingCharges: lorry.unloadingCharges });
    return true;
  });
}

export async function updateLorry(id: string, patch: Pick<Lorry, "sale" | "sold" | "invoicePaperKept" | "unloadingCharges">): Promise<boolean> {
  return saving(() => {
    const lorry = localLorries().find((l) => l.id === id);
    if (!lorry) return false;
    saveLocalLorry({ ...lorry, ...patch });
    return true;
  });
}

/**
 * Deletes one sale bill from a lorry: its bags go back on the lorry, the sale's totals are worked out again and a
 * sold-out lorry is selling again. False when the lorry or the bill is no longer there.
 */
export async function deleteLorryBill(id: string, billNo: string): Promise<boolean> {
  return saving(() => {
    const lorry = localLorries().find((l) => l.id === id);
    const sale = lorry?.sale;
    const bill = sale?.bills?.find((b) => b.billNo === billNo);
    if (!lorry || !sale || !bill) return false;
    const bills = (sale.bills ?? []).filter((b) => b !== bill);
    const lines = lorry.lines.map((l) => ({
      productId: l.productId,
      qty: bills.reduce((s, b) => s + (b.lines.find((x) => x.productId === l.productId)?.qty ?? 0), 0),
    }));
    const invoiceValue = bills.length ? Math.max(0, Math.round((sale.invoiceValue - bill.amount) * 100) / 100) : 0;
    saveLocalLorry({ ...lorry, sold: undefined, sale: { ...sale, bills, lines, invoiceValue, invoiceNo: bills.map((b) => b.billNo).join(", ") || undefined } });
    return true;
  });
}

// ── Sales › Suspense loads (the owner's; saved in suspense-loads.json) ──────

export type VehicleLoadView = VehicleLoad & {
  godownName: string;
  items: { productId: string; qty: number; name: string; unit: string }[];
  partyName?: string;
};

function loadView(l: VehicleLoad): VehicleLoadView {
  return {
    ...l,
    godownName: godownName(l.godownId),
    items: l.lines.map((x) => {
      const p = base.products.find((pr) => pr.id === x.productId);
      return { ...x, name: p?.name ?? x.productId, unit: p?.unit ?? "bag" };
    }),
    partyName: l.assigned ? (l.samplePartyName ?? partyName(l.assigned.partyId)) : undefined,
  };
}

/** Waiting for a buyer first, then billed and cancelled ones; oldest first within each. Owner only. */
export async function getVehicleLoads(): Promise<VehicleLoadView[]> {
  await live();
  if ((await getCurrentUser()).role !== "owner") return [];
  const waiting = (l: VehicleLoad) => (l.assigned || l.cancelled ? 1 : 0);
  return [...localVehicleLoads()].sort((a, b) => waiting(a) - waiting(b) || a.date.localeCompare(b.date) || a.loadNo - b.loadNo).map(loadView);
}

export type AddVehicleLoadInput = Pick<VehicleLoad, "date" | "godownId" | "vehicleId" | "vehicleNo" | "rented" | "driver" | "lines" | "note">;

/** Loads the goods: the load is saved and its stock leaves the godown. */
export async function addVehicleLoad(input: AddVehicleLoadInput): Promise<VehicleLoad> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can load a suspense load.");
  return saving(() => {
    const loadNo = Math.max(0, ...localVehicleLoads().map((l) => l.loadNo)) + 1;
    const load: VehicleLoad = { ...input, id: `load-${Date.now().toString(36)}`, loadNo, createdBy: user.id };
    saveLocalVehicleLoad(load);
    saveLocalStockMovements(
      load.lines.map((l, i) => ({
        id: `sm-load-${load.id}-out-${i}`,
        date: load.date,
        godownId: load.godownId,
        productId: l.productId,
        qty: -Math.abs(l.qty),
        kind: "suspense" as const,
        ref: `Suspense load #${loadNo} (${load.vehicleNo})`,
      })),
    );
    return load;
  });
}

/** Deletes a suspense load and removes its load stock movements (billed sales stay intact). Owner only. */
export async function deleteVehicleLoad(id: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (user.role !== "owner") throw new Error("Only the owner can delete a suspense load.");
  return saving(() => {
    const load = localVehicleLoads().find((l) => l.id === id);
    if (!load) return false;
    const prefix = `sm-load-${load.id}-`;
    updateLocalStockMovements((movements) => {
      const filtered = movements.filter((m) => !m.id.startsWith(prefix));
      if (filtered.length !== movements.length) {
        movements.length = 0;
        movements.push(...filtered);
      }
    });
    return removeLocalVehicleLoad(id);
  });
}

// ── Fleet ────────────────────────────────────────────────────────────────────

const docLabels = { insurance: "Insurance", tax: "Road tax", pollution: "Pollution (PUC)", fitness: "Fitness", permit: "Permit" } as const;

function vehicleSummary(v: (typeof base.vehicles)[number]) {
  const label = base.vehicleLabel(v);
  const renewals = (Object.entries(v.documents) as [keyof typeof docLabels, string | undefined][])
    .filter((e): e is [keyof typeof docLabels, string] => Boolean(e[1]))
    .map(([doc, due]) => ({ doc, label: docLabels[doc], due, daysLeft: daysBetween(today, due) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const month = today.slice(0, 7);
  const expenses = countedExpenses().filter((e) => e.tag?.kind === "vehicle" && e.tag.label === label);
  return {
    ...v,
    label,
    driverName: v.driverId ? staffName(v.driverId) : v.rentDriver?.name,
    ownerName: v.ownerPartyId ? partyName(v.ownerPartyId) : undefined,
    renewals,
    nextRenewal: renewals[0],
    serviceDueInKm: v.nextServiceKm ? v.nextServiceKm - v.odometer : undefined,
    lastService: notStoredYet.serviceLog.filter((s) => s.vehicleId === v.id).sort((a, b) => b.date.localeCompare(a.date))[0],
    monthCost: expenses.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0),
    expenses,
  };
}

/** The owner's own cars and bikes (not rented): kept in Private, never in Fleet, pickers, reports or notices. */
export function isPersonalVehicle(v: Pick<Vehicle, "category" | "kind">) {
  return v.category !== "rented" && (v.kind === "car" || v.kind === "bike");
}

/** The firm's vehicles: commercial and rented. Personal cars and bikes are left out (see getPersonalVehicles). */
export async function getVehicles() {
  await live();
  return base.vehicles.filter((v) => !isPersonalVehicle(v)).map(vehicleSummary);
}

/** The owner's personal cars and bikes, for Private only. */
export async function getPersonalVehicles() {
  await live();
  const me = await getCurrentUser();
  if (me.role !== "owner") return [];
  return base.vehicles.filter(isPersonalVehicle).map(vehicleSummary);
}

export async function getVehicle(id: string) {
  await live();
  const v = base.vehicles.find((x) => x.id === id);
  if (!v) return undefined;
  return {
    ...vehicleSummary(v),
    services: notStoredYet.serviceLog.filter((s) => s.vehicleId === id).sort((a, b) => a.date.localeCompare(b.date)),
    trips: (await getTrips()).filter((t) => t.vehicleId === id),
  };
}

/** Bags of bag items on a sale (what rent freight is paid on). */
function tripBags(s: Pick<Sale, "lines">) {
  return s.lines.filter((l) => base.products.find((p) => p.id === l.productId)?.unit === "bag").reduce((n, l) => n + Math.abs(l.qty), 0);
}

const formatRate = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** Rent freight for a trip (stored `freight`, or `freightPerBag × bags`), falling back to transportCharge for FOR/legacy. */
function tripFreight(s: Pick<Sale, "transportMode" | "transportCharge" | "freight" | "freightPerBag" | "lines">) {
  if (s.transportMode === "RENT") {
    const rent = s.freight ?? (s.freightPerBag ? round2(s.freightPerBag * tripBags(s)) : 0);
    return rent || s.transportCharge || 0;
  }
  return s.transportCharge || 0;
}

/** Every FOR or RENT sale with a vehicle (by id or plate) is one trip, oldest first; cancelled sales and samples are left out. */
function saleTrips() {
  const deleted = new Set(deletedSales());
  return localSales()
    .filter((s) => s.transportMode !== "EX" && s.status !== "cancelled" && !s.sample && !deleted.has(s.id) && Boolean(resolveTripVehicle(s)))
    .sort((a, b) => a.billDate.localeCompare(b.billDate));
}

/** One trip per sale, for a driver's or a vehicle's trip list: date, bill, party, place, bags and rent freight. */
function tripRow(s: Sale) {
  const vehicle = resolveTripVehicle(s);
  const rentFreight = s.freight ?? (s.freightPerBag ? round2(s.freightPerBag * tripBags(s)) : 0);
  return {
    saleId: s.id,
    date: s.billDate,
    billNo: s.billNo,
    partyName: partyName(s.partyId),
    destination: s.destination,
    vehicleNo: s.vehicleNo ?? vehicle?.number,
    bags: tripBags(s),
    freightPerBag: s.freightPerBag ?? 0,
    freight: rentFreight,
    costs: (s.vehicleCosts ?? []).reduce((n, c) => n + c.amount, 0),
  };
}

export async function getTrips() {
  await live();
  const fromSales: Trip[] = saleTrips().map((s) => {
    const vehicle = resolveTripVehicle(s)!;
    return {
      id: `t-${s.id}`,
      date: s.billDate,
      vehicleId: vehicle.id,
      driverId: s.driverId,
      saleIds: [s.id],
      startKm: 0,
      status: "completed",
    };
  });
  return [...notStoredYet.trips, ...fromSales].filter((t) => base.vehicles.some((v) => v.id === t.vehicleId)).map((t) => {
    const vehicle = base.vehicles.find((v) => v.id === t.vehicleId)!;
    const label = base.vehicleLabel(vehicle);
    const stops = t.saleIds.map((id) => localSales().find((s) => s.id === id)).filter((s): s is Sale => Boolean(s));
    const rentDriverName = vehicle.rentDriver?.name || stops[0]?.rentDriver?.name;
    const ownDriverId = t.driverId || (vehicle.category !== "rented" ? vehicle.driverId : undefined);
    return {
      ...t,
      driverId: ownDriverId,
      vehicleLabel: label,
      driverName: ownDriverId
        ? staffName(ownDriverId)
        : vehicle.category === "rented"
          ? (rentDriverName ?? "Rent driver")
          : "Unassigned",
      stops: stops.map((s) => ({ saleId: s.id, billNo: s.billNo, partyName: partyName(s.partyId), destination: s.destination, lines: s.lines, freight: tripFreight(s) })),
      km: t.endKm !== undefined ? t.endKm - t.startKm : undefined,
      freightCharged: stops.reduce((s, x) => s + tripFreight(x), 0),
      fuel: countedExpenses().filter((e) => e.date === t.date && e.head === "fuel" && e.tag?.label === label).reduce((s, e) => s + e.amount, 0),
    };
  });
}

/** Own drivers (cash given, spent and returned) and lorry owners we rent from. */
export async function getDrivers() {
  await live();
  const cash = await getCashSummary();
  const deleted = new Set(deletedSales());
  const forSales = localSales()
    .filter((s) => s.transportMode === "FOR" && s.status !== "cancelled" && !s.sample && !deleted.has(s.id))
    .sort((a, b) => a.billDate.localeCompare(b.billDate));
  const trips = saleTrips();
  const own = base.profiles
    .filter((p) => p.role === "driver")
    .map((p) => {
      const entries = cashEntries(p.id);
      const month = today.slice(0, 7);
      const inMonth = entries.filter((e) => e.date.startsWith(month));
      return {
        id: p.id,
        name: p.fullName,
        mobile: p.mobile,
        kind: "own" as const,
        vehicle: base.vehicles.find((v) => v.driverId === p.id),
        withDriver: cash.find((c) => c.holder === p.id)?.closing ?? 0,
        advances: inMonth.filter((e) => e.kind === "handover_in").reduce((s, e) => s + e.amount, 0),
        spent: -inMonth.filter((e) => e.kind === "expense").reduce((s, e) => s + e.amount, 0),
        returned: -inMonth.filter((e) => e.kind === "handover_out").reduce((s, e) => s + e.amount, 0),
        loanBalance: notStoredYet.loans.filter((l) => l.profileId === p.id).reduce((s, l) => s + loanBalance(l), 0),
        trips: forSales
          .filter((s) => (s.driverId ? s.driverId === p.id : resolveTripVehicle(s)?.driverId === p.id))
          .map(tripRow),
        entries,
      };
    });
  const parties = await getParties();
  // Every rented vehicle with its trips and the freight on each (owed to its owner, on the owner's party account).
  const rented = base.vehicles
    .filter((v) => v.category === "rented")
    .map((v) => ({
      id: v.id,
      partyId: v.ownerPartyId,
      name: v.ownerPartyId ? partyName(v.ownerPartyId) : (v.rentDriver?.name ?? v.number),
      kind: "rented" as const,
      vehicle: v,
      balance: parties.find((p) => p.id === v.ownerPartyId)?.balance ?? 0,
      trips: trips.filter((s) => s.transportMode === "RENT" && resolveTripVehicle(s)?.id === v.id).map(tripRow),
    }));
  const assignedNames = new Set(
    rented.map((r) => r.vehicle.rentDriver?.name?.trim().toLowerCase()).filter(Boolean),
  );
  const unassignedRentDrivers = (await getRentDrivers()).filter((d) => !assignedNames.has(d.toLowerCase()));
  return { own, rented, unassignedRentDrivers };
}

/** Vehicles with a GPS position (none until a tracker is connected) and the places we deliver to. */
export async function getFleetMap() {
  await live();
  return {
    vehicles: (await getVehicles()).filter((v) => v.gps),
    route: [] as [number, number][],
    places: base.places.map((f) => ({ name: f.name, lat: f.lat, lng: f.lng })),
  };
}

// ── Reminder messages ────────────────────────────────────────────────────────

/** Templates, rules and a few real overdue parties to preview the messages with. */
export async function getReminderSetup() {
  await live();
  const { templates, rules } = readReminderSetupFile();
  const ageing = await getAgeingReport();
  const previews = ageing
    .filter((r) => r.overdue > 0)
    .slice(0, 6)
    .map((r) => {
      const bill = localSales()
        .filter((s) => s.partyId === r.id && s.status === "saved" && daysBetween(s.billDate, today) > 7)
        .sort((a, b) => a.billDate.localeCompare(b.billDate))
        .at(-1);
      return {
        partyId: r.id,
        party: r.name,
        amount: r.overdue,
        balance: r.unpaid,
        days: bill ? daysBetween(bill.billDate, today) : 8,
        billNo: bill ? String(bill.billNo) : "",
        billDate: bill?.billDate ?? "",
        staff: r.staff ?? "Our staff",
      };
    });
  return { templates, rules, previews, firm: await getFirm() };
}

export async function saveReminderSetup(rules: ReminderRules, templates: ReminderTemplate[]) {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false as const, problem: "Only the owner and the office can change reminder rules." };
  }
  const saved = await saving(() => writeReminderSetupFile(rules, templates));
  return { ok: true as const, ...saved };
}

export async function resetReminderSetup() {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false as const, problem: "Only the owner and the office can change reminder rules." };
  }
  const saved = await saving(() => resetReminderSetupFile());
  return { ok: true as const, ...saved };
}

// ── Expense heads (Settings › Expense heads) ─────────────────────────────────

export type { ExpenseHeadItem };

export async function getExpenseHeads(): Promise<ExpenseHeadItem[]> {
  await live();
  const expenses = localExpenses();
  return readExpenseHeadsFile().map((h) => ({
    ...h,
    count: expenses.filter((e) => e.head === h.value).length,
  }));
}

export async function createExpenseHead(label: string) {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false as const, problem: "Only the owner and the office can change expense heads." };
  }
  return saving(() => addExpenseHeadRecord(label));
}

export async function renameExpenseHead(value: string, label: string) {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false as const, problem: "Only the owner and the office can change expense heads." };
  }
  return saving(() => renameExpenseHeadRecord(value, label));
}

export async function deleteExpenseHead(value: string) {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") {
    return { ok: false as const, problem: "Only the owner and the office can delete expense heads." };
  }
  return saving(() => removeExpenseHeadRecord(value, localExpenses()));
}

// ── Database backups (Settings › Backups) ───────────────────────────────────

export type { BackupCounts, BackupOverview, BackupSummary };

/** Reads the live database summary and any saved backup snapshots (owner only). */
export async function getBackupOverview(): Promise<BackupOverview | null> {
  await connection();
  const user = await getCurrentUser();
  if (user.role !== "owner") return null;
  await syncRecords(true);
  return readBackupOverview();
}

/** Saves a fresh full-database snapshot inside `backups.json` (owner only). */
export async function createDatabaseBackup(note?: string): Promise<{ ok: true; backup: BackupSummary } | { ok: false; problem: string }> {
  await connection();
  const user = await getCurrentUser();
  if (user.role !== "owner") return { ok: false, problem: "Only the owner can create a database backup." };
  const backup = await saving(() => saveBackupSnapshot(user.fullName, note));
  return { ok: true, backup };
}

/** Returns the JSON backup payload for a saved snapshot (`savedId`) or the live database (owner only). */
export async function exportBackupFromDatabase(savedId?: string) {
  await connection();
  const user = await getCurrentUser();
  if (user.role !== "owner") return { ok: false as const, status: 403 as const };
  await syncRecords(true);
  const payload = buildBackupPayload(user.fullName, savedId);
  if (!payload) return { ok: false as const, status: 404 as const };
  return { ok: true as const, payload };
}

// ── Hidden System Admin overview (`/sysadmin`) ──────────────────────────────

/** Loads complete System Admin console data (only callable with a verified `ska-sysadmin` session). */
export async function getSysAdminOverview() {
  await connection();
  await requireSysAdmin();
  await syncRecords(true);
  const [app, designations, sysadmin] = await Promise.all([loadAppName(), getDesignations(), getSysAdminMeta()]);
  const customCodes = new Set(customCodeUserIds());
  const customPins = new Set(customPinPartyIds());

  const staffList = base.profiles
    .filter((p) => p.active && p.role !== "driver")
    .map((p) => ({
      id: p.id,
      name: p.fullName,
      designation: designations[p.id] ?? "",
      role: p.role,
      mobile: p.mobile,
      hasCustomCode: customCodes.has(p.id),
    }))
    .sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner") || a.name.localeCompare(b.name));

  const customerList = base.parties
    .filter((p) => isBuyer(p.kind) && Boolean(p.mobile))
    .map((p) => ({
      id: p.id,
      name: p.name,
      kind: p.kind,
      mobile: p.mobile ?? "",
      hasCustomPin: customPins.has(p.id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    sysadmin,
    app,
    partyTypes: await getPartyTypes(),
    backups: readBackupOverview(),
    staffList,
    customerList,
  };
}

// ── Dispatched today / yesterday / this month (owner's dashboard) ────────────

/** Goods that left in one period: tonnes for bags, kg and the like, and a count per unit for the rest (pieces…). */
export type DispatchQty = { mt: number; other: Record<string, number> };
export type DispatchCategory = { key: string; label: string; today: DispatchQty; yesterday: DispatchQty; month: DispatchQty };

/**
 * What went out, per product category (cement, steel and any category a product is added under later): godown bills
 * that aren't cancelled (waiting ones too: the goods have left), lorry sale bills, and suspense loads not billed yet.
 * Sample records are left out. Owner only.
 */
export async function getDispatchSummary(): Promise<{ today: string; yesterday: string; monthFrom: string; categories: DispatchCategory[] }> {
  const [me, sales, lorries, loads, products, now] = await Promise.all([
    getCurrentUser(),
    getSales(),
    getLorries(),
    getVehicleLoads(),
    getProducts(),
    getToday(),
  ]);
  const yesterday = new Date(Date.UTC(+now.slice(0, 4), +now.slice(5, 7) - 1, +now.slice(8, 10) - 1)).toISOString().slice(0, 10);
  const monthFrom = `${now.slice(0, 7)}-01`;
  if (me.role !== "owner") return { today: now, yesterday, monthFrom, categories: [] };

  const productById = new Map(products.map((p) => [p.id, p]));
  const empty = (): DispatchQty => ({ mt: 0, other: {} });
  const byCat = new Map<string, DispatchCategory>();
  const catOf = (key: string) => {
    let c = byCat.get(key);
    if (!c) {
      const label = key === "cement" ? "Cement" : key === "steel" ? "Steel" : key ? key.charAt(0).toUpperCase() + key.slice(1) : "Other";
      c = { key, label, today: empty(), yesterday: empty(), month: empty() };
      byCat.set(key, c);
    }
    return c;
  };
  // Every category a product is saved under shows, even on a day nothing of it went out.
  for (const p of products) catOf(p.category || "other");

  const add = (date: string | undefined, lines: { productId: string; qty: number }[]) => {
    const day = (date ?? "").slice(0, 10);
    if (!day || day < monthFrom || day > now) return;
    for (const l of lines) {
      const prod = productById.get(l.productId);
      const unit = prod?.unit ?? "bag";
      const c = catOf(prod?.category || "other");
      const periods = [c.month, ...(day === now ? [c.today] : []), ...(day === yesterday ? [c.yesterday] : [])];
      const mt = toMT(l.qty, unit);
      for (const q of periods) {
        if (mt > 0) q.mt += mt;
        else q.other[unit] = (q.other[unit] ?? 0) + l.qty;
      }
    }
  };
  // Yesterday can fall in last month (on the 1st), so it is counted on its own as well.
  const addYesterdayOnly = (date: string | undefined, lines: { productId: string; qty: number }[]) => {
    const day = (date ?? "").slice(0, 10);
    if (day !== yesterday || day >= monthFrom) return;
    for (const l of lines) {
      const prod = productById.get(l.productId);
      const unit = prod?.unit ?? "bag";
      const q = catOf(prod?.category || "other").yesterday;
      const mt = toMT(l.qty, unit);
      if (mt > 0) q.mt += mt;
      else q.other[unit] = (q.other[unit] ?? 0) + l.qty;
    }
  };
  const count = (date: string | undefined, lines: { productId: string; qty: number }[]) => {
    add(date, lines);
    addYesterdayOnly(date, lines);
  };

  for (const s of sales) if (!s.sample && s.status !== "cancelled" && s.source !== "lorry") count(s.billDate, s.lines);
  for (const l of lorries) for (const b of l.sale?.bills ?? []) count(b.date ?? l.sale?.updatedOn ?? l.invoiceDate, b.lines);
  for (const v of loads) if (!v.sample && !v.cancelled && !v.assigned) count(v.date, v.lines);

  const round = (q: DispatchQty) => ({ mt: Math.round(q.mt * 100) / 100, other: q.other });
  const rank = (k: string) => (k === "cement" ? 0 : k === "steel" ? 1 : 2);
  const categories = [...byCat.values()]
    .sort((a, b) => rank(a.key) - rank(b.key) || a.label.localeCompare(b.label))
    .map((c) => ({ ...c, today: round(c.today), yesterday: round(c.yesterday), month: round(c.month) }));
  return { today: now, yesterday, monthFrom, categories };
}

// ── ERP Insights & Analytics (`/analytics`) ──────────────────────────────────

export type AnalyticsSaleLine = {
  productId: string;
  productName: string;
  category: string;
  categoryLabel: string;
  brand: string;
  variant: string;
  unit: string;
  qty: number;
  amount: number;
  mt: number;
};

export type AnalyticsSaleRow = {
  id: string;
  billNo?: number | string;
  date: string;
  partyId: string;
  partyName: string;
  kind: "godown" | "lorry";
  /** The buyer's region, area (place), and customer type, plus the godown the bill left from (lorry bills: "Lorry"). */
  region: string;
  area: string;
  partyType: string;
  godown: string;
  bags: number;
  total: number;
  discount: number;
  mt: number;
  lines: AnalyticsSaleLine[];
};

export type AnalyticsData = {
  today: string;
  userRole: Role;
  sales: AnalyticsSaleRow[];
  pendingApprovals: { count: number; total: number };
  purchases: { id: string; date: string; partyName: string; kind: "godown" | "lorry"; total: number }[];
  receipts: { id: string; date: string; mode: string; amount: number }[];
  payments: { id: string; date: string; mode: string; amount: number }[];
  expenses: { id: string; date: string; headLabel: string; amount: number }[];
  receivables: {
    total: number;
    overdue30: number;
    payables: number;
    partyCountOwing: number;
    buckets: { "0-7": number; "8-30": number; "31-60": number; "61-90": number; "90+": number };
    topDebtors: { id: string; name: string; place: string; unpaid: number; overdue30: number }[];
  };
  liquidity: {
    staffCash: number;
    bankBalance: number;
    staffHolders: { holder: string; name: string; closing: number }[];
    banks: { id: string; name: string; balance: number }[];
  };
  stock: {
    godowns: { id: string; name: string; goodBags: number; goodKg: number; damagedUnits: number; totalMT: number }[];
    lowStockItems: { godownName: string; productName: string; qty: number; unit: string }[];
    totalGoodMT: number;
    totalDamagedUnits: number;
  };
  operations: {
    openOrders: number;
    overdueOrders: number;
    activeLorries: number;
    lorriesMissingDetails: number;
  };
};

/** Full real-data ERP snapshot for the Analytics dashboard (owner and office, sample bills excluded). */
export async function getAnalyticsData(): Promise<AnalyticsData> {
  await live();
  const [
    me,
    rawSales,
    rawPurchases,
    lorries,
    receipts,
    payments,
    expenses,
    parties,
    ageing,
    goodStock,
    damagedStock,
    godowns,
    products,
    orders,
    cashHolders,
    banks,
  ] = await Promise.all([
    getCurrentUser(),
    getSales(),
    getPurchases(),
    getLorries(),
    getReceipts(),
    getPayments(),
    getExpenses(),
    getParties(),
    getAgeingReport(),
    getStockBalances(),
    getDamagedStock(),
    getGodowns(),
    getProducts(),
    getOrders(),
    getCashSummary(),
    getBankAccounts("business"),
  ]);

  const productById = new Map(products.map((p) => [p.id, p]));
  const partyById = new Map(parties.map((p) => [p.id, p]));
  const godownName = new Map(godowns.map((g) => [g.id, g.name]));
  const typeLabel = new Map((await getPartyTypes()).map((t) => [t.value, t.label]));
  const buyerFacts = (partyId: string | undefined, fallbackArea?: string) => {
    const party = partyId ? partyById.get(partyId) : undefined;
    return {
      region: party?.region || "No region",
      area: party?.place?.trim() || fallbackArea?.trim() || "No area",
      partyType: party ? typeLabel.get(party.kind) ?? partyKindLabel(party.kind) : "Cash customer",
    };
  };
  const realSales = rawSales.filter((s) => !s.sample);
  const pending = realSales.filter((s) => s.status === "pending_approval");

  const analyticsSales: AnalyticsSaleRow[] = [];
  for (const s of realSales) {
    if (s.status !== "saved") continue;
    const lines = s.lines.map((l) => {
      const prod = productById.get(l.productId);
      const unit = prod?.unit ?? "bag";
      const cat = prod?.category ?? "cement";
      return {
        productId: l.productId,
        productName: prod?.name ?? l.productId,
        category: cat,
        categoryLabel: categoryLabel(cat),
        brand: prod?.brand?.trim() || "Other",
        variant: prod?.variant?.trim() || prod?.name?.trim() || "Standard",
        unit,
        qty: l.qty,
        amount: l.qty * l.rate,
        mt: toMT(l.qty, unit),
      };
    });
    analyticsSales.push({
      id: s.id,
      billNo: s.billNo,
      date: s.billDate,
      partyId: s.partyId,
      partyName: s.partyName,
      kind: "godown",
      ...buyerFacts(s.partyId, s.destination),
      godown: (s.godownId && godownName.get(s.godownId)) || "Godown",
      bags: lines.reduce((sum, l) => sum + (l.unit === "bag" ? l.qty : 0), 0),
      total: s.total,
      discount: s.discountAmount,
      mt: lines.reduce((sum, l) => sum + l.mt, 0),
      lines,
    });
  }

  for (const l of lorries) {
    for (const b of l.sale?.bills ?? []) {
      const buyer = (b.partyId && base.parties.find((p) => p.id === b.partyId)?.name) || b.soldTo || b.cashName || "Cash";
      const totalQty = b.lines.reduce((sum, item) => sum + item.qty, 0);
      const lines = b.lines.map((item) => {
        const prod = productById.get(item.productId);
        const unit = prod?.unit ?? "bag";
        const cat = prod?.category ?? "cement";
        return {
          productId: item.productId,
          productName: prod?.name ?? item.productId,
          category: cat,
          categoryLabel: categoryLabel(cat),
          brand: prod?.brand?.trim() || "Other",
          variant: prod?.variant?.trim() || prod?.name?.trim() || "Standard",
          unit,
          qty: item.qty,
          amount: totalQty > 0 ? Math.round((b.amount * item.qty) / totalQty) : 0,
          mt: toMT(item.qty, unit),
        };
      });
      analyticsSales.push({
        id: `lorry-${l.id}-bill-${b.billNo}`,
        billNo: b.billNo,
        date: b.date ?? l.sale?.updatedOn ?? l.invoiceDate,
        partyId: b.partyId ?? "",
        partyName: buyer,
        kind: "lorry",
        ...buyerFacts(b.partyId),
        godown: "Lorry",
        bags: lines.reduce((sum, x) => sum + (x.unit === "bag" ? x.qty : 0), 0),
        total: b.amount,
        discount: 0,
        mt: lines.reduce((sum, x) => sum + x.mt, 0),
        lines,
      });
    }
  }

  const purchases = [
    ...rawPurchases.map((p) => ({
      id: p.id,
      date: p.invoiceDate,
      partyName: p.companyName,
      kind: "godown" as const,
      total: p.total,
    })),
    ...lorries.map((l) => ({
      id: l.id,
      date: l.invoiceDate,
      partyName: l.companyName,
      kind: "lorry" as const,
      total: l.invoiceValue ?? 0,
    })),
  ];

  const buckets = { "0-7": 0, "8-30": 0, "31-60": 0, "61-90": 0, "90+": 0 };
  for (const r of ageing) {
    buckets["0-7"] += r.ageing["0-7"];
    buckets["8-30"] += r.ageing["8-30"];
    buckets["31-60"] += r.ageing["31-60"];
    buckets["61-90"] += r.ageing["61-90"];
    buckets["90+"] += r.ageing["90+"];
  }

  const buyers = parties.filter((p) => p.kind !== "company" && p.kind !== "lorry_owner");
  const payables = parties
    .filter((p) => p.kind === "company" || p.kind === "lorry_owner")
    .reduce((sum, p) => sum + Math.max(-p.balance, 0), 0);

  const ownGodowns = godowns.filter((g) => g.own);
  const lowStockItems: AnalyticsData["stock"]["lowStockItems"] = [];
  const godownRows = ownGodowns.map((g) => {
    let goodBags = 0;
    let goodKg = 0;
    let totalMT = 0;
    for (const s of goodStock.filter((x) => x.godownId === g.id)) {
      const prod = productById.get(s.productId);
      const unit = prod?.unit ?? "bag";
      if (unit === "bag") goodBags += s.qty;
      else if (unit === "kg") goodKg += s.qty;
      totalMT += toMT(s.qty, unit);
      if (prod && isLowStock(s.qty, prod.unit)) {
        lowStockItems.push({ godownName: g.name, productName: prod.name, qty: s.qty, unit: prod.unit });
      }
    }
    const damagedUnits = damagedStock.filter((x) => x.godownId === g.id).reduce((sum, x) => sum + x.qty, 0);
    return { id: g.id, name: g.name, goodBags, goodKg, damagedUnits, totalMT };
  });

  const openOrderList = orders.filter((o) => isOpenOrderStatus(o.status));

  return {
    today,
    userRole: me.role,
    sales: analyticsSales,
    pendingApprovals: { count: pending.length, total: pending.reduce((sum, s) => sum + s.total, 0) },
    purchases,
    receipts: receipts.map((r) => ({ id: r.id, date: r.date, mode: r.mode, amount: r.amount })),
    payments: payments.map((p) => ({ id: p.id, date: p.date, mode: p.mode, amount: p.amount })),
    expenses: expenses.map((e) => ({ id: e.id, date: e.date, headLabel: e.headLabel, amount: e.amount })),
    receivables: {
      total: buyers.reduce((sum, p) => sum + Math.max(p.balance, 0), 0),
      overdue30: buyers.reduce((sum, p) => sum + p.overdue30, 0),
      payables,
      partyCountOwing: buyers.filter((p) => p.balance > 0).length,
      buckets,
      topDebtors: [...ageing]
        .sort((a, b) => b.unpaid - a.unpaid)
        .slice(0, 6)
        .map((r) => ({
          id: r.id,
          name: r.name,
          place: r.place ?? "",
          unpaid: r.unpaid,
          overdue30: r.ageing["31-60"] + r.ageing["61-90"] + r.ageing["90+"],
        })),
    },
    liquidity: {
      staffCash: cashHolders.reduce((sum, h) => sum + h.closing, 0),
      bankBalance: banks.reduce((sum, b) => sum + b.balance, 0),
      staffHolders: cashHolders.map((h) => ({ holder: h.holder, name: h.name, closing: h.closing })),
      banks: banks.map((b) => ({ id: b.id, name: b.name, balance: b.balance })),
    },
    stock: {
      godowns: godownRows,
      lowStockItems,
      totalGoodMT: godownRows.reduce((sum, g) => sum + g.totalMT, 0),
      totalDamagedUnits: godownRows.reduce((sum, g) => sum + g.damagedUnits, 0),
    },
    operations: {
      openOrders: openOrderList.length,
      overdueOrders: openOrderList.filter((o) => Boolean(o.deliverBy && o.deliverBy < today)).length,
      activeLorries: lorries.filter((l) => !l.sold).length,
      lorriesMissingDetails: lorries.filter((l) => lorryMissing(l).length > 0).length,
    },
  };
}

export type EmployeeAnalyticsPerson = {
  id: string;
  name: string;
  role: Role;
  designation: string;
  vehicle?: string;
  partiesCount: number;
  godownsCount: number;
  assignedGodownIds: string[];
  areas: string[];
  cashClosing: number;
  loanBalance: number;
  monthlySalary: number;
  targetSales: number;
  targetCollections: number;
};

export type EmployeeAnalyticsData = {
  today: string;
  employees: EmployeeAnalyticsPerson[];
  sales: {
    id: string;
    date: string;
    partyId: string;
    total: number;
    bags: number;
    mt: number;
    createdBy: string;
    assignedTo?: string;
    driverId?: string;
    godownId?: string;
  }[];
  receipts: { id: string; date: string; collectedBy?: string; partyId: string; assignedTo?: string; amount: number }[];
  orders: { id: string; date: string; takenBy: string; godownId?: string; status: string }[];
  attendance: { profileId: string; date: string; status: AttendanceStatus; verified: boolean }[];
};

/** Full period-reactive employee analytics dataset for `/analytics/employees`. */
export async function getEmployeeAnalyticsData(): Promise<EmployeeAnalyticsData> {
  await live();
  const [empList, designations, rawSales, receipts, orders, attendance, cashSummary, godowns, parties, products] = await Promise.all([
    getEmployees(),
    getDesignations(),
    getSales(),
    getReceipts(),
    getOrders(),
    getAllAttendance(),
    getCashSummary(),
    getGodowns(),
    getParties(),
    getProducts(),
  ]);

  const month = today.slice(0, 7);
  const productById = new Map(products.map((p) => [p.id, p]));
  const partyById = new Map(parties.map((p) => [p.id, p]));
  const cashMap = new Map(cashSummary.map((c) => [c.holder, c.closing]));

  const empById = new Map(empList.map((e) => [e.id, e]));
  const activeAdmins = base.profiles.filter((p) => p.role === "owner" && p.active);

  const toPerson = (id: string, name: string, role: Role): EmployeeAnalyticsPerson => {
    const emp = empById.get(id);
    const savedTarget = localTargets().find((t) => t.profileId === id && t.month === month);
    const assignedGodownIds = godowns.filter((g) => g.inCharge?.includes(id)).map((g) => g.id);
    return {
      id,
      name,
      role,
      designation: emp?.designation ?? designations[id] ?? (role === "owner" ? "Admin" : "Staff"),
      vehicle: emp?.vehicle,
      partiesCount: emp?.partiesCount ?? partyById.size ? parties.filter((p) => p.assignedTo === id).length : 0,
      godownsCount: emp?.godownsCount ?? assignedGodownIds.length,
      assignedGodownIds,
      areas: emp?.areas ?? [],
      cashClosing: cashMap.get(id) ?? 0,
      loanBalance: emp?.loanBalance ?? 0,
      monthlySalary: emp?.monthlySalary ?? 0,
      targetSales: savedTarget?.sales ?? 0,
      targetCollections: savedTarget?.collections ?? 0,
    };
  };

  const people: EmployeeAnalyticsPerson[] = [
    ...activeAdmins.map((a) => toPerson(a.id, a.fullName, a.role)),
    ...empList.map((e) => toPerson(e.id, e.fullName, e.role)),
  ];

  const sales = rawSales
    .filter((s) => !s.sample && s.status === "saved")
    .map((s) => {
      const bags = s.lines.reduce((sum, l) => sum + ((productById.get(l.productId)?.unit ?? "bag") === "bag" ? l.qty : 0), 0);
      const mt = s.lines.reduce((sum, l) => sum + toMT(l.qty, productById.get(l.productId)?.unit ?? "bag"), 0);
      const driverId = s.driverId ?? (s.transportMode === "FOR" ? resolveTripVehicle(s)?.driverId : undefined);
      return {
        id: s.id,
        date: s.billDate,
        partyId: s.partyId,
        total: s.total,
        bags,
        mt,
        createdBy: s.createdBy,
        assignedTo: partyById.get(s.partyId)?.assignedTo,
        driverId,
        godownId: s.godownId,
      };
    });

  return {
    today,
    employees: people,
    sales,
    receipts: receipts.map((r) => ({
      id: r.id,
      date: r.date,
      collectedBy: r.collectedBy,
      partyId: r.partyId,
      assignedTo: partyById.get(r.partyId)?.assignedTo,
      amount: r.amount,
    })),
    orders: orders.map((o) => ({
      id: o.id,
      date: o.date,
      takenBy: o.takenBy,
      godownId: o.godownId,
      status: o.status,
    })),
    attendance: attendance.map((a) => ({
      profileId: a.profileId,
      date: a.date,
      status: a.status,
      verified: a.verified,
    })),
  };
}
