// npm run i18n:report [-- --strict]
// What Kannada, Bengali and Tamil still lack: every key of the English tables with no text in ./src/strings/locales,
// every text that fills other {placeholders} than the English one, and every key the English tables no longer have.
// Nothing here is a test: a missing key shows English on screen. --strict exits 1 for a release check.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIR = new URL("../src/strings/", import.meta.url).pathname;
const LANGS = ["kn", "bn", "ta"];
// A language's name is written in its own script, the same in every language: nothing to translate.
const NEUTRAL = /^lang\./;
const holes = (t) => (String(t).match(/\{\w+\}/g) ?? []).sort().join();

const english = {};
const area = {};
for (const f of fs.readdirSync(DIR).sort()) {
  if (!f.endsWith(".js") || f === "index.js" || f.endsWith(".test.js")) continue;
  const mod = await import(pathToFileURL(path.join(DIR, f)).href);
  for (const [key, text] of Object.entries(mod.default?.en ?? {})) {
    if (NEUTRAL.test(key)) continue;
    english[key] = text;
    area[key] = f.replace(/\.js$/, "");
  }
}

let trouble = 0;
console.log(`${Object.keys(english).length} English keys\n`);
for (const lang of LANGS) {
  const file = path.join(DIR, "locales", `${lang}.js`);
  const table = fs.existsSync(file) ? (await import(pathToFileURL(file).href)).default : {};
  const missing = Object.keys(english).filter((k) => !(k in table));
  const stale = Object.keys(table).filter(
    (k) => k in english && holes(table[k]) !== holes(english[k]),
  );
  const orphan = Object.keys(table).filter((k) => !(k in english));
  const done = Object.keys(english).length - missing.length;
  console.log(
    `${lang}: ${done} translated, ${missing.length} missing, ${stale.length} with other {placeholders}, ${orphan.length} not in English`,
  );
  const byArea = {};
  for (const k of missing) {
    byArea[area[k]] ??= [];
    byArea[area[k]].push(k);
  }
  for (const [a, keys] of Object.entries(byArea))
    console.log(`   missing in ${a}: ${keys.join(", ")}`);
  for (const k of stale)
    console.log(`   placeholders differ: ${k}: ${table[k]}  <>  ${english[k]}`);
  trouble += missing.length + stale.length;
}
if (process.argv.includes("--strict") && trouble) process.exitCode = 1;
