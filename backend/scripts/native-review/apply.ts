// Run: node backend/scripts/native-review/apply.ts docs/localisation/native-review/kn.csv [--write]
// Reads the "corrected" column of a reviewed sheet and puts each correction into the source file where the text was.
// Without --write it only reports. A correction is refused when:
//  - the text at that place is no longer the "current" one (the sheet is out of date),
//  - the ${...} / {placeholders} differ from the current text (a name or an amount would be lost),
//  - it is not written in the language's own script.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { langOf } from "./scan.ts";

const ROOT = new URL("../../../", import.meta.url).pathname;
const [csvPath, ...flags] = process.argv.slice(2);
if (!csvPath) throw new Error("usage: apply.ts <sheet.csv> [--write]");
const write = flags.includes("--write");

/** A small CSV reader: quoted cells, doubled quotes, newlines inside cells. */
function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i] as string;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) rows.push([...row, cell]);
  return rows;
}

const holes = (s: string) => [...(s.match(/\$\{[^}]*\}|\{\w+\}/g) ?? [])].sort().join("|");
const [head, ...body] = readCsv(readFileSync(join(ROOT, csvPath), "utf8"));
const col = (n: string) => (head ?? []).indexOf(n);
const OWN = {
  kn: /\p{Script=Kannada}/u,
  bn: /\p{Script=Bengali}/u,
  ta: /\p{Script=Tamil}/u,
  te: /\p{Script=Telugu}/u,
  mr: /\p{Script=Devanagari}/u,
};

type Edit = { file: string; start: number; oldText: string; newText: string };
const edits: Edit[] = [];
let refused = 0;
for (const r of body) {
  const corrected = (r[col("corrected")] ?? "").trim();
  if (corrected === "") continue;
  const id = r[col("id")] ?? "";
  const current = r[col("current")] ?? "";
  const [file, , start] = id.split(":") as [string, string, string];
  const why = (m: string) => {
    refused++;
    console.log(`REFUSED ${id}: ${m}`);
  };
  const src = readFileSync(join(ROOT, file), "utf8");
  let at = Number(start);
  if (src.slice(at, at + current.length) !== current) {
    // the file moved on since the sheet was made: the text is still right when it occurs exactly once
    const first = src.indexOf(current);
    if (first < 0 || src.indexOf(current, first + 1) >= 0) {
      why("the source no longer has the current text here, or has it more than once");
      continue;
    }
    at = first;
  }
  if (holes(corrected) !== holes(current)) {
    why(`placeholders differ: ${holes(current)} <> ${holes(corrected)}`);
    continue;
  }
  if (/["'`\\\n]/.test(corrected) && !/["'`\\\n]/.test(current)) {
    why("a quote, backslash or line break would break the string");
    continue;
  }
  const lang = langOf(current);
  if (lang && !OWN[lang].test(corrected)) {
    why("not written in its own script");
    continue;
  }
  edits.push({ file, start: at, oldText: current, newText: corrected });
}
// apply from the end of each file, so earlier offsets stay true
for (const file of [...new Set(edits.map((e) => e.file))]) {
  let src = readFileSync(join(ROOT, file), "utf8");
  for (const e of edits.filter((x) => x.file === file).sort((a, b) => b.start - a.start))
    src = src.slice(0, e.start) + e.newText + src.slice(e.start + e.oldText.length);
  if (write) writeFileSync(join(ROOT, file), src);
}
console.log(
  `${edits.length} corrections ${write ? "written" : "ready (add --write)"}, ${refused} refused`,
);
