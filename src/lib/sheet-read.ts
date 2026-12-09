/**
 * Reads the first sheet of an Excel (.xlsx) or CSV file in the browser, as rows of text cells. No library: an .xlsx is
 * a zip of XML files, unzipped with the browser's own DecompressionStream and read with DOMParser. Formulas give their
 * saved values; formatting is ignored.
 */
export async function readSheet(file: File): Promise<string[][]> {
  if (/\.csv$/i.test(file.name) || file.type === "text/csv") return parseCsv(await file.text());
  if (!/\.xlsx$/i.test(file.name)) throw new Error(`${file.name}: choose an Excel (.xlsx) or CSV file. Old .xls files: open in Excel and save as .xlsx.`);
  const zip = await unzip(new Uint8Array(await file.arrayBuffer()));
  const xml = (path: string) => (zip.has(path) ? new DOMParser().parseFromString(zip.get(path)!, "application/xml") : null);

  // The first sheet in the workbook's own order, found through the workbook's relationships.
  const workbook = xml("xl/workbook.xml");
  const rels = xml("xl/_rels/workbook.xml.rels");
  const firstId = workbook?.getElementsByTagName("sheet")[0]?.getAttribute("r:id");
  const target = [...(rels?.getElementsByTagName("Relationship") ?? [])].find((r) => r.getAttribute("Id") === firstId)?.getAttribute("Target");
  const sheetPath = target ? (target.startsWith("/") ? target.slice(1) : `xl/${target}`) : "xl/worksheets/sheet1.xml";
  const sheet = xml(sheetPath) ?? xml("xl/worksheets/sheet1.xml");
  if (!sheet) throw new Error(`${file.name}: no sheet found in this file.`);

  const shared = [...(xml("xl/sharedStrings.xml")?.getElementsByTagName("si") ?? [])].map((si) =>
    [...si.getElementsByTagName("t")].map((t) => t.textContent ?? "").join(""),
  );
  const rows: string[][] = [];
  for (const row of sheet.getElementsByTagName("row")) {
    const cells: string[] = [];
    for (const c of row.getElementsByTagName("c")) {
      const col = columnIndex(c.getAttribute("r") ?? "") ?? cells.length;
      const type = c.getAttribute("t");
      const v = c.getElementsByTagName("v")[0]?.textContent ?? "";
      const text =
        type === "s"
          ? (shared[Number(v)] ?? "")
          : type === "inlineStr"
            ? [...c.getElementsByTagName("t")].map((t) => t.textContent ?? "").join("")
            : type === "b"
              ? (v === "1" ? "TRUE" : "FALSE")
              : plainNumber(v);
      cells[col] = text;
    }
    const at = Number(row.getAttribute("r")) - 1;
    rows[Number.isInteger(at) && at >= 0 ? at : rows.length] = Array.from(cells, (x) => x ?? "");
  }
  return Array.from(rows, (r) => r ?? []);
}

/** "B12" → 1 (column B). */
function columnIndex(ref: string): number | null {
  const letters = /^[A-Z]+/.exec(ref)?.[0];
  if (!letters) return null;
  return [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}

/** Numbers as typed: 9000000000 stays whole (never 9.55E+09); 12.5 stays 12.5. */
function plainNumber(v: string) {
  if (!/^-?\d+(\.\d+)?(E[+-]?\d+)?$/i.test(v)) return v;
  const n = Number(v);
  return Number.isInteger(n) ? BigInt(Math.round(n)).toString() : String(n);
}

/** A zip's files as text, by path. Only "stored" and "deflate" entries, which is all Excel writes. */
async function unzip(bytes: Uint8Array): Promise<Map<string, string>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end-of-central-directory record is in the last 64 KB.
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("This file isn't a readable Excel file.");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files = new Map<string, string>();
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(at, true) !== 0x02014b50) break;
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extraLength + commentLength;
    // Only the parts a sheet needs.
    if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    if (method === 0) files.set(name, decoder.decode(data));
    else if (method === 8) files.set(name, await new Response(new Blob([data.slice()]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text());
  }
  return files;
}

/** CSV with quoted cells ("a, b") and doubled quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}
