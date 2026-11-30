// Run: node backend/scripts/native-review/pack.ts
// Writes docs/localisation/native-review/{kn,bn,ta,te,mr}.csv: every Kannada, Bengali, Tamil, Telugu and Marathi text of the app, with the English and
// Hindi beside it, for a native speaker to read. They fill the "corrected" column only where the text is wrong, stiff
// or too long for a button; apply.ts puts the corrections into the source and refuses any that lose a {placeholder}.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { scan } from "./scan.ts";

const ROOT = new URL("../../../", import.meta.url).pathname;
const OUT = join(ROOT, "docs/localisation/native-review");
mkdirSync(OUT, { recursive: true });

// The frontend tables are keyed by the English key: the English and Hindi texts come from the Hindi/English files.
const feEn: Record<string, string> = {};
const feHi: Record<string, string> = {};
const { readdirSync } = await import("node:fs");
const dir = join(ROOT, "frontend/src/strings");
for (const f of readdirSync(dir).filter(
  (x) => x.endsWith(".js") && !x.endsWith(".test.js") && x !== "index.js",
)) {
  const mod = await import(pathToFileURL(join(dir, f)).href);
  Object.assign(feEn, mod.default?.en ?? {});
  Object.assign(feHi, mod.default?.hi ?? {});
}

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
const rows = scan(ROOT);
const header = ["id", "where", "english", "hindi", "current", "corrected", "note"];
for (const lang of ["kn", "bn", "ta", "te", "mr"] as const) {
  const lines = [header.join(",")];
  for (const r of rows.filter((x) => x.lang === lang)) {
    const fe =
      r.file.includes("strings/locales") && r.key ? r.key.replace(/^["']|["']$/g, "") : null;
    const english = r.en ?? (fe ? feEn[fe] : null) ?? "";
    const hindi = r.hi ?? (fe ? feHi[fe] : null) ?? "";
    const where = fe ? `${r.file} key ${fe}` : `${r.file}:${r.line}  ${r.context}`;
    lines.push([r.id, where, english, hindi, r.text, "", ""].map(q).join(","));
  }
  writeFileSync(join(OUT, `${lang}.csv`), `﻿${lines.join("\n")}\n`);
  console.log(`${lang}: ${lines.length - 1} texts`);
}
