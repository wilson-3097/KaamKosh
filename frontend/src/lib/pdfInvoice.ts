// One A4 page (or more) of drawing ops, painted two ways: on a canvas (the browser shapes Hindi, Kannada, Bengali and
// Tamil) and embedded as a JPEG, or as plain Helvetica text when there is no canvas (tests, very old browsers).
// No library. shortcut: the canvas path makes the text a picture (not selectable); embed a shaped font if that matters.

export const PAGE_W = 595;
export const PAGE_H = 842;

export type Op =
  | { k: "rect"; x: number; y: number; w: number; h: number; fill: string; stroke?: string }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; color: string }
  | {
      k: "text";
      x: number;
      y: number; // the baseline, from the top of the page
      size: number;
      bold?: boolean;
      color: string;
      align?: "left" | "right" | "center";
      text: string;
    };

export type Measure = (text: string, size: number, bold: boolean) => number;

const FAMILY =
  '"Hanken Grotesk Variable", "Noto Sans Devanagari", "Noto Sans Kannada", "Noto Sans Bengali", "Noto Sans Tamil", system-ui, -apple-system, "Segoe UI", sans-serif';
const SCALE = 3;

/** Helvetica glyph widths are close to 0.5em on average; digits are exactly 0.556em. */
const em = (c: string) =>
  /[0-9]/.test(c) ? 0.556 : /[A-Z]/.test(c) ? 0.667 : c === " " ? 0.278 : 0.5;
export const helveticaMeasure: Measure = (text, size, bold) =>
  [...latin(text)].reduce((n, c) => n + em(c) * size * (bold ? 1.06 : 1), 0);

/** Helvetica has no rupee sign and no Indian scripts: Rs, and "?" for the rest. */
const latin = (s: string) =>
  s
    .replace(/₹/g, "Rs ")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "?");

function canvasOf(): CanvasRenderingContext2D | null {
  try {
    if (typeof document === "undefined") return null;
    return document.createElement("canvas").getContext("2d");
  } catch {
    return null;
  }
}

/** The measuring function of the canvas, or the Helvetica estimate when there is none. */
export function pickMeasure(): { measure: Measure; canvas: boolean } {
  const ctx = canvasOf();
  if (!ctx) return { measure: helveticaMeasure, canvas: false };
  return {
    measure: (text, size, bold) => {
      ctx.font = `${bold ? 700 : 400} ${size}px ${FAMILY}`;
      return ctx.measureText(text).width;
    },
    canvas: true,
  };
}

/** The bill drawn to a JPEG at 3x. Null when there is no canvas. */
export async function paintJpeg(ops: Op[]): Promise<Uint8Array | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // the faces must be loaded before the text is drawn, or it falls back to a default font
  try {
    const texts = ops.flatMap((o) => (o.k === "text" ? [o] : []));
    await Promise.all(
      texts.map((o) =>
        document.fonts?.load?.(`${o.bold ? 700 : 400} ${o.size}px ${FAMILY}`, o.text),
      ),
    );
  } catch {
    /* the system font stands in */
  }
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.textBaseline = "alphabetic";
  for (const o of ops) {
    if (o.k === "rect") {
      ctx.fillStyle = o.fill;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      if (o.stroke) {
        ctx.strokeStyle = o.stroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(o.x, o.y, o.w, o.h);
      }
    } else if (o.k === "line") {
      ctx.strokeStyle = o.color;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(o.x1, o.y1);
      ctx.lineTo(o.x2, o.y2);
      ctx.stroke();
    } else {
      ctx.font = `${o.bold ? 700 : 400} ${o.size}px ${FAMILY}`;
      ctx.fillStyle = o.color;
      ctx.textAlign = o.align ?? "left";
      ctx.fillText(o.text, o.x, o.y);
    }
  }
  // an empty or failed picture falls back to the Helvetica page instead of a blank one
  try {
    const url = canvas.toDataURL("image/jpeg", 0.92);
    if (!url.startsWith("data:image/jpeg")) return null;
    const raw = atob(url.slice(url.indexOf(",") + 1));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/** Waits for the faces the bill uses, so measuring and drawing agree. No-op without a document. */
export async function loadFaces(sample: string): Promise<void> {
  try {
    await Promise.all([400, 700].map((w) => document.fonts?.load?.(`${w} 12px ${FAMILY}`, sample)));
  } catch {
    /* the system font stands in */
  }
}

/** The text as Latin-1 bytes: a WinAnsi string must not be written as UTF-8. */
const latin1 = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
const esc = (s: string) => latin(s).replace(/[\\()]/g, "\\$&");

/** The ops as PDF operators (Helvetica). */
function vector(ops: Op[], measure: Measure): string {
  let s = "";
  for (const o of ops) {
    if (o.k === "rect") {
      s += `${rgb(o.fill)} rg ${o.x} ${PAGE_H - o.y - o.h} ${o.w} ${o.h} re f\n`;
      if (o.stroke)
        s += `${rgb(o.stroke)} RG 1.5 w ${o.x} ${PAGE_H - o.y - o.h} ${o.w} ${o.h} re S\n`;
    } else if (o.k === "line") {
      s += `${rgb(o.color)} RG 0.75 w ${o.x1} ${PAGE_H - o.y1} m ${o.x2} ${PAGE_H - o.y2} l S\n`;
    } else {
      const w = measure(o.text, o.size, Boolean(o.bold));
      const x = o.align === "right" ? o.x - w : o.align === "center" ? o.x - w / 2 : o.x;
      s += `${rgb(o.color)} rg BT /${o.bold ? "F2" : "F1"} ${o.size} Tf ${x.toFixed(1)} ${(PAGE_H - o.y).toFixed(1)} Td (${esc(o.text)}) Tj ET\n`;
    }
  }
  return s;
}

export interface PageArt {
  ops: Op[];
  /** The page painted as a JPEG: it replaces the ops. */
  jpeg?: Uint8Array | null;
}

/** The PDF file: one A4 page per art. Objects are written as bytes, so a JPEG stream sits next to plain text. */
export function buildPdf(pages: PageArt[], measure: Measure = helveticaMeasure): Blob {
  const enc = new TextEncoder();
  const bodies: (string | Uint8Array)[][] = [];
  const add = (...parts: (string | Uint8Array)[]) => bodies.push(parts) && bodies.length;
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 3} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  pages.forEach((p, i) => {
    const base = 5 + i * 3;
    const content = p.jpeg
      ? `q ${PAGE_W} 0 0 ${PAGE_H} 0 0 cm /Im0 Do Q\n`
      : vector(p.ops, measure);
    const image = p.jpeg ? ` /XObject << /Im0 ${base + 2} 0 R >>` : "";
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${image} >> /Contents ${base + 1} 0 R >>`,
    );
    const bytes = latin1(content);
    add(`<< /Length ${bytes.length} >>\nstream\n`, bytes, "endstream");
    if (p.jpeg)
      add(
        `<< /Type /XObject /Subtype /Image /Width ${PAGE_W * SCALE} /Height ${PAGE_H * SCALE} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
        p.jpeg,
        "\nendstream",
      );
    else add("<< >>"); // keeps three objects per page
  });
  const chunks: Uint8Array[] = [];
  let size = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? enc.encode(part) : part;
    chunks.push(bytes);
    size += bytes.length;
  };
  push("%PDF-1.4\n");
  const at: number[] = [];
  bodies.forEach((parts, i) => {
    at.push(size);
    push(`${i + 1} 0 obj\n`);
    for (const part of parts) push(part);
    push("\nendobj\n");
  });
  const xref = size;
  push(`xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`);
  for (const a of at) push(`${String(a).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}
