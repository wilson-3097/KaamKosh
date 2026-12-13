import { afterEach, describe, expect, it, vi } from "vitest";
import { buildPdf, helveticaMeasure, type Op } from "@/lib/pdfInvoice.ts";
import { billFilename, billModel, billOps, canShareBill, makeBillPdf } from "./billPdf.ts";

const t = (key: string) => key;
// the shop's cost and profit are distinctive numbers: they must not appear anywhere in the bill
const detail = {
  job: {
    id: 7,
    number: 42,
    total: 3000,
    paid: 1500,
    due_amount: 1500,
    cost: 1777,
    profit: 1223,
    payment: "partial",
    created_at: "2026-11-17T10:00:00Z",
  },
  breakdown: [
    { task: "Labour", charged: 2000, cost: null },
    { task: "Wire and MCB", charged: 1000, cost: 1777 },
  ],
  cost_items: [{ id: 1, description: "Secret supplier part", amount: 1777 }],
};
const who = { name: "Mehta ji", phone: "9876543210", shop: "Imran Electricals", lang: "en" };
const readBlob = (blob: Blob) =>
  new Promise<string>((done) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.readAsBinaryString(blob);
  });
const texts = (pages: Op[][]) => pages.flat().flatMap((o) => (o.k === "text" ? [o.text] : []));

describe("billModel", () => {
  it("carries the priced lines, total, paid and due, and nothing of the shop's cost or profit", () => {
    const model = billModel(detail, "Wiring", who, t);
    expect(model.rows).toEqual([
      { task: "Labour", amount: 2000 },
      { task: "Wire and MCB", amount: 1000 },
    ]);
    expect([model.total, model.paid, model.due]).toEqual([3000, 1500, 1500]);
    const json = JSON.stringify(model);
    expect(json).not.toMatch(/1777|1223|Secret|profit|cost/i);
    expect(model.shop.name).toBe("Imran Electricals");
  });

  it("draws the figures, the balance due, and no cost or profit", () => {
    const all = texts(billOps(billModel(detail, "Wiring", who, t), helveticaMeasure)).join("|");
    expect(all).toContain("₹3,000");
    expect(all).toContain("₹1,500");
    expect(all).toContain("wa.pdf.balance");
    expect(all).not.toContain("wa.pdf.stamp");
    expect(all).not.toMatch(/1777|1,777|1223|1,223|profit|Secret/i);
  });

  it("stamps PAID, not a balance, when nothing is due", () => {
    const paid = {
      ...detail,
      job: { ...detail.job, paid: 3000, due_amount: 0, payment: "received" },
    };
    const all = texts(billOps(billModel(paid, "Wiring", who, t), helveticaMeasure)).join("|");
    expect(all).toContain("wa.pdf.stamp");
    expect(all).not.toContain("wa.pdf.balance");
  });

  it("goes on to a second page when there are many lines", () => {
    const many = {
      ...detail,
      breakdown: Array.from({ length: 40 }, (_, i) => ({
        task: `Item ${i}`,
        charged: 10,
        cost: null,
      })),
    };
    expect(billOps(billModel(many, "", who, t), helveticaMeasure).length).toBeGreaterThan(1);
  });
});

describe("the PDF file", () => {
  it("is a PDF whose text carries the figures and no cost, and whose name has the customer and the job", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const { filename, blob } = await makeBillPdf(billModel(detail, "Wiring", who, t));
    expect(filename).toBe("bill-mehta-ji-42.pdf");
    const text = await readBlob(blob);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("Rs 3,000");
    expect(text).not.toMatch(/1777|1,777|profit|Secret/i);
  });

  it("names a bill of a customer with a non-Latin name by the job number", () => {
    expect(billFilename(billModel(detail, "", { ...who, name: "मेहता जी" }, t))).toBe("bill-42.pdf");
  });

  it("embeds a painted page as a JPEG image", async () => {
    const text = await readBlob(
      buildPdf([{ ops: [], jpeg: new Uint8Array([255, 216, 255, 217]) }]),
    );
    expect(text).toContain("/DCTDecode");
    expect(text).toContain("/Im0 Do");
  });
});

describe("a big balance", () => {
  it("does not run into its label: the amount goes on its own line", () => {
    const big = { ...detail, job: { ...detail.job, total: 150000, paid: 0, due_amount: 150000 } };
    const ops = billOps(billModel(big, "Wiring", who, t), helveticaMeasure)
      .flat()
      .filter((o): o is Extract<Op, { k: "text" }> => o.k === "text");
    const amount = ops.find((o) => o.size === 16 && /1,50,000/.test(o.text));
    const label = ops.find((o) => o.size === 16 && o !== amount);
    expect(amount && label && amount.y > label.y).toBe(true);
  });
});

describe("sharing the bill", () => {
  const nav = navigator as Navigator & { share?: unknown; canShare?: unknown };
  const before = { share: nav.share, canShare: nav.canShare };
  const set = (share: unknown, canShare: unknown) => {
    Object.defineProperty(nav, "share", { value: share, configurable: true });
    Object.defineProperty(nav, "canShare", { value: canShare, configurable: true });
  };
  afterEach(() => set(before.share, before.canShare));

  it("is offered only where the browser can share a PDF file", () => {
    set(undefined, undefined);
    expect(canShareBill()).toBe(false);
    set(
      async () => {},
      () => false,
    );
    expect(canShareBill()).toBe(false);
    set(
      async () => {},
      (data: ShareData) => data.files?.[0]?.type === "application/pdf",
    );
    expect(canShareBill()).toBe(true);
  });
});
