export type PublicCardCopy = {
  title: string;
  text: string;
};

export type StaffAccessRole = "office" | "field" | "godown";

export type EmployeeAccessConfig = {
  allowDirectory: boolean;
  allowedRoles: StaffAccessRole[];
  blockedStaffIds: string[];
};

export type CustomerAccessConfig = {
  enabled: boolean;
  blockedKinds: string[];
  blockedPartyIds: string[];
  requirePinChange: boolean;
};

export type EmployeePublicCopy = {
  headline: string;
  subtitle: string;
  cards: [PublicCardCopy, PublicCardCopy, PublicCardCopy];
  access: EmployeeAccessConfig;
};

export type CustomerPublicCopy = {
  headline: string;
  subtitle: string;
  cards: [PublicCardCopy, PublicCardCopy, PublicCardCopy];
  access: CustomerAccessConfig;
};

export type AppNameSaved = {
  name: string;
  shortName: string;
  tagline: string;
  proprietor: string;
  employee: EmployeePublicCopy;
  customer: CustomerPublicCopy;
};

/** The app's own name (sign-in, tabs, install name); bills and quotations keep the firm's name (Settings › Firm details). */
export const DEFAULT_APP_NAME = "SKA One Trade";
export const DEFAULT_SHORT_NAME = "SKA One";
export const DEFAULT_TAGLINE = "Cement and steel, wholesale and retail";
export const ALL_STAFF_ACCESS_ROLES: StaffAccessRole[] = ["office", "field", "godown"];

export const DEFAULT_EMPLOYEE_ACCESS: EmployeeAccessConfig = {
  allowDirectory: true,
  allowedRoles: [...ALL_STAFF_ACCESS_ROLES],
  blockedStaffIds: [],
};

export const DEFAULT_CUSTOMER_ACCESS: CustomerAccessConfig = {
  enabled: true,
  blockedKinds: [],
  blockedPartyIds: [],
  requirePinChange: false,
};

export const DEFAULT_EMPLOYEE_PUBLIC: EmployeePublicCopy = {
  headline: "Every shipment, *flawlessly* managed.",
  subtitle: "",
  cards: [
    { title: "Multi-Godown Inventory", text: "" },
    { title: "Wholesale & Retail Billing", text: "Instant counter sales, wholesale orders & owner price approval workflow" },
    { title: "Mill Dispatches & Fleet", text: "Direct mill lorry shipments, freight tracking & driver cash management" },
  ],
  access: DEFAULT_EMPLOYEE_ACCESS,
};

export const DEFAULT_CUSTOMER_PUBLIC: CustomerPublicCopy = {
  headline: "Your account, *always* in reach.",
  subtitle: "For our customers, sub-dealers, contractors and builders: your bills, payments and balance, any time.",
  cards: [
    { title: "Every bill", text: "Godown and lorry bills with their items and totals" },
    { title: "Payments & balance", text: "Each payment you made and what is still due" },
    { title: "Your statement", text: "Download your account statement as PDF or Excel" },
  ],
  access: DEFAULT_CUSTOMER_ACCESS,
};

export function isEmployeeSignInAllowed(person: { id: string; role: string }, access: EmployeeAccessConfig): boolean {
  if (person.role === "owner") return true;
  if (person.role !== "office" && person.role !== "field" && person.role !== "godown") return false;
  return access.allowedRoles.includes(person.role) && !access.blockedStaffIds.includes(person.id);
}

export function isCustomerSignInAllowed(party: { id: string; kind: string }, access: CustomerAccessConfig): boolean {
  return access.enabled && !access.blockedKinds.includes(party.kind) && !access.blockedPartyIds.includes(party.id);
}
