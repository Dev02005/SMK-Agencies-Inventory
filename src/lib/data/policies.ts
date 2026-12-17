import "server-only";
import { readRecord, writeRecord } from "./store";
import type { InsurancePolicy } from "./types";

/** The owner's insurance policies and insured or warrantied things bought, from insurance.json (Personal › Insurance). */
const FILE = "insurance.json";

const kinds = new Set(["life", "health", "vehicle", "property", "electronics", "other"]);
const frequencies = new Set(["yearly", "half-yearly", "monthly", "one-time"]);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

function isPolicy(p: unknown): p is InsurancePolicy {
  const x = p as Partial<InsurancePolicy> | null;
  return Boolean(
    x &&
      typeof x.id === "string" &&
      typeof x.title === "string" &&
      kinds.has(x.kind as string) &&
      frequencies.has(x.frequency as string) &&
      isDate(x.nextDue) &&
      typeof x.premium === "number" &&
      typeof x.sumAssured === "number",
  );
}

export function readPolicies(): InsurancePolicy[] {
  const data = readRecord(FILE) as { policies?: unknown[] } | undefined;
  return (Array.isArray(data?.policies) ? data.policies : []).filter(isPolicy).map((p) => ({ ...p, insurer: p.insurer ?? "", policyNo: p.policyNo ?? "" }));
}

/** Call it only inside saving() (store.ts). */
export function writePolicies(policies: InsurancePolicy[]) {
  writeRecord(FILE, {
    about: "The owner's insurance policies, and things bought (electronics) with the day their warranty or insurance ends (Personal > Insurance).",
    policies,
  });
}
