import "server-only";
import { getCatalogueProducts, getParties, getPartyTypes, getToday } from "@/lib/data";
import { isBuyer } from "@/lib/party-kinds";
import type { OfferParty, OfferProduct } from "./offer-form";

/** What the offer form picks from: products by category, party types, customers, and today. */
export async function offerFormData() {
  const [catalogue, partyTypes, parties, today] = await Promise.all([getCatalogueProducts(), getPartyTypes(), getParties(), getToday()]);
  const products: OfferProduct[] = catalogue
    .filter((p) => p.active)
    .sort((a, b) => a.categoryLabel.localeCompare(b.categoryLabel) || a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.name, group: p.categoryLabel }));
  const buyers: OfferParty[] = parties
    .filter((p) => isBuyer(p.kind))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.name, place: p.place }));
  return { products, partyTypes, parties: buyers, today };
}
