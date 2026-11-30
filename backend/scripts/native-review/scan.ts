// Finds every Kannada, Bengali, Tamil, Telugu and Marathi text in the source: a string or template literal with letters of those
// scripts, with the literals that sit beside it (the Hindi and the English of the same line, the other two languages).
// No parser: a small lexer that knows strings, templates, comments and brackets is enough for this code base.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export type Lit = {
  file: string;
  line: number;
  /** the literal as written, without its quotes: `${...}` stays in a template */
  text: string;
  /** offsets of that text in the file, for the apply step */
  start: number;
  end: number;
  quote: string;
  key: string | null;
  group: number;
};
export type Row = {
  id: string;
  file: string;
  line: number;
  lang: Lang;
  key: string | null;
  text: string;
  hi: string | null;
  en: string | null;
  context: string;
};

export type Lang = "kn" | "bn" | "ta" | "te" | "mr";
const SCRIPTS: Record<"kn" | "bn" | "ta" | "te", RegExp> = {
  kn: /\p{Script=Kannada}/u,
  bn: /\p{Script=Bengali}/u,
  ta: /\p{Script=Tamil}/u,
  te: /\p{Script=Telugu}/u,
};
/**
 * Marathi shares Devanagari with Hindi, so a script cannot name it: a Devanagari text is Marathi only in the Marathi
 * table of the frontend or beside the key `mr`. A Marathi text with no such key (a positional table) is not listed.
 */
export const langOf = (s: string, file = "", key: string | null = null): Lang | null => {
  for (const k of ["kn", "bn", "ta", "te"] as const) if (SCRIPTS[k].test(s)) return k;
  if (/\p{Script=Devanagari}/u.test(s) && (file.endsWith("locales/mr.js") || key === "mr"))
    return "mr";
  return null;
};

/** Every string and template literal of a source, with its bracket group and the property key before it. */
export function lex(src: string, file: string): Lit[] {
  const out: Lit[] = [];
  const stack: number[] = [];
  let nextGroup = 1;
  let i = 0;
  let line = 1;
  let lastKey: string | null = null;
  let lastIdent = "";
  const group = () => stack[stack.length - 1] ?? 0;
  while (i < src.length) {
    const c = src[i] as string;
    if (c === "\n") {
      line++;
      i++;
    } else if (c === "/" && src[i + 1] === "/") {
      while (i < src.length && src[i] !== "\n") i++;
    } else if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end < 0 ? src.length : end + 2;
      line += (src.slice(i, stop).match(/\n/g) ?? []).length;
      i = stop;
    } else if (c === '"' || c === "'" || c === "`") {
      const startLine = line;
      let j = i + 1;
      let depth = 0;
      for (; j < src.length; j++) {
        const d = src[j] as string;
        if (d === "\n") line++;
        if (d === "\\") {
          j++;
          continue;
        }
        if (c === "`" && d === "$" && src[j + 1] === "{") {
          depth++;
          j++;
          continue;
        }
        if (c === "`" && d === "}" && depth > 0) {
          depth--;
          continue;
        }
        if (d === c && depth === 0) break;
      }
      out.push({
        file,
        line: startLine,
        text: src.slice(i + 1, j),
        start: i + 1,
        end: j,
        quote: c,
        key: lastKey,
        group: group(),
      });
      lastKey = null;
      i = j + 1;
    } else if (c === "{" || c === "(" || c === "[") {
      stack.push(nextGroup++);
      lastKey = null;
      i++;
    } else if (c === "}" || c === ")" || c === "]") {
      stack.pop();
      lastKey = null;
      i++;
    } else if (/[\p{L}_$]/u.test(c)) {
      let j = i;
      while (j < src.length && /[\p{L}\p{N}_$]/u.test(src[j] as string)) j++;
      lastIdent = src.slice(i, j);
      // `key:` before a literal
      const after = src.slice(j).match(/^\s*:/);
      lastKey = after ? lastIdent : null;
      i = j;
    } else {
      if (c === ":" || /\s/.test(c)) {
        /* keep lastKey across the colon and spaces */
      } else lastKey = null;
      i++;
    }
  }
  return out;
}

/** Source files that can hold texts: the backend and shared code (not tests), the frontend string tables. */
export function sourceFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === "node_modules" || name === "dist" || name === "corpus") continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|js|jsx)$/.test(name) && !/\.test\.(ts|js|jsx)$/.test(name)) out.push(p);
    }
  };
  for (const d of [
    "backend/src",
    "shared",
    "frontend/src/strings",
    "frontend/src/api/live",
    "frontend/src/lib",
  ])
    walk(join(root, d));
  return out.filter(
    (f) =>
      !f.includes("/say/lexicon") &&
      !f.includes("/say/numbers") &&
      !f.includes("/say/names") &&
      !f.includes("/say/golden"),
  );
}

/** Every review row: each text in kn, bn, ta, te or mr with the English and Hindi that stand beside it. */
export function scan(root: string): Row[] {
  const rows: Row[] = [];
  for (const file of sourceFiles(root)) {
    const src = readFileSync(file, "utf8");
    const lits = lex(src, relative(root, file));
    const byGroup = new Map<number, Lit[]>();
    for (const l of lits) byGroup.set(l.group, [...(byGroup.get(l.group) ?? []), l]);
    for (const l of lits) {
      const lang = langOf(l.text, file, l.key);
      if (!lang) continue;
      const mates = byGroup.get(l.group) ?? [];
      const pick = (k: string) =>
        mates.find((m) => m.key === k && !langOf(m.text, file, m.key))?.text ?? null;
      // a table keyed by the English key (frontend locales): the key is the context
      rows.push({
        id: `${relative(root, file)}:${l.line}:${l.start}`,
        file: relative(root, file),
        line: l.line,
        lang,
        key: l.key,
        text: l.text,
        hi: pick("hi"),
        en: pick("en"),
        context: src.split("\n")[l.line - 1]?.trim().slice(0, 140) ?? "",
      });
    }
  }
  return rows;
}
