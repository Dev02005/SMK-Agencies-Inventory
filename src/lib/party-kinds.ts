/**
 * Party types. Three kinds have their own rules and are fixed: the cash counter, supplier companies and lorry owners
 * (who we buy from). Every other kind is a type of party we sell to (bills, receipts, orders, quotations, a credit
 * limit and ageing), taken from the saved list the owner and office keep in Settings > Lists > Party types.
 *
 * A type's value is what a party stores as its `kind`. The first types keep their old values (customer, sub_dealer…)
 * so parties saved before the list existed still match; a type added in the app is stored by its name.
 */
export const fixedKinds = ["cash", "company", "lorry_owner"] as const;

/** Any party type we sell to: one of the saved types. */
export type BuyerKind = string;

export const isBuyer = (kind: unknown): kind is BuyerKind =>
  typeof kind === "string" && kind.trim() !== "" && !(fixedKinds as readonly string[]).includes(kind);

/** The list until the owner changes it. */
export const defaultPartyTypes = ["customer", "sub_dealer", "contractor", "builder", "mason"];

const builtInLabels: Record<string, string> = {
  cash: "Cash",
  customer: "Customer",
  sub_dealer: "Sub-dealer",
  contractor: "Contractor",
  builder: "Builder",
  mason: "Mason",
  company: "Supplier company",
  lorry_owner: "Lorry owner",
};

/** "Sub-dealer" for sub_dealer; a type added in the app is its own name. */
export const partyKindLabel = (kind: string): string => builtInLabels[kind] ?? kind;

/** "Sub-dealers", "Masons": the heading of a group of parties. */
export const partyKindPlural = (kind: string): string => {
  const label = partyKindLabel(kind);
  return /s$/i.test(label) ? label : `${label}s`;
};

export type PartyType = { value: string; label: string };
