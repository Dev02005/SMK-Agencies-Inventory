import { formatDate, formatINR, formatNumber } from "@/lib/format";

/**
 * What a download holds: one or more tables under the firm's name, a title and a subtitle (usually the dates).
 * Dates are "YYYY-MM-DD"; rupee and number cells are numbers, so Excel can add them up.
 */
export type ExportKind = "text" | "inr" | "number" | "date";
export type ExportValue = string | number | undefined;
export type ExportColumn = { label: string; kind?: ExportKind };
export type TableData = { title?: string; columns: ExportColumn[]; rows: ExportValue[][]; totals?: ExportValue[][] };
export type ExportDoc = { firmName: string; shortName: string; title: string; subtitle: string; tables: TableData[] };

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const rupees = /^([-−])?\s*₹\s*(\d[\d,]*(?:\.\d+)?)$/;
const plainNumber = /^-?(?:\d{1,3}(?:,\d{2,3})+|\d{1,7})(?:\.\d+)?$/;
const shownDate = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/;

function toNumber(text: string) {
  return Number(text.replace(/,/g, ""));
}

function parseRupees(text: string) {
  const m = rupees.exec(text);
  return m ? (m[1] ? -1 : 1) * toNumber(m[2]) : undefined;
}

function parseShownDate(text: string) {
  const m = shownDate.exec(text);
  const month = m ? months.indexOf(m[2]) : -1;
  return m && month >= 0 ? `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}` : undefined;
}

function kindOf(values: string[]): ExportKind {
  if (values.length === 0) return "text";
  if (values.every((v) => parseRupees(v) !== undefined)) return "inr";
  if (values.every((v) => plainNumber.test(v))) return "number";
  if (values.every((v) => parseShownDate(v) !== undefined)) return "date";
  return "text";
}

function typed(text: string, kind: ExportKind): ExportValue {
  if (!text) return undefined;
  if (kind === "inr") return parseRupees(text) ?? text;
  if (kind === "number") return plainNumber.test(text) ? toNumber(text) : text;
  if (kind === "date") return parseShownDate(text) ?? text;
  return text;
}

/** Controls in a cell (Delete, Edit, menus and their dialogs) are not part of the data, so a file leaves them out. */
const NOT_DATA = "button, input, select, textarea, svg, dialog, [role=dialog], [data-export-skip]";

/** A cell's words as shown, without its controls, and with tags ("Sample", "Waiting") kept apart from the name. */
function textOf(el: Element) {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push(node.textContent ?? "");
      return;
    }
    if (!(node instanceof Element) || node.matches(NOT_DATA)) return;
    const tag = node.hasAttribute("data-chip");
    if (tag) parts.push(" ");
    node.childNodes.forEach(walk);
    if (tag) parts.push(" ");
  };
  walk(el);
  return parts.join("").replace(/\s+/g, " ").trim();
}

/** A row's cells, with a cell spanning several columns followed by blanks so columns stay lined up. */
function cellsOf(row: HTMLTableRowElement) {
  const out: string[] = [];
  for (const cell of row.cells) {
    out.push(textOf(cell));
    for (let i = 1; i < cell.colSpan; i++) out.push("");
  }
  return out;
}

/** The nearest heading above a table ("Day by day", "Entries"…), used when a page has more than one. */
function titleOf(table: HTMLTableElement) {
  const caption = table.caption ? textOf(table.caption) : "";
  if (caption) return caption;
  let el: Element | null = table;
  for (let depth = 0; el && el.id !== "main" && depth < 6; depth++) {
    for (let sibling = el.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      const heading = sibling.matches("h2, h3") ? sibling : sibling.querySelector("h2, h3");
      if (heading) return textOf(heading);
    }
    el = el.parentElement;
  }
  return undefined;
}

