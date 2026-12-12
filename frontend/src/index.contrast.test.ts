// @ts-expect-error the project has no node types; vitest runs in node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** The value of `--name` in the first (hex) or last (oklch) declaration. */
const css: string = readFileSync("src/index.css", "utf8");
const token = (name: string, last = false): string => {
  const all = [...css.matchAll(new RegExp(`--${name}:\\s*([^;]+?)\\s*(?:/\\*.*?\\*/)?;`, "g"))];
  return all[last ? all.length - 1 : 0][1].trim();
};
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function rgb(value: string): [number, number, number] {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex)
    return [0, 2, 4].map((i) => lin(Number.parseInt(hex[1].slice(i, i + 2), 16) / 255)) as never;
  const [, L, C, H] = value.match(/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/) as RegExpMatchArray;
  const h = (Number(H) * Math.PI) / 180;
  const a = Number(C) * Math.cos(h);
  const b = Number(C) * Math.sin(h);
  const l = (Number(L) + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (Number(L) - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (Number(L) - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((x) => Math.min(1, Math.max(0, x))) as never;
}
const lum = (v: string) => {
  const [r, g, b] = rgb(v);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("green tokens keep 4.5:1 where text sits on them", () => {
  for (const last of [false, true]) {
    const kind = last ? "oklch override" : "hex";
    it(`${kind}: fills with white text`, () => {
      for (const name of ["primary", "primary-hover", "primary-pressed"])
        expect(ratio(token(name, last), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("neem, its hover steps and the text greens read on white", () => {
    for (const name of ["neem", "neem-2", "neem-3", "primary-text", "neem-text", "link-hover"])
      expect(ratio(token(name), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
  it("the bright green stays for fills without text", () => {
    expect(token("neem-fill")).toBe("#12a373");
  });
});
