// The golden-set ratchet (Phase 8). Every sentence of golden.ts is read by the rules; the ones in golden.baseline.json
// are known misses. A passing sentence must never fail, and a miss that starts passing must come off the baseline, so
// the set only gets better. Set UPDATE_GOLDEN=1 to rewrite the baseline from this run.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { check } from "./checks.ts";
import { SOLO_CTX, TEAM_CTX } from "./fixtures.ts";
import { GOLDEN, type Golden } from "./golden.ts";
import { parse } from "./parser.ts";

const BASELINE = new URL("./golden.baseline.json", import.meta.url);

/** The reading the save would use: the parse, then the checks for a record to save. */
function read(g: Golden) {
  const ctx = g.ctx === "team" ? TEAM_CTX : SOLO_CTX;
  const u = parse(g.text, ctx);
  const c = check(u, g.text, ctx);
  return "u" in c ? c.u : u;
}

/** What differs from the expectation, as lines; empty when the sentence is read as meant. */
export function misses(g: Golden): string[] {
  const u = read(g);
  const e = g.expect;
  const got: Record<string, unknown> = {
    intent: u.intent,
    ref: u.target.ref,
    amount: u.fields.amount,
    amount_kind: u.fields.amount_kind,
    payment: u.fields.payment,
    status: u.fields.status,
    due: u.fields.due,
    paid_now: u.paid_now ?? null,
    discount: u.discount ?? null,
  };
  return Object.entries(e)
    .filter(([k, v]) => got[k] !== v)
    .map(([k, v]) => `${k}: wanted ${JSON.stringify(v)}, read ${JSON.stringify(got[k])}`);
}

test("the golden set: nothing that passed fails, and every known miss is still a miss", () => {
  const known: string[] = JSON.parse(readFileSync(BASELINE, "utf8"));
  const failing = GOLDEN.filter((g) => misses(g).length > 0).map((g) => g.id);
  if (process.env.UPDATE_GOLDEN === "1") {
    writeFileSync(BASELINE, `${JSON.stringify(failing, null, 2)}\n`);
    return;
  }
  const broke = failing.filter((id) => !known.includes(id));
  const fixed = known.filter((id) => !failing.includes(id));
  assert.deepEqual(
    broke.map((id) => `${id}: ${misses(GOLDEN.find((g) => g.id === id) as Golden).join("; ")}`),
    [],
    "a sentence that was read right is now read wrong",
  );
  assert.deepEqual(fixed, [], "these known misses now pass: remove them from golden.baseline.json");
});

test("every golden sentence has a unique id", () => {
  assert.equal(new Set(GOLDEN.map((g) => g.id)).size, GOLDEN.length);
});
