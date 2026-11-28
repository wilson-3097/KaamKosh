// The data the Jobs list, the manager's home and the account menu draw: tab counts, day groups, search, cost
// requests, pending money, today's line, phone and trade.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobList, ManagerSummary, Me } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);
type Kit = Awaited<ReturnType<typeof makeKit>>;
const get = (kit: Kit, token: string, url: string) =>
  kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } });
const MEENA = ["9000000002", "2222"] as const;
const IMRAN = ["9000000001", "1111"] as const;

test("jobs: tab counts are the whole shop's, a tab and a search narrow the rows, groups have headers", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const all = JSON.parse((await get(kit, t, "/api/jobs")).body) as JobList;
  assert.equal(all.counts.all, all.jobs.length);
  assert.equal(all.groups.flatMap((g) => g.ids).length, all.jobs.length);
  assert.ok(all.groups.every((g) => g.label.en && g.label.hi));
  const late = JSON.parse((await get(kit, t, "/api/jobs?tab=late")).body) as JobList;
  assert.equal(late.jobs.length, all.counts.late);
  assert.ok(late.jobs.every((j) => j.overdue));
  assert.equal(late.counts.all, all.counts.all);
  const q = JSON.parse((await get(kit, t, "/api/jobs?q=sharma")).body) as JobList;
  assert.ok(q.jobs.length > 0 && q.jobs.every((j) => /sharma/i.test(j.customer ?? "")));
  assert.equal((await get(kit, t, "/api/jobs?tab=nope")).statusCode, 400);
});

test("manager summary: cost requests, pending money, and the day line", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const s = JSON.parse((await get(kit, t, "/api/summary")).body) as ManagerSummary;
  assert.equal(s.kind, "manager");
  assert.ok(Array.isArray(s.cost_requests));
  assert.equal(
    s.pending.total,
    s.pending.jobs.reduce((n, j) => n + j.due_amount, 0),
  );
  assert.match(s.today.day_line?.en ?? "", /completed, \d+ updates?, \d+ new job/);
});

test("me: the phone, the trade and the menu line are ready to show", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const me = JSON.parse((await get(kit, t, "/api/me")).body) as Me;
  assert.equal(me.user.phone_label, "+91 90000 00001");
  assert.ok(me.user.trade.label.en.length > 0);
  assert.match(me.user.subtitle.en, /works alone/);
});
