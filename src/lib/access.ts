import type { Role } from "@/lib/data/types";
import { allRoles } from "@/lib/labels";

/**
 * Who may open each part of the app, by path; the longest matching path wins and anything not listed (Home,
 * Notifications, More, Settings › Account) is open to everyone signed in. proxy.ts checks it before any page renders
 * and the navigation shows the same, so a link nobody can use never appears.
 */
const access: [path: string, roles: Role[]][] = [
  ["/sales/lorries", ["owner"]],
  ["/sales/suspense", ["owner"]],
  ["/sales", ["owner", "office", "field", "godown"]],
  ["/orders", ["owner", "office", "field", "godown"]],
  // Closed by default for everyone but the owner: the owner turns it on per staff member in People › access.
  ["/leads", []],
  ["/quotations", ["owner", "office", "field"]],
  // The Customer app: what customers, dealers and sub-dealers see in their portal. Banners stay the owner's.
  ["/customer-app/banners", ["owner"]],
  ["/customer-app", ["owner", "office"]],
  ["/purchases/lorries", ["owner"]],
  ["/purchases", ["owner", "office", "godown"]],
  ["/money/payments", ["owner", "office"]],
  ["/money/cash", ["owner", "office", "field"]],
  ["/money/expenses", ["owner", "office"]],
  ["/money/ageing", ["owner", "office"]],
  ["/money/banks", ["owner", "office"]],
  ["/money", ["owner", "office", "field"]],
  ["/parties", ["owner", "office", "field"]],
  ["/stock/lorries", ["owner"]],
  ["/stock", ["owner", "office", "godown"]],
  // Closed by default: admin allocates Sub-dealer mapping per account during creation or editing.
  ["/people/mapping", []],
  ["/people", ["owner"]],
  ["/fleet", ["owner"]],
  ["/analytics", ["owner", "office"]],
  ["/reports", ["owner", "office"]],
  ["/personal", ["owner"]],
  ["/settings/users", ["owner"]],
  ["/settings/backups", ["owner"]],
  ["/settings/banners", ["owner"]],
  ["/api/settings/backups", ["owner"]],
  ["/settings/firm", ["owner", "office"]],
  ["/settings/godowns", ["owner", "office"]],
  ["/settings/products", ["owner", "office"]],
  ["/settings/reminders", ["owner", "office"]],
  ["/settings/expense-heads", ["owner", "office"]],
  ["/settings/lists", ["owner", "office"]],
];

export type AccessModule = { path: string; label: string; group: "Sales" | "Inventory" | "Money" | "Customers" | "Team" | "Insights & Private" | "Settings"; hint: string };

