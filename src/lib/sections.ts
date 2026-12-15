import type { LucideIcon } from "lucide-react";
import {
  CalendarCheck,
  ChartColumn,
  ChartSpline,
  ClipboardList,
  FileText,
  FolderOpen,
  Fuel,
  HandCoins,
  Hourglass,
  House,
  IdCard,
  IndianRupee,
  Landmark,
  LayoutGrid,
  Lock,
  MapPinned,
  Package,
  ReceiptText,
  Settings,
  Smartphone,
  Store,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { canUserOpen, rolesFor } from "@/lib/access";
import { allRoles } from "@/lib/labels";
import type { Role } from "@/lib/data/types";

/** Module icon colours from the design plan: blue sales, green money, amber stock, teal fleet, purple personal. */
export type Tone = "blue" | "green" | "amber" | "teal" | "purple" | "grey";

export type Section = {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: Tone;
  /** Who sees this section in the navigation: the same roles that may open it (lib/access.ts). */
  roles: Role[];
  action?: { label: string; href: string };
};

const everyone = allRoles;

export const home: Section = {
  href: "/",
  title: "Home",
  description: "Today's business at a glance",
  icon: House,
  tone: "blue",
  roles: everyone,
};

const sections: Section[] = [
  {
    href: "/sales",
    title: "Sales",
    description: "Cement and steel bills, lorry sales, discounts and transport",
    icon: ReceiptText,
    tone: "blue",
    roles: rolesFor("/sales"),
    action: { label: "New sale", href: "/sales/new" },
  },
  {
    href: "/orders",
    title: "Orders",
    description: "Orders dashboard and pending orders",
    icon: ClipboardList,
    tone: "blue",
    action: { label: "New order", href: "/orders/new" },
    roles: rolesFor("/orders"),
  },
  {
    href: "/leads",
    title: "Leads",
    description: "Prospects staff found in the field, ready for the owner to review",
    icon: MapPinned,
    tone: "blue",
    action: { label: "New lead", href: "/leads/new" },
    roles: rolesFor("/leads"),
  },
  {
    href: "/quotations",
    title: "Quotations",
    description: "Quotations and estimates in the SKA format",
    icon: FileText,
    tone: "blue",
    roles: rolesFor("/quotations"),
    action: { label: "New quotation", href: "/quotations/new" },
  },
  {
    href: "/customer-app",
    title: "Customer app",
    description: "What customers see: products, categories, prices, stock and banners",
    icon: Smartphone,
    tone: "blue",
    roles: rolesFor("/customer-app"),
    action: { label: "Add product", href: "/customer-app/products/new" },
  },
  {
    href: "/purchases",
    title: "Purchases",
    description: "Company lorries bought; their stock goes into the godown",
    icon: ShoppingCart,
    tone: "blue",
    roles: rolesFor("/purchases"),
    action: { label: "New purchase", href: "/purchases/new" },
  },
  {
    href: "/money",
    title: "Receipts & payments",
    description: "Money received from parties and paid to companies",
    icon: Wallet,
    tone: "green",
    roles: rolesFor("/money"),
    action: { label: "New receipt", href: "/money/receipts/new" },
  },
  {
    href: "/money/cash",
    title: "Staff cash",
    description: "Daily cash book for each employee",
    icon: HandCoins,
    tone: "green",
    roles: rolesFor("/money/cash"),
  },
  {
    href: "/money/expenses",
    title: "Expenses",
    description: "Rent, driver payments, salaries and more",
    icon: Fuel,
    tone: "green",
    roles: rolesFor("/money/expenses"),
    action: { label: "New expense", href: "/money/expenses/new" },
  },
  {
    href: "/money/ageing",
    title: "Ageing & reminders",
    description: "Who owes what, for how long, and payment reminders",
    icon: Hourglass,
    tone: "green",
    roles: rolesFor("/money/ageing"),
  },
  {
    href: "/money/banks",
    title: "Banks",
    description: "Bank balances and every entry in and out",
    icon: Landmark,
    tone: "green",
    roles: rolesFor("/money/banks"),
  },
  {
    href: "/parties",
    title: "Parties",
    description: "Customers, sub-dealers, companies and ledgers",
    icon: Users,
    tone: "amber",
    roles: rolesFor("/parties"),
    action: { label: "New party", href: "/parties/new" },
  },
  {
    href: "/stock",
    title: "Stock",
    description: "Godown stock and movements",
    icon: Package,
    tone: "amber",
    roles: rolesFor("/stock"),
    action: { label: "New purchase", href: "/purchases/new" },
  },
  {
    href: "/people",
    title: "People",
    description: "Staff, tours, targets and salary",
    icon: IdCard,
    tone: "amber",
    roles: rolesFor("/people"),
  },
  {
    href: "/attendance",
    title: "Attendance",
    description: "Mark your attendance for today; the owner verifies it",
    icon: CalendarCheck,
    tone: "amber",
    roles: everyone,
  },
  {
    href: "/fleet",
    title: "Fleet",
    description: "Our and rented drivers with their trips, then vans, lorries, renewals and GPS",
    icon: Truck,
    tone: "amber",
    roles: rolesFor("/fleet"),
  },
  {
    href: "/analytics",
    title: "Analytics",
    description: "Sales trends, collections, stock and ERP insights",
    icon: ChartSpline,
    tone: "purple",
    roles: rolesFor("/analytics"),
  },
  {
    href: "/reports",
    title: "Reports",
    description: "Daybook, ledgers, ageing and Excel exports",
    icon: ChartColumn,
    tone: "purple",
    roles: rolesFor("/reports"),
  },
  {
    href: "/personal",
    title: "Personal",
    description: "Chits, rents, insurance, banks and notes",
    icon: Lock,
    tone: "teal",
    roles: rolesFor("/personal"),
  },
  {
    href: "/settings",
    title: "Settings",
    description: "Your account and password, install the app, firm, godowns and users",
    icon: Settings,
    tone: "grey",
    roles: everyone,
  },
];

const byHref = (href: string) => sections.find((s) => s.href === href)!;

/** Desktop sidebar groups. */
/** The sidebar's groups; when the sidebar is narrowed, each named group shows as its own icon with its pages beside it. */
export const sidebarGroups: { label?: string; icon?: LucideIcon; items: Section[] }[] = [
  { items: [home] },
  { label: "Sales", icon: Store, items: ["/sales", "/orders", "/leads", "/quotations", "/customer-app", "/purchases"].map(byHref) },
  { label: "Money", icon: IndianRupee, items: ["/money", "/money/cash", "/money/expenses", "/money/ageing"].map(byHref) },
  { label: "Records", icon: FolderOpen, items: ["/stock", "/parties", "/attendance", "/people", "/fleet"].map(byHref) },
  { label: "Insights", icon: ChartColumn, items: ["/analytics", "/reports"].map(byHref) },
  { label: "Private", icon: Lock, items: [byHref("/personal")] },
  { items: [byHref("/settings")] },
];

export type Tab = { href: string; title: string; icon: LucideIcon };

/** Four tabs per role on phones (the fifth is always More), from the design plan. */
export const roleTabs: Record<Role, Tab[]> = {
  owner: [
    { href: "/", title: "Home", icon: House },
    { href: "/sales", title: "Sales", icon: ReceiptText },
    { href: "/money", title: "Money", icon: Wallet },
    { href: "/parties", title: "Parties", icon: Users },
  ],
  office: [
    { href: "/", title: "Home", icon: House },
    { href: "/sales", title: "Sales", icon: ReceiptText },
    { href: "/money", title: "Money", icon: Wallet },
    { href: "/parties", title: "Parties", icon: Users },
  ],
  godown: [
    { href: "/", title: "Today", icon: House },
    { href: "/stock", title: "Stock", icon: Package },
    { href: "/purchases", title: "Purchases", icon: ShoppingCart },
    { href: "/orders", title: "Orders", icon: ClipboardList },
  ],
  field: [
    { href: "/", title: "Today", icon: House },
    { href: "/money", title: "Collections", icon: Wallet },
    { href: "/parties", title: "Parties", icon: Users },
    { href: "/orders", title: "Orders", icon: ClipboardList },
  ],
  // Drivers don't sign in.
  driver: [],
};

export const moreTab: Tab = { href: "/more", title: "More", icon: LayoutGrid };

export const quickAddItems: { label: string; href: string; icon: LucideIcon; tone: Tone; roles: Role[] }[] = [
  { label: "New sale", href: "/sales/new", icon: ReceiptText, tone: "blue", roles: ["owner", "office", "field", "godown"] },
  { label: "Receipt", href: "/money/receipts/new", icon: Wallet, tone: "green", roles: ["owner", "office", "field"] },
  { label: "Payment", href: "/money/payments/new", icon: HandCoins, tone: "green", roles: ["owner", "office"] },
  { label: "Quotation", href: "/quotations/new", icon: FileText, tone: "blue", roles: ["owner", "office", "field"] },
  { label: "Purchase", href: "/purchases/new", icon: ShoppingCart, tone: "blue", roles: ["owner", "office", "godown"] },
  { label: "New party", href: "/parties/new", icon: Users, tone: "amber", roles: ["owner", "office", "field"] },
  { label: "Expense", href: "/money/expenses/new", icon: Fuel, tone: "green", roles: ["owner", "office"] },
  { label: "Order", href: "/orders/new", icon: ClipboardList, tone: "blue", roles: ["owner", "office", "field"] },
];

export function visibleSections(role: Role, accessPaths?: string[]): Section[] {
  return sections.filter((s) => canUserOpen(role, s.href, accessPaths));
}

/** Bottom bar tabs for mobile widths, filtered to screens the user can access. */
export function tabsForUser(role: Role, accessPaths?: string[]): Tab[] {
  if (!accessPaths) return roleTabs[role];
  const baseTabs = roleTabs[role].filter((t) => canUserOpen(role, t.href, accessPaths));
  if (baseTabs.length >= 4) return baseTabs.slice(0, 4);
  const picked = new Set(baseTabs.map((t) => t.href));
  for (const s of visibleSections(role, accessPaths)) {
    if (baseTabs.length >= 4) break;
    if (!picked.has(s.href)) {
      baseTabs.push({ href: s.href, title: s.title, icon: s.icon });
      picked.add(s.href);
    }
  }
  return baseTabs;
}

/** The most specific nav href that matches the current path ("/money/cash" beats "/money"). */
export function activeHref(pathname: string, hrefs: string[]): string | undefined {
  return hrefs
    .filter((href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/")))
    .sort((a, b) => b.length - a.length)[0];
}

/**
 * One colour per sidebar category: Home and Sales blue, Money green, Records (Parties, Stock, People, Fleet) saffron,
 * Insights (Analytics, Reports) purple, Private teal, Settings grey. Red stays for warnings only.
 */
/** Just the colour of a category, for icons and dots (the sidebar). */
export const toneText: Record<Tone, string> = {
  blue: "text-accent",
  green: "text-good",
  amber: "text-warning",
  teal: "text-teal",
  purple: "text-purple",
  grey: "text-ink-secondary",
};
export const toneDot: Record<Tone, string> = { blue: "bg-accent", green: "bg-good", amber: "bg-warning", teal: "bg-teal", purple: "bg-purple", grey: "bg-ink-tertiary" };

export const toneClasses: Record<Tone, string> = {
  blue: "bg-accent-soft text-accent",
  green: "bg-good-soft text-good",
  amber: "bg-warning-soft text-warning",
  teal: "bg-teal/10 text-teal",
  purple: "bg-purple/10 text-purple",
  grey: "bg-hairline text-ink-secondary",
};
