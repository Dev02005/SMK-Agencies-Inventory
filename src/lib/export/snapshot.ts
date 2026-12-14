import { pdfFromJpegs } from "@/lib/export/pdf";

/**
 * A picture of part of the page exactly as it shows (cards, charts, colours), with no extra library: the element is
 * copied with every computed style written onto it, wrapped in an SVG <foreignObject> and drawn onto a canvas.
 * Anything marked data-export-skip (buttons that only change the view) is left out.
 */
export async function snapshotCanvas(el: HTMLElement, scale = 2): Promise<HTMLCanvasElement> {
  const width = Math.ceil(el.scrollWidth);
  const height = Math.ceil(el.scrollHeight);
  const copy = el.cloneNode(true) as HTMLElement;

  // Copies every computed style onto the clone, element by element, so the picture needs no stylesheet.
  const from = [el, ...el.querySelectorAll("*")] as Element[];
  const to = [copy, ...copy.querySelectorAll("*")] as Element[];
  from.forEach((src, i) => {
    const dst = to[i] as HTMLElement | SVGElement;
    if (!dst) return;
    const cs = getComputedStyle(src);
    let css = "";
    for (let j = 0; j < cs.length; j++) {
      const prop = cs[j];
      css += `${prop}:${cs.getPropertyValue(prop)};`;
    }
    dst.setAttribute("style", css + "animation:none;transition:none;");
  });
  copy.querySelectorAll("[data-export-skip]").forEach((n) => n.remove());
  copy.style.margin = "0";

  const xhtml = new XMLSerializer().serializeToString(copy);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject x="0" y="0" width="100%" height="100%">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;background:#ffffff">${xhtml}</div>` +
    `</foreignObject></svg>`;

  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0);
  return canvas;
}

const toJpeg = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the picture."))), "image/jpeg", 0.92));

/** The heading drawn above a snapshot: the firm, what it is, and the period shown. */
function withHeading(shot: HTMLCanvasElement, title: string, subtitle: string, scale = 2) {
  const head = 64 * scale;
  const pad = 24 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = shot.width + pad * 2;
  canvas.height = shot.height + head + pad * 2;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#171a21";
  c.font = `700 ${20 * scale}px system-ui, sans-serif`;
  c.fillText(title, pad, pad + 22 * scale);
  c.fillStyle = "#5a6170";
  c.font = `${13 * scale}px system-ui, sans-serif`;
  c.fillText(subtitle, pad, pad + 46 * scale);
  c.drawImage(shot, pad, pad + head);
  return canvas;
}

/** One tall JPEG of the element as shown, with a heading. */
export async function snapshotPicture(el: HTMLElement, title: string, subtitle: string): Promise<Blob> {
  return toJpeg(withHeading(await snapshotCanvas(el), title, subtitle));
}

/** The same picture as A4 pages (portrait), cut at page height, for a PDF. */
export async function snapshotPdf(el: HTMLElement, title: string, subtitle: string): Promise<Blob> {
  const full = withHeading(await snapshotCanvas(el), title, subtitle);
  const pageW = 595.28;
  const pageH = 841.89;
  const sliceH = Math.floor((full.width * pageH) / pageW);
  const pages: { jpeg: Uint8Array<ArrayBuffer>; width: number; height: number }[] = [];
  for (let top = 0; top < full.height; top += sliceH) {
    const page = document.createElement("canvas");
    page.width = full.width;
    page.height = sliceH;
    const c = page.getContext("2d")!;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, page.width, page.height);
    c.drawImage(full, 0, top, full.width, Math.min(sliceH, full.height - top), 0, 0, full.width, Math.min(sliceH, full.height - top));
    const blob = await toJpeg(page);
    pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: page.width, height: page.height });
  }
  return pdfFromJpegs(pages, [pageW, pageH]);
}
