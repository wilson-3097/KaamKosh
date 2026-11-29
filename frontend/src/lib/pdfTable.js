// A table as a PDF Blob (the mock's twin of backend/src/pdfTable.ts), with no library: landscape A4, Helvetica, a header row on every page.
// shortcut: Helvetica covers Latin-1 only, so other scripts print as "?"; swap in a font-embedding
// library if the export must carry Devanagari.

const W = 842;
const H = 595;
const M = 36;
const ROW = 16;
const SIZE = 9;

/** Helvetica glyph widths are close to 0.5em on average; digits are exactly 0.556em. */
const em = (c) => (/[0-9]/.test(c) ? 0.556 : /[A-Z]/.test(c) ? 0.667 : c === " " ? 0.278 : 0.5);

const latin = (s) => s.replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
const esc = (s) => latin(s).replace(/[\\()]/g, "\\$&");

/** `text` cut with ".." so it fits `width` points. */
function clip(text, width) {
  const s = latin(text);
  let used = 0;
  for (let i = 0; i < s.length; i++) {
    used += em(s[i]) * SIZE;
    if (used > width) return `${s.slice(0, Math.max(0, i - 2))}..`;
  }
  return s;
}

/**
 * @param title first line of every page
 * @param head column titles
 * @param rows cells, as text
 * @param widths column widths as shares of the page (any positive numbers)
 * @param right the column indexes that are numbers, drawn right-aligned
 */
export function pdfTable(title, head, rows, widths, right = []) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cols = widths.map((w) => (w / total) * (W - 2 * M));
  const left = cols.map((_, i) => M + cols.slice(0, i).reduce((a, b) => a + b, 0));
  const perPage = Math.floor((H - 2 * M - 40) / ROW);
  const pages = [];
  const chunks = Array.from({ length: Math.max(1, Math.ceil(rows.length / perPage)) }, (_, i) =>
    rows.slice(i * perPage, (i + 1) * perPage),
  );
  chunks.forEach((chunk, n) => {
    let y = H - M;
    let s = `BT /F2 12 Tf ${M} ${y} Td (${esc(title)}) Tj ET\n`;
    s += `BT /F1 8 Tf ${W - M - 80} ${y} Td (Page ${n + 1} of ${chunks.length}) Tj ET\n`;
    y -= 28;
    const line = (cells, font) => {
      cells.forEach((cell, i) => {
        const room = cols[i] - 8;
        const text = clip(cell, room);
        const width = [...latin(text)].reduce((a, c) => a + em(c) * SIZE, 0);
        const x = right.includes(i) ? left[i] + room - width : left[i];
        s += `BT /${font} ${SIZE} Tf ${x.toFixed(1)} ${y} Td (${esc(text)}) Tj ET\n`;
      });
      y -= ROW;
    };
    line(head, "F2");
    s += `${M} ${y + ROW - 4} m ${W - M} ${y + ROW - 4} l S\n`;
    for (const r of chunk) line(r, "F1");
    pages.push(s);
  });
  const objs = [];
  const add = (body) => objs.push(body) && objs.length;
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  pages.forEach((content, i) => {
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`,
    );
    add(`<< /Length ${new Blob([content]).size} >>\nstream\n${content}endstream`);
  });
  let out = "%PDF-1.4\n";
  const at = [];
  objs.forEach((o, i) => {
    at.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const a of at) out += `${String(a).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Blob([Uint8Array.from(out, (c) => c.charCodeAt(0))], { type: "application/pdf" });
}
