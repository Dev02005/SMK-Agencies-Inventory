import type { PartyKind } from "@/lib/data/types";

/**
 * The kinds of party we sell to: they get bills, receipts, orders, quotations, a credit limit and ageing. Supplier
 * companies and lorry owners are who we buy from; the cash counter is its own kind.
 */
export const buyerKinds = ["customer", "sub_dealer", "contractor", "builder"] as const satisfies readonly PartyKind[];
export type BuyerKind = (typeof buyerKinds)[number];

export const isBuyer = (kind: unknown): kind is BuyerKind => (buyerKinds as readonly unknown[]).includes(kind);
