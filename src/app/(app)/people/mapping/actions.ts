"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, getParties, updateParty } from "@/lib/data";

/** People › Sub-dealer mapping: moves a party to a different staff member (or to Office), owner and office only. */
export async function reassignPartyAction(partyId: string, staffId: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (user.role !== "owner" && user.role !== "office") return { ok: false, problem: "Only the owner and the office can reassign parties." };
  const party = (await getParties()).find((p) => p.id === String(partyId));
  if (!party) return { ok: false, problem: "This party is no longer there." };
  const ok = await updateParty(party.id, {
    name: party.name,
    kind: party.kind,
    place: party.place,
    region: party.region,
    mobile: party.mobile,
    email: party.email,
    gstin: party.gstin,
    creditLimit: party.creditLimit,
    openingBalance: party.openingBalance,
    assignedTo: staffId || undefined,
    brands: party.brands,
  });
  if (!ok) return { ok: false, problem: "Couldn't reassign this party." };
  revalidatePath("/people/mapping");
  revalidatePath(`/parties/${party.id}`);
  revalidatePath("/people/targets");
  return { ok: true };
}
