import type { Quotation } from "@/lib/data/types";
import { formatDate, formatINR, rupeesInWords } from "@/lib/format";
import { pdfFromJpegs } from "./pdf";

/**
 * A quotation as an A4 PDF, drawn on the device in the same layout as the printed one (letterhead, details, items,
 * terms), so it can be shared on WhatsApp or downloaded. Long quotations run onto more pages, with the item headings
 * repeated.
 */
/** The bank printed on a quotation: the one tied to its firm in Settings › Firm details. */
export type QuotationBank = { bank: string; name?: string; accountNo: string; ifsc?: string; branch?: string };
export type QuotationFirm = { name: string; address: string; gstin: string; phone: string; bank?: QuotationBank; /** The firm's logo address (firmLogoUrl); the app's own file when missing. */ logoUrl?: string };

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif';
const INK = "#1d1d1f";
const GREY = "#6e6e73";
const LINE = "#d2d2d7";
const SOFT = "#f5f5f7";
const BLUE = "#0071e3";
const W = 794; // A4 at 96 px per inch
const H = 1123;
const X = 48; // side margin
const INNER = W - X * 2;
const FOOT = 40; // footer band
const SCALE = 2;

const font = (size: number, weight: 400 | 600 | 700 = 400, italic = false) => `${italic ? "italic " : ""}${weight} ${size}px ${FONT}`;

