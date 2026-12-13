// The bill as a PDF made on the device (the API has no bill file): a clean A4 invoice for the customer.
// It carries ONLY what the customer is charged: the priced lines, the total, what was paid and what is due.
// The shop's parts cost, profit and loss never enter `billModel`, so no painter can print them.
import { billTable } from "@/lib/breakdown.js";
import { saveBlob } from "@/lib/download.js";
import { dateLabel, money } from "@/lib/format.js";
import {
  buildPdf,
  loadFaces,
  type Measure,
  type Op,
  PAGE_H,
  PAGE_W,
  paintJpeg,
  pickMeasure,
} from "@/lib/pdfInvoice.ts";
import { jobMoney } from "./jobMoney.ts";
import type { Detail, T } from "./types.ts";

export interface BillModel {
  shop: { name: string; phone: string | null };
  title: string;
  number: number;
  date: string;
  customer: { name: string; phone: string | null };
  rows: { task: string; amount: number }[];
  total: number;
  paid: number;
  due: number;
  labels: Record<
    "billTo" | "date" | "item" | "amount" | "total" | "paid" | "balance" | "stamp" | "footer",
    string
  >;
}

export interface BillWho {
  /** The customer's name as the page shows it. */
  name: string;
  phone?: string | null;
  shop?: string | null;
  shopPhone?: string | null;
  lang?: string;
}

/** What the customer's bill says. A whitelist: the job's cost, parts and profit are never read here. */
export function billModel(detail: Detail, work: string, who: BillWho, t: T): BillModel {
  const { job } = detail;
  const m = jobMoney(job);
  const rows = (billTable(detail, work).rows as { task: string; charged: number | null }[])
    .filter((r) => r.charged !== null)
    .map((r) => ({ task: String(r.task), amount: Number(r.charged) }));
  return {
    shop: { name: who.shop || "KaamKosh", phone: who.shopPhone ?? null },
    title: t("jd.bill.title"),
    number: job.number,
    date: dateLabel(who.lang ?? "en", job.created_at || job.at || new Date().toISOString()),
    customer: { name: who.name, phone: who.phone ?? null },
    rows: rows.length ? rows : [{ task: work || "-", amount: m.total }],
    total: m.total,
    paid: m.paid,
    due: m.left,
    labels: {
      billTo: t("wa.pdf.billTo"),
      date: t("wa.pdf.date"),
      item: t("jd.bill.item"),
      amount: t("jd.bill.amount"),
      total: t("jd.bill.total"),
      paid: t("wa.pdf.paid"),
      balance: t("wa.pdf.balance"),
      stamp: t("wa.pdf.stamp"),
      footer: t("wa.pdf.footer"),
    },
  };
}

const NEEM = "#12a373";
const NEEM_DARK = "#0b7a57";
const SOFT = "#e4f6ee";
const INK = "#101212";
const MUTED = "#5f6666";
const RULE = "#dde0e0";
const X0 = 40;
const X1 = PAGE_W - 40;
const ROW = 30;

/** `text` cut with an ellipsis so it fits `width` points. */
function clip(text: string, width: number, size: number, measure: Measure): string {
  if (measure(text, size, false) <= width) return text;
  const chars = [...text];
  while (chars.length > 1 && measure(`${chars.join("")}…`, size, false) > width) chars.pop();
  return `${chars.join("")}…`;
}

