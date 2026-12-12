import assert from "node:assert/strict";
import { test } from "node:test";
import { JUDGE_KITS, TEAM_LOGINS } from "./config.ts";

test("the seeded logins are 17 distinct ten-digit numbers", () => {
  assert.equal(TEAM_LOGINS.length, 5);
  assert.equal(JUDGE_KITS.length, 4);
  const phones = [
    ...TEAM_LOGINS.map((l) => l.phone),
    ...JUDGE_KITS.flatMap((k) => [k.imran.phone, k.raju.phone, k.meena.phone]),
  ];
  assert.equal(phones.length, 17);
  assert.equal(new Set(phones).size, 17);
  for (const p of phones) assert.match(p, /^\d{10}$/);
});

test("the judge kits match design section 9", () => {
  const k1 = JUDGE_KITS[0];
  const k4 = JUDGE_KITS[3];
  assert.deepEqual([k1?.imran.phone, k1?.imran.otp], ["9000010001", "710001"]);
  assert.deepEqual([k1?.raju.phone, k1?.raju.otp], ["9000020001", "720001"]);
  assert.deepEqual([k4?.meena.phone, k4?.meena.otp], ["9000030004", "730004"]);
});
