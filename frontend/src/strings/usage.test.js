import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STRINGS } from "./index.js";

// Guard: every literal key passed to t("...") exists in all five languages, and no component under features/
// shows English JSX text without t(). Light regex check, not a parser.
const ROOT = join(import.meta.dirname, "..");
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
const files = walk(ROOT).filter(
  (f) =>
    /\.(jsx|tsx|js|ts)$/.test(f) &&
    // /landing/: the public landing page is English only for now (decided 13 Dec 2026).
    !/\.test\.|\/dev\/|\/i18n\/|\/strings\/|\/landing\/|\/node_modules\//.test(f),
);
const read = (f) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");

describe("t() keys", () => {
  it("exist in every language", () => {
    const missing = [];
    for (const f of files) {
      for (const m of read(f).matchAll(/\bt\(\s*["'`]([a-zA-Z0-9_.]+)["'`]/g)) {
        // strings.test.js already checks each language has every English key (bar its NEUTRAL list).
        if (!(m[1] in STRINGS.en)) missing.push(`${m[1]} (${f.replace(ROOT, "")})`);
      }
    }
    expect(missing).toEqual([]);
  });
});

// Words that may stand alone in JSX text: brand names, units, symbols.
const ALLOW = new Set([
  "KaamKosh",
  "WhatsApp",
  "UPI",
  "OTP",
  "PDF",
  "GST",
  "AI",
  "OK",
  "Imran",
  "Meena",
  "Raju",
]);
describe("JSX text", () => {
  it("has no English literal outside t()", () => {
    const bad = [];
    for (const f of files.filter((f) => f.includes("/features/") && /\.(jsx|tsx)$/.test(f))) {
      for (const m of read(f).matchAll(
        /(?<![=-])>\s*([A-Za-z][A-Za-z ,.'!?-]*[A-Za-z.!?])\s*[<{]/g,
      )) {
        if (/\w\.\w/.test(m[1]) || !/[A-Z ]/.test(m[1])) continue; // code such as a.b or a generic type
        const words = m[1].split(/\s+/);
        if (words.every((w) => ALLOW.has(w.replace(/[.,!?]/g, "")))) continue;
        bad.push(`${f.replace(ROOT, "")}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("has no English aria-label, placeholder, title or alt literal", () => {
    const bad = [];
    for (const f of files.filter((f) => f.includes("/features/") && /\.(jsx|tsx)$/.test(f))) {
      for (const m of read(f).matchAll(
        /\b(?:aria-label|placeholder|title|alt)="([A-Za-z][^"]*)"/g,
      )) {
        if (!ALLOW.has(m[1])) bad.push(`${f.replace(ROOT, "")}: ${m[1]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
