import "server-only";
import { getCatalogueProducts, getParties, getPartyTypes, getToday } from "@/lib/data";
import type { OfferCatalogueItem } from "@/lib/offers";
import { isBuyer } from "@/lib/party-kinds";
import type { OfferParty } from "./offer-form";

/** What the offer form picks from: products by category, brand and type, party types, customers, and today. */
export async function offerFormData() {
  const [catalogue, partyTypes, parties, today] = await Promise.all([getCatalogueProducts(), getPartyTypes(), getParties(), getToday()]);
  const products: OfferCatalogueItem[] = catalogue
    .filter((p) => p.active)
    .sort((a, b) => a.categoryLabel.localeCompare(b.categoryLabel) || a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.name, brand: p.brand, variant: p.variant, category: p.category, categoryLabel: p.categoryLabel }));
  const buyers: OfferParty[] = parties
    .filter((p) => isBuyer(p.kind))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({ id: p.id, name: p.name, place: p.place }));
  return { products, partyTypes, parties: buyers, today };
}