/** Splits text into lines that fit a width. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= max || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function toJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the PDF."))), "image/jpeg", 0.92));
}

/** The firm's real logo, for the letterhead; not drawn at all if it can't load (the rest of the PDF still works). */
function loadLogo(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function quotationPdf(q: Quotation, firm: QuotationFirm, owner: string): Promise<Blob> {
  const logo = await loadLogo(firm.logoUrl ?? "/logo.png");
  const pages: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D;
  let y = 0;

  function newPage() {
    const canvas = document.createElement("canvas");
    canvas.width = W * SCALE;
    canvas.height = H * SCALE;
    const c = canvas.getContext("2d");
    if (!c) throw new Error("This browser can't make PDFs.");
    c.scale(SCALE, SCALE);
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, W, H);
    c.textBaseline = "alphabetic";
    pages.push(canvas);
    ctx = c;
    y = 40;
  }
  /** Starts a new page when the next h pixels won't fit above the footer; true if it did. */
  function room(h: number) {
    if (y + h <= H - FOOT - 24) return false;
    newPage();
    return true;
  }
  function text(t: string, x: number, at: number, opts: { size?: number; weight?: 400 | 600 | 700; color?: string; align?: CanvasTextAlign; italic?: boolean } = {}) {
    ctx.font = font(opts.size ?? 13, opts.weight ?? 400, opts.italic);
    ctx.fillStyle = opts.color ?? INK;
    ctx.textAlign = opts.align ?? "left";
    ctx.fillText(t, x, at);
  }
  function rule(x1: number, y1: number, x2: number, y2: number, color = LINE) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  newPage();

  // Letterhead: the real logo, or (offline, or blocked) the firm's short name on a plain mark.
  let textX = X;
  if (logo) {
    const h = 56;
    const w = (logo.width / logo.height) * h;
    ctx.drawImage(logo, X, y, w, h);
    textX = X + w + 16;
  } else {
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.roundRect(X, y, 56, 56, 12);
    ctx.fill();
    text(fit(ctx, firm.name.slice(0, 4).toUpperCase(), 46), X + 28, y + 34, { size: 17, weight: 700, color: "#ffffff", align: "center" });
    textX = X + 72;
  }
  // The name and address get all the room up to the GSTIN / cell / proprietor block on the right: the name shrinks
  // (down to 15px) rather than being cut, and the address wraps onto a second line.
  ctx.font = font(12, 600);
  const rightWidth = Math.max(
    firm.gstin ? ctx.measureText(`GSTIN ${firm.gstin}`).width : 0,
    firm.phone ? ctx.measureText(`Cell ${firm.phone}`).width : 0,
    owner ? ctx.measureText(`${owner}, Proprietor`).width : 0,
  );
  const textMax = W - X - rightWidth - 20 - textX;
  let nameSize = 22;
  ctx.font = font(nameSize, 700);
  while (nameSize > 15 && ctx.measureText(firm.name.toUpperCase()).width > textMax) ctx.font = font(--nameSize, 700);
  text(fit(ctx, firm.name.toUpperCase(), textMax), textX, y + 24, { size: nameSize, weight: 700 });
  ctx.font = font(11.5);
  const aboutLines = wrap(ctx, `Wholesale dealers in cement & iron${firm.address ? ` · ${firm.address}` : ""}`, textMax);
  // At most two lines; anything past that goes on the second line, cut only if it still doesn't fit.
  const about = aboutLines.length > 2 ? [aboutLines[0], fit(ctx, aboutLines.slice(1).join(" "), textMax)] : aboutLines;
  about.forEach((line, i) => text(line, textX, y + 42 + i * 14, { size: 11.5, color: GREY }));
  const right = W - X;
  if (firm.gstin) text(`GSTIN ${firm.gstin}`, right, y + 14, { size: 12, align: "right" });
  if (firm.phone) text(`Cell ${firm.phone}`, right, y + 32, { size: 12, align: "right" });
  if (owner) text(`${owner}, Proprietor`, right, y + 50, { size: 12, weight: 600, align: "right" });
  y += 72;
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, y, W, 4);
  y += 34;

  text("QUOTATION", W / 2, y, { size: 15, weight: 700, align: "center" });
  ctx.font = font(15, 700);
  const tw = ctx.measureText("QUOTATION").width;
  rule(W / 2 - tw / 2, y + 4, W / 2 + tw / 2, y + 4, INK);
  y += 20;

  // Details box
  const labelW = 140;
  // As on the firm's own quotations: the client's GSTIN on a line of its own under the name.
  const rows: [string, string, string?][] = [
    ["Quote no.", q.quoteNo, formatDate(q.date)],
    ["Client's name", q.clientName],
    ["GSTIN", q.clientGstin ?? ""],
    ["Site address", q.site ?? ""],
    ["Contact no.", q.contact ?? ""],
    ["E-mail", q.email ?? ""],
  ];
  const shown = rows.filter(([label, value]) => label === "Quote no." || value);
  const rowH = 32;
  const top = y;
  shown.forEach(([label, value, extra], i) => {
    const ry = top + i * rowH;
    text(label, X + 12, ry + 21, { size: 13, color: GREY });
    ctx.font = font(13, label === "Client's name" || label === "GSTIN" || label === "Quote no." ? 600 : 400);
    text(fit(ctx, value, INNER - labelW - (extra ? 150 : 24)), X + labelW + 12, ry + 21, { size: 13, weight: label === "Client's name" || label === "GSTIN" || label === "Quote no." ? 600 : 400 });
    if (extra) text(extra, right - 12, ry + 21, { size: 13, align: "right" });
    if (i > 0) rule(X, ry, right, ry);
  });
  ctx.strokeStyle = LINE;
  ctx.strokeRect(X, top, INNER, shown.length * rowH);
  rule(X + labelW, top, X + labelW, top + shown.length * rowH);
  y = top + shown.length * rowH + 30;

  // Letter
  text("Dear Sir,", X, y);
  y += 22;
  ctx.font = font(13);
  for (const line of wrap(
    ctx,
    "Thank you for contacting us. This is with reference to the prices of cement and steel selected by you. We hope you find our rates competitive and will oblige us with your valuable order.",
    INNER,
  )) {
    text(line, X, y);
    y += 20;
  }
  y += 14;

  // Items
  const cols = [
    { label: "S.NO.", w: 56, align: "left" as const },
    { label: "PRODUCT NAME", w: INNER - 56 - 150 - 110 - 120, align: "left" as const },
    { label: "QUANTITY", w: 150, align: "right" as const },
    { label: "PRICE", w: 110, align: "right" as const },
    { label: "AMOUNT", w: 120, align: "right" as const },
  ];
  const cellX = (i: number) => X + cols.slice(0, i).reduce((s, c) => s + c.w, 0);
  function head() {
    ctx.fillStyle = SOFT;
    ctx.fillRect(X, y, INNER, 30);
    ctx.strokeStyle = LINE;
    ctx.strokeRect(X, y, INNER, 30);
    cols.forEach((c, i) => text(c.label, c.align === "right" ? cellX(i) + c.w - 10 : cellX(i) + 10, y + 19, { size: 11, weight: 600, color: GREY, align: c.align }));
    y += 30;
  }
  head();
  q.lines.forEach((l, i) => {
    ctx.font = font(13);
    const name = wrap(ctx, l.description, cols[1].w - 20);
    const h = Math.max(32, name.length * 18 + 14);
    if (room(h)) head();
    const cells = [String(i + 1), "", l.qtyLabel, formatINR(l.rate), formatINR(l.qty * l.rate)];
    cells.forEach((c, ci) => {
      if (ci === 1) name.forEach((n, ni) => text(n, cellX(1) + 10, y + 21 + ni * 18));
      else {
        ctx.font = font(13);
        text(fit(ctx, c, cols[ci].w - 20), cols[ci].align === "right" ? cellX(ci) + cols[ci].w - 10 : cellX(ci) + 10, y + 21, { align: cols[ci].align });
      }
    });
    rule(X, y + h, right, y + h, "#e8e8ed");
    rule(X, y, X, y + h);
    rule(right, y, right, y + h);
    y += h;
  });
  (q.charges ?? []).forEach((c) => {
    const h = 32;
    if (room(h)) head();
    ctx.font = font(13);
    text(c.name, cellX(1) + 10, y + 21);
    text(formatINR(c.amount), right - 10, y + 21, { align: "right" });
    rule(X, y + h, right, y + h, "#e8e8ed");
    rule(X, y, X, y + h);
    rule(right, y, right, y + h);
    y += h;
  });
  if (room(36)) head();
  const total = q.lines.reduce((s, l) => s + l.qty * l.rate, 0) + (q.charges ?? []).reduce((s, c) => s + c.amount, 0);
  text("GRAND TOTAL", X + (INNER - cols[4].w) / 2, y + 23, { size: 13, weight: 700, align: "center" });
  text(formatINR(total), right - 10, y + 23, { size: 13, weight: 700, align: "right" });
  ctx.strokeStyle = LINE;
  ctx.strokeRect(X, y, INNER, 36);
  y += 36 + 20;
  ctx.font = font(12, 400, true);
  for (const line of wrap(ctx, rupeesInWords(total), INNER)) {
    room(18);
    text(line, X, y, { size: 12, color: GREY, italic: true });
    y += 18;
  }
  y += 18;

  // Terms
  if (q.terms.length) {
    room(60);
    text("TERMS AND CONDITIONS:", X, y, { size: 13, weight: 700 });
    ctx.font = font(13, 700);
    rule(X, y + 4, X + ctx.measureText("TERMS AND CONDITIONS:").width, y + 4, INK);
    y += 24;
    q.terms.forEach((t, i) => {
      ctx.font = font(13);
      const lines = wrap(ctx, t, INNER - 24);
      room(lines.length * 19);
      text(`${i + 1}.`, X, y);
      lines.forEach((line) => {
        text(line, X + 24, y);
        y += 19;
      });
    });
    y += 16;
  }

  // Bank details: the bank tied to this firm in Settings › Firm details.
  if (firm.bank) {
    const b = firm.bank;
    const rows: [string, string][] = [
      ["Account name", firm.name],
      ["Bank", [b.bank, b.branch].filter(Boolean).join(", ")],
      ["Account no.", b.accountNo],
      ...(b.ifsc ? [["IFSC", b.ifsc] as [string, string]] : []),
    ];
    room(40 + rows.length * 19);
    text("BANK DETAILS:", X, y, { size: 13, weight: 700 });
    ctx.font = font(13, 700);
    rule(X, y + 4, X + ctx.measureText("BANK DETAILS:").width, y + 4, INK);
    y += 24;
    for (const [label, value] of rows) {
      text(label, X, y, { size: 13, color: GREY });
      text(value, X + 130, y, { size: 13, weight: 600 });
      y += 19;
    }
    y += 16;
  }

  // Sign-off, then the firm's line, as on its own quotations
  room(150);
  text("Thanking you.", X, y);
  text("Yours truly", X, y + 20);
  text(`For ${firm.name.toUpperCase()}`, X, y + 64, { weight: 600 });
  if (firm.phone) text(`Contact number: ${firm.phone}`, X, y + 84);
  text("ASSURING THE BEST OF OUR SERVICES", W / 2, y + 128, { size: 13, weight: 700, italic: true, color: "#c41230", align: "center" });

  // Footer and page numbers on every page
  const jpegs = [];
  for (const [i, canvas] of pages.entries()) {
    const c = canvas.getContext("2d")!;
    c.fillStyle = SOFT;
    c.fillRect(0, H - FOOT, W, FOOT);
    c.font = font(11);
    c.fillStyle = GREY;
    c.textAlign = "center";
    c.fillText("Wholesale dealers in: CEMENT & IRON MERCHANTS", W / 2, H - FOOT / 2 + 4);
    if (pages.length > 1) {
      c.textAlign = "right";
      c.fillText(`Page ${i + 1} of ${pages.length}`, W - X, H - FOOT / 2 + 4);
    }
    const blob = await toJpeg(canvas);
    jpegs.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
  }
  return pdfFromJpegs(jpegs, [595.28, 841.89]);
}

/** File name for the quotation: "Quotation 05-2026-2027 Satya Builders". */
export function quotationFileName(q: Quotation) {
  return `Quotation ${q.quoteNo.replaceAll("/", "-")} ${q.clientName}`.replace(/[\\/:*?"<>|]+/g, " ").trim();
}
