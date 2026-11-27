import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, iso, istDay, istDayStartUtc } from "./time.ts";

const IST_2359 = "2026-11-28T18:29:00.000Z";
const IST_0001 = "2026-11-28T18:31:00.000Z";

test("istDay follows India time, not UTC", () => {
  assert.equal(istDay(new Date(IST_2359)), "2026-11-28");
  assert.equal(istDay(new Date(IST_0001)), "2026-11-29");
  assert.equal(istDay(new Date("2026-12-31T18:30:00Z")), "2027-01-01");
  assert.equal(istDay(new Date("2026-12-31T18:29:59.999Z")), "2026-12-31");
});

test("addDays is calendar arithmetic", () => {
  assert.equal(addDays("2026-11-30", 1), "2026-12-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(addDays("2026-11-28", 0), "2026-11-28");
  assert.equal(addDays("2026-12-31", 366), "2028-01-01");
});

test("istDayStartUtc is 18:30 UTC the day before", () => {
  assert.equal(iso(istDayStartUtc("2026-11-29")), "2026-11-28T18:30:00.000Z");
  assert.equal(iso(istDayStartUtc("2027-01-01")), "2026-12-31T18:30:00.000Z");
});

test("istDay of the start of a day is that day, a millisecond before is the day before", () => {
  const start = istDayStartUtc("2026-11-29");
  assert.equal(istDay(start), "2026-11-29");
  assert.equal(istDay(new Date(start.getTime() - 1)), "2026-11-28");
});
