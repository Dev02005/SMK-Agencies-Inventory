import type { PartyType } from "@/lib/party-kinds";

/**
 * Parties › Import from Excel: turns the rows of one or more sheets into parties to add. The header row is the first
 * with a "name" column; the other columns are found by their headings (village / area / place, phone / mobile /
 * contact, type). Rows are checked against each other and against the parties already saved.
 */

export type ImportStatus = "add" | "merge" | "exists" | "skip";

export type ImportRow = {
  key: string;
  /** Which file and row it came from: "SKA GARA.xlsx · row 7". */
  source: string;
  name: string;
  place: string;
  /** 10 digits, or "" when the sheet has none (or one that isn't 10 digits). */
  mobile: string;
  /** A party type's value (customer, sub_dealer…). */
  kind: string;
  /** A saved region's name, or "" for none; the place is then one of its areas (added on import when new). */
  region: string;
  status: ImportStatus;
  /** Why it is merged or skipped, or what was changed ("Number left out: 9 digits"). */
  note?: string;
};

export type ExistingParty = { name: string; mobile?: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** SRI RAMA ENTERPRISES → Sri Rama Enterprises; short words without vowels (RSR, L N) stay in capitals. */
export function tidyName(raw: string): string {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text !== text.toUpperCase()) return text;
  return text.replace(/[A-Z][A-Z']*/g, (w) => (w.length <= 3 && !/[AEIOU]/.test(w) ? w : w[0] + w.slice(1).toLowerCase()));
}

/** The party type a sheet's "type" cell names ("SUB DEALER" → sub_dealer), or null when it names none. */
export function typeFromText(text: string, types: PartyType[]): string | null {
  const want = norm(text);
  if (!want) return null;
  return types.find((t) => norm(t.label) === want || norm(t.value) === want || norm(t.label) + "s" === want)?.value ?? null;
}

/** One sheet's rows as parties: from its header row down, skipping empty and total rows. */
export function rowsFromSheet(fileName: string, cells: string[][], types: PartyType[], fallbackKind: string, region = ""): Omit<ImportRow, "status">[] {
  const head = cells.findIndex((r) => r.some((c) => /name/i.test(c)));
  if (head < 0) throw new Error(`${fileName}: no heading row with a "Name" column.`);
  const header = cells[head].map((c) => c.trim().toLowerCase());
  const col = (re: RegExp) => header.findIndex((h) => re.test(h));
  const nameCol = col(/name/);
  const placeCol = col(/village|area|place|town|city|address/);
  const phoneCol = col(/phone|mobile|contact|cell|number/);
  const typeCol = col(/type|category|kind/);
  const out: Omit<ImportRow, "status">[] = [];
  cells.slice(head + 1).forEach((r, i) => {
    const name = tidyName(r[nameCol] ?? "");
    if (!name || /^total$/i.test(name)) return;
    const rawPhone = phoneCol >= 0 ? (r[phoneCol] ?? "") : "";
    const digits = rawPhone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    const place = tidyName(placeCol >= 0 ? (r[placeCol] ?? "") : "");
    const kind = (typeCol >= 0 && typeFromText(r[typeCol] ?? "", types)) || fallbackKind;
    out.push({
      key: `${fileName}#${head + 2 + i}`,
      source: `${fileName.replace(/\.(xlsx|csv)$/i, "")} · row ${head + 2 + i}`,
      name: name.slice(0, 80),
      place: place.slice(0, 60),
      mobile: digits.length === 10 ? digits : "",
      kind,
      region,
      note: rawPhone.trim() && digits.length !== 10 ? `Number left out: "${rawPhone.trim().slice(0, 14)}" isn't 10 digits` : undefined,
    });
  });
  return out;
}

/** The saved region a file is for, when its name has the region's name in it ("SKA GARA REG SUB DEALER" → Gara). */
export function regionFromFileName(fileName: string, regions: { name: string }[]): string {
  const file = norm(fileName);
  return [...regions].sort((a, b) => b.name.length - a.name.length).find((r) => norm(r.name).length >= 3 && file.includes(norm(r.name)))?.name ?? "";
}

/** The region's own spelling of an area when it has it ("TEKKALI" → "Tekkali"), else the place as typed. */
export function areaIn(place: string, region: string, regions: { name: string; areas: string[] }[]): string {
  const areas = regions.find((r) => r.name === region)?.areas ?? [];
  return areas.find((a) => norm(a) === norm(place)) ?? place;
}

/**
 * Marks each row: "exists" when a saved party has its number or name, "merge" when an earlier row has the same
 * number (one party is made), else "add". Rows to add that share a name get their place after it, so every name is
 * different ("Sri Rama Enterprises (Tekkali)").
 */
export function planImport(rows: Omit<ImportRow, "status">[], existing: ExistingParty[]): ImportRow[] {
  const savedMobiles = new Set(existing.map((p) => (p.mobile ?? "").replace(/\D/g, "").slice(-10)).filter(Boolean));
  const savedNames = new Set(existing.map((p) => norm(p.name)));
  const firstByMobile = new Map<string, ImportRow>();
  const planned: ImportRow[] = rows.map((r) => {
    if (r.mobile && savedMobiles.has(r.mobile)) return { ...r, status: "exists", note: "A saved party already has this number" };
    if (r.mobile && firstByMobile.has(r.mobile)) {
      const first = firstByMobile.get(r.mobile)!;
      return { ...r, status: "merge", note: `Same number as ${first.name} (${first.source}): added once` };
    }
    const row: ImportRow = { ...r, status: "add" };
    if (r.mobile) firstByMobile.set(r.mobile, row);
    return row;
  });
  // Same name as a saved party (and no number to tell them apart): already there.
  for (const r of planned) if (r.status === "add" && !r.mobile && savedNames.has(norm(r.name))) Object.assign(r, { status: "exists", note: "A saved party already has this name" });
  return uniqueNames(planned, savedNames);
}

/** Gives rows to add that share a name (with each other or a saved party) their place, then a number if needed. */
export function uniqueNames(rows: ImportRow[], savedNames: Set<string>): ImportRow[] {
  const adding = rows.filter((r) => r.status === "add");
  const count = new Map<string, number>();
  for (const r of adding) count.set(norm(r.name), (count.get(norm(r.name)) ?? 0) + 1);
  const used = new Set(savedNames);
  return rows.map((r) => {
    if (r.status !== "add") return r;
    let name = r.name;
    if ((count.get(norm(name)) ?? 0) > 1 || used.has(norm(name))) name = r.place ? `${r.name} (${r.place})` : r.name;
    for (let n = 2; used.has(norm(name)); n++) name = `${r.name} (${r.place ? `${r.place} ` : ""}${n})`;
    used.add(norm(name));
    return name === r.name ? r : { ...r, name, note: [r.note, "Place added to tell it apart from a party with the same name"].filter(Boolean).join(". ") };
  });
}
