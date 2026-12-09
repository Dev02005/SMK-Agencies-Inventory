import type { SelectOption } from "@/components/ui/select";
import type { Party } from "@/lib/data/types";
import { defaultPartyTypes, isBuyer, partyKindLabel, partyKindPlural } from "@/lib/party-kinds";

// Cash first, then the starting types in their order, then types added in the app A to Z.
const rank = (kind: string) => (kind === "cash" ? -1 : defaultPartyTypes.includes(kind) ? defaultPartyTypes.indexOf(kind) : defaultPartyTypes.length);

/**
 * Party picker rows: Cash customer first, then one group per party type ("Customers", "Sub-dealers", "Masons"…) that opens when tapped.
 * Other kinds (companies, lorry owners) are left out; `label` lets a form show more than the name.
 */
export function partyOptions(
  parties: (Pick<Party, "id" | "name" | "place" | "kind"> & { mobile?: string })[],
  label: (p: Pick<Party, "name" | "place">) => string = (p) => p.name,
): SelectOption[] {
  return parties
    .filter((p) => p.kind === "cash" || isBuyer(p.kind))
    .sort((a, b) => rank(a.kind) - rank(b.kind) || (rank(a.kind) === defaultPartyTypes.length ? partyKindLabel(a.kind).localeCompare(partyKindLabel(b.kind)) : 0))
    // The search box also finds a party by mobile number.
    .map((p) => ({ value: p.id, label: label(p), hint: p.place, group: p.kind === "cash" ? undefined : partyKindPlural(p.kind), keywords: p.mobile }));
}
