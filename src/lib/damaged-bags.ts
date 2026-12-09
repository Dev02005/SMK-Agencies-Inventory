/**
 * Damaged bags noted on a purchase (godown or lorry), optional: per cement item, how many came torn and how many
 * clotted (set hard). On a godown purchase each kind goes into the godown as its own stock line ("Maha PPC (Torn)",
 * "Maha PPC (Clotted)"), apart from the good stock; on a lorry purchase they are a note.
 */
export type DamagedBags = { productId: string; torn: number; clotted: number }[];

/** The two kinds of damaged bag, each kept as its own stock line. */
export type DamageKind = "torn" | "clotted";

/**
 * Which stock line a movement belongs to: "" for good stock, "torn" or "clotted", or "damaged" for bags saved before
 * torn and clotted were kept apart.
 */
export type DamageLine = "" | DamageKind | "damaged";
export const damageLine = (m: { damaged?: boolean; damage?: DamageKind }): DamageLine => (m.damaged ? (m.damage ?? "damaged") : "");

const damageLabels: Record<Exclude<DamageLine, "">, string> = { torn: "Torn", clotted: "Clotted", damaged: "Damaged" };
/** "Torn", "Clotted" or "Damaged"; empty for good stock. */
export const damageLabel = (line: DamageLine) => (line ? damageLabels[line] : "");
/** "Maha PPC (Torn)", "Maha PPC (Clotted)"; the plain name for good stock. */
export const withDamage = (name: string, line: DamageLine) => (line ? `${name} (${damageLabels[line]})` : name);

/** Whole bags, 0 when empty. NaN for anything that isn't a whole number of bags. */
const bags = (v: unknown) => {
  if (v === undefined || v === null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isInteger(n) && n >= 0 ? n : NaN;
};

/**
 * Checks damaged bags against the purchase's items: only items sold in bags, whole numbers, and no more torn plus
 * clotted than came. Returns the rows worth keeping (none when nothing was damaged), or the problem to show.
 */
export function checkDamaged(
  input: unknown,
  lines: { productId: string; qty: number }[],
  isBagItem: (productId: string) => boolean,
  nameOf: (productId: string) => string = () => "that item",
): DamagedBags | string {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) return "Check the damaged bags.";
  const out: DamagedBags = [];
  for (const row of input as { productId?: unknown; torn?: unknown; clotted?: unknown }[]) {
    const productId = typeof row?.productId === "string" ? row.productId : "";
    const torn = bags(row?.torn);
    const clotted = bags(row?.clotted);
    if (Number.isNaN(torn) || Number.isNaN(clotted)) return "Damaged bags are whole numbers.";
    if (torn === 0 && clotted === 0) continue;
    const came = lines.filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0);
    if (!came || !isBagItem(productId)) return "Damaged bags can only be noted for cement items on this purchase.";
    if (torn + clotted > came) return `${nameOf(productId)}: torn and clotted bags come to more than the ${came} bags that came.`;
    const same = out.find((d) => d.productId === productId);
    if (same) {
      same.torn += torn;
      same.clotted += clotted;
    } else out.push({ productId, torn, clotted });
  }
  return out;
}

/** "12 torn, 3 clotted" for all items together; empty when none. */
export function describeDamaged(damaged: DamagedBags | undefined) {
  const torn = (damaged ?? []).reduce((s, d) => s + d.torn, 0);
  const clotted = (damaged ?? []).reduce((s, d) => s + d.clotted, 0);
  return [torn && `${torn} torn`, clotted && `${clotted} clotted`].filter(Boolean).join(", ");
}