/** Assignable app screens/modules for per-user access control (always-open Home/Account/Notifications excluded). */
export const ACCESS_MODULES: AccessModule[] = [
  { path: "/sales", label: "Godown sales", group: "Sales", hint: "View & bill godown sales" },
  { path: "/sales/lorries", label: "Lorry sales", group: "Sales", hint: "Direct lorry dispatches & updates" },
  { path: "/sales/suspense", label: "Suspense loads", group: "Sales", hint: "Unassigned truck loads" },
  { path: "/orders", label: "Orders", group: "Sales", hint: "Customer orders & dispatch status" },
  { path: "/leads", label: "Leads", group: "Sales", hint: "Log finds from the field; owner converts to a party" },
  { path: "/quotations", label: "Quotations", group: "Sales", hint: "Create & share quotations" },
  { path: "/customer-app", label: "Customer app", group: "Customers", hint: "Products, categories, prices, stock & banners customers see" },
  { path: "/purchases", label: "Purchases", group: "Inventory", hint: "Godown inward purchases" },
  { path: "/purchases/lorries", label: "Lorry purchases", group: "Inventory", hint: "Company lorry purchases" },
  { path: "/money", label: "Receipts & payments", group: "Money", hint: "Receipts & party ledger" },
  { path: "/money/payments", label: "Payments", group: "Money", hint: "Outgoing supplier payments" },
  { path: "/money/cash", label: "Staff cash", group: "Money", hint: "Daily cash books & balances" },
  { path: "/money/expenses", label: "Expenses", group: "Money", hint: "Record & view expenses" },
  { path: "/money/ageing", label: "Ageing & reminders", group: "Money", hint: "Overdue receivables & reminders" },
  { path: "/money/banks", label: "Banks", group: "Money", hint: "Bank accounts & statements" },
  { path: "/parties", label: "Parties", group: "Customers", hint: "Customers, sub-dealers & suppliers" },
  { path: "/stock", label: "Stock", group: "Inventory", hint: "Godown stock & movements" },
  { path: "/stock/lorries", label: "Lorry stock", group: "Inventory", hint: "Unsold stock on lorries" },
  { path: "/people", label: "People", group: "Team", hint: "Staff, roles, access & activity" },
  { path: "/people/mapping", label: "Sub-dealer mapping", group: "Team", hint: "Allocate sub-dealer parties to this employee" },
  { path: "/fleet", label: "Fleet", group: "Team", hint: "Drivers, rented vehicles, trips, freight & GPS" },
  { path: "/analytics", label: "Analytics", group: "Insights & Private", hint: "ERP charts & KPI insights" },
  { path: "/reports", label: "Reports", group: "Insights & Private", hint: "Daybook, sales, ageing & exports" },
  { path: "/personal", label: "Personal", group: "Insights & Private", hint: "Chits, rents, personal banks" },
  { path: "/settings/firm", label: "Settings › Firm", group: "Settings", hint: "Firm names, GSTIN & addresses" },
  { path: "/settings/godowns", label: "Settings › Godowns", group: "Settings", hint: "Godowns & linked items" },
  { path: "/settings/reminders", label: "Settings › Reminders", group: "Settings", hint: "Reminder templates & schedules" },
  { path: "/settings/expense-heads", label: "Settings › Expense heads", group: "Settings", hint: "Manage expense categories" },
  { path: "/settings/lists", label: "Settings › Lists", group: "Settings", hint: "Party types, regions, rent drivers" },
  { path: "/settings/users", label: "Settings › Users & roles", group: "Settings", hint: "Add & manage login users" },
  { path: "/settings/backups", label: "Settings › Backups", group: "Settings", hint: "Database snapshots & downloads" },
];

const ALL_MODULE_PATHS = new Set(ACCESS_MODULES.map((m) => m.path));

const matches = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

function matchedAccessEntry(pathname: string): [string, Role[]] | undefined {
  let best: [string, Role[]] | undefined;
  for (const entry of access) if (matches(pathname, entry[0]) && (!best || entry[0].length > best[0].length)) best = entry;
  return best;
}

/** Filters an untrusted/saved list down to valid module paths. */
export function cleanAccessPaths(paths: unknown): string[] | undefined {
  if (!Array.isArray(paths)) return undefined;
  // Settings › Products moved to the Customer app: whoever could open it keeps it there.
  const moved = paths.map((p) => (p === "/settings/products" ? "/customer-app" : p));
  return [...new Set(moved.filter((p): p is string => typeof p === "string" && ALL_MODULE_PATHS.has(p)))];
}

/** The default assignable module paths for a given role. */
export function defaultPathsForRole(role: Role): string[] {
  return ACCESS_MODULES.filter((m) => canOpen(role, m.path)).map((m) => m.path);
}

/** The roles that may open this path. */
export function rolesFor(pathname: string): Role[] {
  return matchedAccessEntry(pathname)?.[1] ?? allRoles;
}

/** Whether someone with this role may open the path. The owner may open everything (and previews the rest with View as). */
export function canOpen(role: Role, pathname: string): boolean {
  return role === "owner" || rolesFor(pathname).includes(role);
}

/** Explicit per-person sub-dealer mapping permission (dynamic via `accessPaths`, never granted by default). */
export function hasMappingPermission(person: { accessPaths?: string[] }): boolean {
  return Boolean(person.accessPaths?.includes("/people/mapping"));
}

/** Checks per-user custom `accessPaths` first when defined, otherwise falls back to role defaults (`canOpen`). */
export function canUserOpen(role: Role, pathname: string, accessPaths?: string[]): boolean {
  if (!accessPaths) return canOpen(role, pathname);
  const entry = matchedAccessEntry(pathname);
  if (!entry) return true;
  const matchedPath = entry[0] === "/api/settings/backups" ? "/settings/backups" : entry[0];
  return accessPaths.includes(matchedPath);
}
