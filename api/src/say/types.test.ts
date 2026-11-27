import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyUnderstood } from "./types.ts";

test("emptyUnderstood: every field null, false or empty, for any intent", () => {
  const u = emptyUnderstood("ask_history");
  assert.equal(u.intent, "ask_history");
  assert.deepEqual(u.target, {
    named: false,
    job_number: null,
    ref: null,
    alternatives: [],
    customer_said: null,
    place_said: null,
    vehicle_said: null,
    plate_last4: null,
  });
  assert.deepEqual(
    Object.values(u.fields).filter((v) => v !== null),
    [[]],
  ); // only parts is not null
  assert.deepEqual(u.fields.parts, []);
  assert.equal(u.correct, null);
  assert.equal(u.count_type, null);
});

test("emptyUnderstood returns a fresh object each time", () => {
  const a = emptyUnderstood("unknown");
  const b = emptyUnderstood("unknown");
  a.fields.parts.push("x");
  a.target.alternatives.push("v1");
  assert.deepEqual(b.fields.parts, []);
  assert.deepEqual(b.target.alternatives, []);
});
