"use server";

import { revalidatePath } from "next/cache";
import { canUserOpen } from "@/lib/access";
import { getCurrentUser, getParties, updateParty } from "@/lib/data";

/** People › Sub-dealer mapping: moves a party to a different staff member (or to Office), for owner or permitted users. */
export async function reassignPartyAction(partyId: string, staffId: string): Promise<{ ok: true } | { ok: false; problem: string }> {
  const user = await getCurrentUser();
  if (!canUserOpen(user.role, "/people/mapping", user.accessPaths)) {
    return { ok: false, problem: "You don't have permission for Sub-dealer mapping." };
  }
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
  revalidatePath("/people", "layout");
  revalidatePath(`/parties/${party.id}`);
  return { ok: true };
}