function readTable(table: HTMLTableElement): TableData {
  const head = table.tHead?.rows[0];
  const body = [...table.tBodies].flatMap((b) => [...b.rows]).map(cellsOf);
  const foot = table.tFoot ? [...table.tFoot.rows].map(cellsOf) : [];
  const width = Math.max(head ? cellsOf(head).length : 0, ...body.map((r) => r.length), 0);
  const labels = head ? cellsOf(head) : [];
  // Only columns with something in them: an empty Status column or a column of buttons is left out.
  const keep = Array.from({ length: width }, (_, i) => i).filter((i) => body.some((r) => r[i]) || foot.some((r) => r[i]));
  const kinds = keep.map((i) => kindOf(body.map((r) => r[i] ?? "").filter(Boolean)));
  const pick = (row: string[]) => keep.map((i, k) => typed(row[i] ?? "", kinds[k]));
  return {
    title: titleOf(table),
    columns: keep.map((i, k) => ({ label: labels[i] ?? "", kind: kinds[k] })),
    rows: body.map(pick),
    totals: foot.map(pick),
  };
}

/**
 * Whether an element belongs to a page left over from earlier in the session. The App Router keeps pages visited
 * before mounted but hidden (a React Activity boundary, so back/forward is instant) instead of removing them, by
 * setting that boundary's own `style.display = "none"` inline; a plain querySelectorAll over #main would also find
 * tables and filters left over from other pages unless this is checked. This is not the same as a table merely
 * hidden on a small screen (DataTable's own "hidden md:block"), which is a stylesheet rule, not an inline style, so
 * it is left alone: that table is still the current page's, just shown as a card list instead right now.
 */
function isCachedElsewhere(el: Element): boolean {
  for (let node: HTMLElement | null = el as HTMLElement; node; node = node.parentElement) {
    if (node.style.display === "none") return true;
  }
  return false;
}

/**
 * The filters picked on the page besides the dates ("Status: Waiting", "Search “ravi”"), so a file says exactly
 * which rows it holds. A filter left on its first choice ("All", "Any status") is not mentioned.
 */
export function filtersOnPage(): string[] {
  const main = document.getElementById("main") ?? document.body;
  const chips = [...main.querySelectorAll<HTMLElement>("[role=radiogroup][data-filter]")].filter((g) => !isCachedElsewhere(g)).flatMap((group) => {
    const options = [...group.querySelectorAll<HTMLElement>("[role=radio]")];
    const picked = options.find((o) => o.getAttribute("aria-checked") === "true");
    if (!picked || picked === options[0]) return [];
    const label = picked.dataset.filterLabel ?? textOf(picked);
    const name = group.getAttribute("aria-label");
    return [name ? `${name}: ${label}` : label];
  });
  const searches = [...main.querySelectorAll<HTMLInputElement>("input[type=search]")]
    .filter((i) => !i.closest("[data-export-skip]") && !isCachedElsewhere(i) && i.value.trim())
    .map((i) => `Search “${i.value.trim()}”`);
  return [...chips, ...searches];
}

/** Every table on the current page as it is shown now (filters applied), including columns hidden on small screens. */
export function tablesOnPage(): TableData[] {
  const main = document.getElementById("main") ?? document.body;
  return [...main.querySelectorAll("table")]
    .filter((t) => !t.closest("[data-export-skip]") && !isCachedElsewhere(t))
    .map(readTable)
    .filter((t) => t.rows.length > 0);
}

/** A cell as text, the way the app shows it. */
export function shownValue(value: ExportValue, kind: ExportKind = "text") {
  if (value === undefined || value === "") return "";
  if (typeof value === "number") return kind === "inr" ? formatINR(value) : formatNumber(value);
  if (kind === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  return value;
}

/** "SKA Sales 1 Nov 2026" with characters file systems dislike removed. */
export function fileNameFor(doc: Pick<ExportDoc, "title" | "subtitle">) {
  return `SKA ${doc.title} ${doc.subtitle}`.replace(/ – /g, " to ").replace(/[^\w ,-]+/g, " ").replace(/\s+/g, " ").trim();
}
