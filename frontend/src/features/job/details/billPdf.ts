// The bill as a PDF made on the device from the lines the page shows (the API has no bill file).
// shortcut: lib/pdfTable draws Helvetica (Latin only), so other scripts print as "?"; swap in a font-embedding PDF when it matters.
import { billTable } from "@/lib/breakdown.js";
import { saveBlob } from "@/lib/download.js";
import { money } from "@/lib/format.js";
import { pdfTable } from "@/lib/pdfTable.js";
import type { Detail, T } from "./types.ts";

export function billPdf(
  detail: Detail,
  work: string,
  who: string,
  t: T,
): { filename: string; blob: Blob } {
  const { job } = detail;
  const rows = billTable(detail, work).rows.map((r: { task: string; charged: number | null }) => [
    r.task,
    r.charged === null ? "-" : money(r.charged),
  ]);
  rows.push([t("jd.bill.total"), money(job.total)]);
  const blob = pdfTable(
    `${t("jd.bill.title")} - ${t("voice.context.job", { n: job.number })} - ${who}`,
    [t("jd.bill.item"), t("jd.bill.amount")],
    rows,
    [8, 2],
    [1],
  ) as Blob;
  return { filename: `bill-job-${job.number}.pdf`, blob };
}

export function downloadBill(detail: Detail, work: string, who: string, t: T): void {
  const { filename, blob } = billPdf(detail, work, who, t);
  saveBlob(filename, blob);
}
