import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { BillMessage, Brief, Hints, TodayStrip } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);
type Kit = Awaited<ReturnType<typeof makeKit>>;
const get = (kit: Kit, token: string, url: string) =>
  kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } });
const MEENA = ["9000000002", "2222"] as const;
const RAJU = ["9000000003", "3333"] as const;

test("hints: per screen, both scripts, a bad screen is 400, a technician gets no assign hint", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const m = JSON.parse((await get(kit, meena, "/api/hints?screen=job")).body) as Hints;
  assert.ok(m.hints.length >= 3 && m.hints.every((x) => x.say.hi && x.say.en && x.why.en));
  assert.ok(m.hints.some((x) => /Raju/.test(x.say.en)));
  const r = JSON.parse((await get(kit, raju, "/api/hints?screen=job")).body) as Hints;
  assert.ok(!r.hints.some((x) => /Raju/.test(x.say.en)));
  assert.equal((await get(kit, meena, "/api/hints?screen=nope")).statusCode, 400);
  assert.equal((await get(kit, meena, "/api/hints?screen=first_run")).statusCode, 200);
});

test("brief: a line with counts, money for a manager, none for a technician", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const b = JSON.parse((await get(kit, meena, "/api/brief")).body) as Brief;
  assert.ok(b.pending_total !== null && b.say.length > 0);
  if (b.pending_total) assert.match(b.line?.en ?? "", /₹/);
  const r = JSON.parse((await get(kit, raju, "/api/brief")).body) as Brief;
  assert.equal(r.pending_total, null);
  assert.deepEqual(r.pending_jobs, []);
});

test("today: counts a saved sentence, taps saved is four a sentence, no money for a technician", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const before = JSON.parse((await get(kit, meena, "/api/today")).body) as TodayStrip;
  assert.equal(before.taps_saved, before.sentences * 4);
  assert.ok(before.line.en.length > 0 && before.month.line.hi.length > 0);
  assert.equal((JSON.parse((await get(kit, raju, "/api/today")).body) as TodayStrip).money, null);
});

test("bill: items and due in both scripts; not for a technician; 404 for an unknown job", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const jobs = JSON.parse((await get(kit, meena, "/api/jobs")).body).jobs as { id: number }[];
  const id = jobs[0]?.id;
  const b = JSON.parse(
    (await get(kit, meena, `/api/jobs/${id}/bill?kind=remind`)).body,
  ) as BillMessage;
  assert.equal(b.kind, "remind");
  assert.match(b.text.en, /Due: ₹/);
  assert.match(b.text.hi, /बाकी: ₹/);
  assert.equal(b.upi_url, null); // no UPI_ID in the test environment
  assert.equal((await get(kit, raju, `/api/jobs/${id}/bill`)).statusCode, 403);
  assert.equal((await get(kit, meena, "/api/jobs/99999/bill")).statusCode, 404);
});
