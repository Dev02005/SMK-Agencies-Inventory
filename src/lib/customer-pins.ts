import "server-only";
import { readRecord, saving, writeRecord } from "@/lib/data/store";
import { mobileOf } from "@/lib/mobile";
import { hashMatches, hashSecret } from "@/lib/passwords";

/**
 * Customer portal PINs. A party first signs in with their mobile number as the PIN; the portal then asks them to set
 * their own 6-digit PIN, kept here as a salted hash (never the PIN) in the customer-pins.json record. Deleting a
 * party's line puts them back on their mobile number.
 */
const FILE = "customer-pins.json";

function savedPins(): Record<string, string> {
  const saved = (readRecord(FILE) as { pins?: Record<string, unknown> } | undefined)?.pins ?? {};
  return Object.fromEntries(Object.entries(saved).filter((e): e is [string, string] => typeof e[1] === "string" && e[1].includes(":")));
}

/** Whether the party has set their own PIN (until then the portal keeps asking them to). */
export function hasOwnPin(partyId: string) {
  return Boolean(savedPins()[partyId]);
}

/** Ids of parties who have set their own custom PIN (all other buyers use their mobile number as PIN). */
export function customPinPartyIds(): string[] {
  return Object.keys(savedPins());
}

/** Their own PIN once set; before that, only their 10-digit mobile number. */
export function checkCustomerPin(party: { id: string; mobile?: string }, pin: string) {
  const saved = savedPins()[party.id];
  if (saved) return hashMatches(pin, saved);
  const mobile = mobileOf(party.mobile ?? "");
  return mobile.length === 10 && pin === mobile;
}

export async function setCustomerPin(partyId: string, pin: string) {
  const hashed = hashSecret(pin);
  await saving(() =>
    writeRecord(FILE, {
      about: "Customer portal PINs, as salted hashes (never the PINs). Delete a line to put that party back on their mobile number.",
      pins: { ...savedPins(), [partyId]: hashed },
    }),
  );
}

/** Removes a party's custom PIN so their default 10-digit mobile number works as their PIN again. */
export async function resetCustomerPin(partyId: string): Promise<boolean> {
  return saving(() => {
    const pins = savedPins();
    if (!pins[partyId]) return false;
    delete pins[partyId];
    writeRecord(FILE, {
      about: "Customer portal PINs, as salted hashes (never the PINs). Delete a line to put that party back on their mobile number.",
      pins,
    });
    return true;
  });
}
