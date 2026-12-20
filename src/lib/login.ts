import "server-only";
import { getSignInPeople } from "@/lib/data";
import { mobileOf } from "@/lib/mobile";
import { isCode } from "@/lib/password-rules";
import { checkPassword } from "@/lib/passwords";

/** Other numbers the owner signs in with: OWNER_ALT_MOBILES, comma-separated, 10 digits each. */
const ownerAltMobiles = () =>
  (process.env.OWNER_ALT_MOBILES ?? "")
    .split(",")
    .map((m) => mobileOf(m))
    .filter((m) => m.length === 10);

/** The person a login ID belongs to: their mobile number (with or without +91) or their email. */
async function personFor(loginId: string) {
  const id = loginId.trim();
  if (!id) return null;
  const lower = id.toLowerCase();
  const email = id.includes("@") ? lower : undefined;
  const mobile = email ? undefined : mobileOf(id);
  const people = await getSignInPeople();
  return (
    people.find((p) => {
      if (email) return p.email?.toLowerCase() === email;
      if (mobile && mobile.length === 10) {
        if (mobileOf(p.mobile) === mobile) return true;
        // The owner may also sign in with other numbers kept in OWNER_ALT_MOBILES (.env.local; never in the code).
        if (p.role === "owner" && ownerAltMobiles().includes(mobile)) return true;
      }
      // Flexible matching for names and usernames
      const pName = p.fullName.toLowerCase();
      if (pName === lower || p.id.toLowerCase() === lower) return true;
      if (pName.split(/\s+/).includes(lower)) return true;
      if (lower.length >= 3 && pName.includes(lower)) return true;
      if ((lower === "owner" || lower === "admin") && p.role === "owner") return true;
      return false;
    }) ?? null
  );
}

/**
 * The account a sign-in attempt counts against: the person the login resolves to (however it was typed: number,
 * email or name), else the typed text, so wrong tries can't be spread over several spellings of one account.
 */
export async function loginAccount(loginId: string): Promise<string> {
  const person = await personFor(loginId);
  if (person) return `person:${person.id}`;
  const text = loginId.trim().toLowerCase();
  const mobile = text.includes("@") ? "" : mobileOf(text);
  return `unknown:${mobile && mobile.length === 10 ? mobile : text}`;
}

/** Sign-in step 1: whose number this is, so the screen can greet them by name before asking for their code. */
export async function findPerson(loginId: string): Promise<{ name: string; initials: string; designation: string } | null> {
  const person = await personFor(loginId);
  if (!person) return null;
  return { name: person.fullName, initials: person.initials, designation: person.designation };
}

/**
 * Sign-in step 2: who is signing in, or null. Everyone, the owner too, signs in with their mobile number or email and
 * a 6-digit code: 000000 to start with; once they set their own (Settings › Account) only that works.
 */
export async function findLogin(loginId: string, password: string): Promise<{ id: string; role: string; accessPaths?: string[] } | null> {
  if (!isCode(password)) return null;
  const person = await personFor(loginId);
  return person && checkPassword(person, password) ? { id: person.id, role: person.role, accessPaths: person.accessPaths } : null;
}