/** The drawing of the bill, page by page. Pure: the same model and measure give the same ops. */
export function billOps(b: BillModel, measure: Measure): Op[][] {
  const pages: Op[][] = [];
  let ops: Op[] = [];
  let y = 0;
  const text = (o: Omit<Extract<Op, { k: "text" }>, "k">) => ops.push({ k: "text", ...o });
  const tableHead = () => {
    ops.push({ k: "rect", x: X0, y, w: X1 - X0, h: 28, fill: SOFT });
    text({ x: X0 + 12, y: y + 18, size: 10, bold: true, color: NEEM_DARK, text: b.labels.item });
    text({
      x: X1 - 12,
      y: y + 18,
      size: 10,
      bold: true,
      color: NEEM_DARK,
      align: "right",
      text: b.labels.amount,
    });
    y += 28;
  };
  const start = (first: boolean) => {
    ops = [];
    pages.push(ops);
    ops.push({ k: "rect", x: 0, y: 0, w: PAGE_W, h: 12, fill: NEEM });
    y = 56;
    if (first) {
      text({
        x: X0,
        y,
        size: 24,
        bold: true,
        color: INK,
        text: clip(b.shop.name, 300, 24, measure),
      });
      if (b.shop.phone) text({ x: X0, y: y + 20, size: 11, color: MUTED, text: b.shop.phone });
      text({ x: X1, y, size: 24, bold: true, color: NEEM, align: "right", text: b.title });
      text({
        x: X1,
        y: y + 20,
        size: 11,
        color: MUTED,
        align: "right",
        text: `${b.date} · #${b.number}`,
      });
      y += 56;
      ops.push({ k: "line", x1: X0, y1: y, x2: X1, y2: y, color: RULE });
      y += 28;
      text({ x: X0, y, size: 10, color: MUTED, text: b.labels.billTo });
      text({
        x: X0,
        y: y + 20,
        size: 15,
        bold: true,
        color: INK,
        text: clip(b.customer.name, 360, 15, measure),
      });
      if (b.customer.phone)
        text({ x: X0, y: y + 38, size: 11, color: MUTED, text: b.customer.phone });
      y += 66;
    }
    tableHead();
  };
  start(true);
  for (const r of b.rows) {
    if (y + ROW > PAGE_H - 230) start(false);
    text({ x: X0 + 12, y: y + 19, size: 12, color: INK, text: clip(r.task, 340, 12, measure) });
    text({ x: X1 - 12, y: y + 19, size: 12, color: INK, align: "right", text: money(r.amount) });
    y += ROW;
    ops.push({ k: "line", x1: X0, y1: y, x2: X1, y2: y, color: RULE });
  }
  if (y > PAGE_H - 230) start(false);
  // totals, right-aligned
  y += 26;
  const line = (label: string, value: string, size: number, bold: boolean, color: string) => {
    text({ x: X1 - 200, y, size, bold, color: MUTED, text: label });
    // a big amount would run into its label: it goes on its own line below
    if (measure(label, size, bold) + measure(value, size, bold) + 24 > 188) y += size + 4;
    text({ x: X1 - 12, y, size, bold, color, align: "right", text: value });
    y += size + 14;
  };
  line(b.labels.total, money(b.total), 12, false, INK);
  line(b.labels.paid, money(b.paid), 12, false, NEEM_DARK);
  ops.push({ k: "line", x1: X1 - 212, y1: y - 8, x2: X1, y2: y - 8, color: INK });
  y += 8;
  if (b.due > 0) line(b.labels.balance, money(b.due), 16, true, INK);
  else {
    // shrink the stamp to fit its box (Tamil and Kannada words are long)
    let stampSize = 18;
    while (stampSize > 8 && measure(b.labels.stamp, stampSize, true) > 136) stampSize--;
    ops.push({ k: "rect", x: X1 - 150, y: y - 20, w: 150, h: 40, fill: SOFT, stroke: NEEM });
    text({
      x: X1 - 75,
      y: y + 6,
      size: stampSize,
      bold: true,
      color: NEEM_DARK,
      align: "center",
      text: b.labels.stamp,
    });
  }
  ops.push({ k: "line", x1: X0, y1: PAGE_H - 54, x2: X1, y2: PAGE_H - 54, color: RULE });
  text({
    x: PAGE_W / 2,
    y: PAGE_H - 32,
    size: 10,
    color: MUTED,
    align: "center",
    text: b.labels.footer,
  });
  return pages;
}

/** Latin letters and digits kept, the rest dropped: "Mehta ji" gives "mehta-ji", a Hindi name gives "". */
const slug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function billFilename(model: BillModel): string {
  return `${["bill", slug(model.customer.name), model.number].filter(Boolean).join("-")}.pdf`;
}

/** The PDF file and the name to save it under. */
export async function makeBillPdf(
  model: BillModel,
): Promise<{ filename: string; blob: Blob; pages: Uint8Array[] }> {
  await loadFaces(JSON.stringify(model));
  const { measure } = pickMeasure();
  const pages = billOps(model, measure);
  const art = await Promise.all(pages.map(async (ops) => ({ ops, jpeg: await paintJpeg(ops) })));
  // `pages`: the painted JPEG of each page for the preview (empty where there is no canvas)
  const images = art.flatMap((a) => (a.jpeg ? [a.jpeg] : []));
  return { filename: billFilename(model), blob: buildPdf(art), pages: images };
}

export async function billPdf(
  detail: Detail,
  work: string,
  who: BillWho,
  t: T,
): Promise<{ filename: string; blob: Blob; pages: Uint8Array[] }> {
  return makeBillPdf(billModel(detail, work, who, t));
}

export async function downloadBill(
  detail: Detail,
  work: string,
  who: BillWho,
  t: T,
): Promise<void> {
  const { filename, blob } = await billPdf(detail, work, who, t);
  saveBlob(filename, blob);
}

type ShareNavigator = Navigator & { canShare?: (data: ShareData) => boolean };

/** True where the browser can hand a PDF file to the phone's share sheet (WhatsApp and the rest). */
export function canShareBill(): boolean {
  const nav = globalThis.navigator as ShareNavigator | undefined;
  if (!nav || typeof nav.share !== "function" || typeof nav.canShare !== "function") return false;
  try {
    return nav.canShare({ files: [new File([""], "bill.pdf", { type: "application/pdf" })] });
  } catch {
    return false;
  }
}

/**
 * Hands the bill PDF to the share sheet. "saved": the browser refused (no file sharing, or the tap
 * was too long ago), so the file is downloaded instead and nothing is lost.
 */
export async function shareBill(
  detail: Detail,
  work: string,
  who: BillWho,
  t: T,
): Promise<"shared" | "cancelled" | "saved"> {
  const { filename, blob } = await billPdf(detail, work, who, t);
  const file = new File([blob], filename, { type: "application/pdf" });
  if (canShareBill()) {
    try {
      // files only: some apps drop the attachment when a text comes with it
      await navigator.share({ files: [file], title: filename });
      return "shared";
    } catch (error) {
      if ((error as { name?: string }).name === "AbortError") return "cancelled";
    }
  }
  saveBlob(filename, blob);
  return "saved";
}
