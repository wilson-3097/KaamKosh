// The corpus ratchet. corpus/*.json holds sentences in hi, hinglish, en, kn, bn, ta and mr with what each one means (see
// corpus/README.md). The rules and checks read every row. corpus.baseline.json lists the rows that read right ("ok")
// and the rows that read WRONG ("wrong": a different value than meant, so a wrong save if the model were away).
//  - a row in "ok" must stay ok, and no row may be wrong unless it is in "wrong": the set only gets better;
//  - a row that improves must come off the baseline: UPDATE_CORPUS=1 node --test src/say/corpus.test.ts rewrites it.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { type CorpusRow, judge, readRow } from "./corpusEval.ts";

const DIR = new URL("./corpus", import.meta.url).pathname;
const BASELINE = new URL("./corpus.baseline.json", import.meta.url);

const rows: CorpusRow[] = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), "utf8")) as CorpusRow[]);

const ok: string[] = [];
const wrong: string[] = [];
for (const row of rows) {
  const v = judge(row, readRow(row));
  if (v.ok) ok.push(row.id);
  else if (v.wrong.length) wrong.push(row.id);
}

test("every corpus row has a unique id", () => {
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
});

test("the corpus ratchet: nothing that read right reads worse, nothing reads wrong that did not", () => {
  if (process.env.UPDATE_CORPUS === "1") {
    writeFileSync(BASELINE, `${JSON.stringify({ ok: ok.sort(), wrong: wrong.sort() }, null, 0)}\n`);
    return;
  }
  const base = JSON.parse(readFileSync(BASELINE, "utf8")) as { ok: string[]; wrong: string[] };
  const nowOk = new Set(ok);
  const nowWrong = new Set(wrong);
  const lostOk = base.ok.filter((id) => !nowOk.has(id));
  const newWrong = wrong.filter((id) => !base.wrong.includes(id));
  assert.deepEqual(lostOk, [], "these rows used to read right and no longer do");
  assert.deepEqual(
    newWrong,
    [],
    "these rows now read WRONG (a wrong save): fix them, never baseline them",
  );
  const fixed = base.wrong.filter((id) => !nowWrong.has(id));
  const gained = ok.filter((id) => !base.ok.includes(id));
  assert.deepEqual(
    [...fixed, ...gained],
    [],
    "these rows improved: run UPDATE_CORPUS=1 node --test src/say/corpus.test.ts to take them into corpus.baseline.json",
  );
});
