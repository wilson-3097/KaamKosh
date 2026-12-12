import { describe, expect, it } from "vitest";
import { buildPdf } from "./pdfInvoice.ts";

const binary = (blob: Blob) =>
  new Promise<string>((done) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.readAsBinaryString(blob);
  });

describe("buildPdf without a canvas", () => {
  it("writes Latin-1 bytes under WinAnsi and spells the ellipsis out", async () => {
    const ops = [
      { k: "text" as const, x: 10, y: 20, size: 12, color: "#000000", text: "José · wait…" },
    ];
    const text = await binary(buildPdf([{ ops }]));
    expect(text).toContain("(Jos\xe9 \xb7 wait...) Tj");
    expect(text).not.toContain("\xc3\xa9");
  });
});
