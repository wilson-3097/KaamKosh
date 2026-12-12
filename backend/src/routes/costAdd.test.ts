// POST /api/jobs/:id/costs: one more part, scoped by role and shop, once per client_id, undone by /api/undo.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, JobList, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician
const IMRAN = ["9000000001", "111111"] as const; // solo owner, another shop
let n = 0;
const cid = () => `ca-${++n}`;
const auth = (t: string) => ({ authorization: `Bearer ${t}` });

async function rig() {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const imran = await kit.login(...IMRAN);
  const made = await kit.say(meena, { text: "naya job Gupta ji ki scooter, chain loose" });
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  // the technician reads only jobs they are involved in
  await kit.db.query(
    `UPDATE job SET assigned_to = (SELECT id FROM "user" WHERE phone = $1) WHERE id = $2`,
    [RAJU[0], id],
  );
  await kit.say(meena, { screen: "job", job_id: String(id), text: "chain badli, 1000 baaki" });
  const add = (t: string, body: Record<string, unknown>, jobId = id) =>
    kit.app.inject({
      method: "POST",
      url: `/api/jobs/${jobId}/costs`,
      headers: auth(t),
      payload: { client_id: cid(), ...body },
    });
  const detail = async (t = meena, jobId = id) =>
    JSON.parse(
      (await kit.app.inject({ method: "GET", url: `/api/jobs/${jobId}`, headers: auth(t) })).body,
    ) as JobDetail;
  const undo = (t = meena) =>
    kit.app.inject({
      method: "POST",
      url: "/api/undo",
      headers: auth(t),
      payload: { client_id: cid() },
    });
  return { kit, meena, raju, imran, id, add, detail, undo };
}
const json = (res: { body: string }) => JSON.parse(res.body) as SayResponse;

test("a manager adds parts: cost and profit follow, items show, undo takes the last one away", async () => {
  const r = await rig();
  const a = await r.add(r.meena, { description: "Capacitor", amount: 150 });
  assert.equal(a.statusCode, 200);
  assert.equal(json(a).card?.kind, "saved", json(a).reply?.en);
  let d = await r.detail();
  assert.deepEqual([d.job.total, d.job.cost, d.job.profit], [1000, 150, 850]);
  assert.deepEqual(
    d.cost_items.map((i) => [i.description, i.amount]),
    [["Capacitor", 150]],
  );
  assert.equal(d.job.paid, 0, "a cost is never money received");
  assert.equal(d.job.total, 1000, "a cost is never the corrected bill");
  // a second part adds, never replaces
  await r.add(r.meena, { description: "Fuse", amount: 50 });
  d = await r.detail();
  assert.deepEqual([d.job.cost, d.job.profit], [200, 800]);
  assert.equal(d.cost_items.length, 2);
  // undo removes only the last part, update and item together
  const u = await r.undo();
  assert.equal(json(u).card?.kind, "done", json(u).reply?.en);
  d = await r.detail();
  assert.deepEqual([d.job.cost, d.job.profit], [150, 850]);
  assert.deepEqual(
    d.cost_items.map((i) => i.description),
    ["Capacitor"],
  );
  // one undo level, as everywhere: a fresh add can be undone again, back to the first part
  await r.add(r.meena, { description: "Wire", amount: 20 });
  await r.undo();
  d = await r.detail();
  assert.deepEqual([d.job.cost, d.cost_items.length], [150, 1]);
});

test("a solo owner may add a part", async () => {
  const r = await rig();
  const jobs = JSON.parse(
    (await r.kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(r.imran) })).body,
  ) as JobList;
  const mine = jobs.jobs[0];
  assert.ok(mine);
  const res = await r.add(r.imran, { description: "Wire", amount: 40 }, mine.id);
  assert.equal(res.statusCode, 200);
  assert.equal(json(res).card?.kind, "saved", json(res).reply?.en);
});

test("a technician gets 403 and nothing is written", async () => {
  const r = await rig();
  const res = await r.add(r.raju, { description: "Capacitor", amount: 150 });
  assert.equal(res.statusCode, 403);
  assert.equal(JSON.parse(res.body).error, "not_allowed");
  assert.equal((await r.detail()).job.cost, 0);
});

test("a job of another shop, a missing job and a deleted job are 404", async () => {
  const r = await rig();
  // Imran's shop is not Meena's: his job id is not hers to touch
  const jobs = JSON.parse(
    (await r.kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(r.imran) })).body,
  ) as JobList;
  const theirs = jobs.jobs[0];
  assert.ok(theirs);
  assert.equal((await r.add(r.meena, { description: "X", amount: 5 }, theirs.id)).statusCode, 404);
  assert.equal((await r.add(r.meena, { description: "X", amount: 5 }, 99999999)).statusCode, 404);
  await r.kit.app.inject({
    method: "DELETE",
    url: `/api/jobs/${r.id}`,
    headers: auth(r.meena),
    payload: { client_id: cid() },
  });
  assert.equal((await r.add(r.meena, { description: "X", amount: 5 })).statusCode, 404);
  const other = await r.kit.db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM job_item WHERE kind = 'cost' AND description = 'X'",
  );
  assert.equal(other[0]?.n, 0);
});

test("the same client_id runs once: the replay answers the same and adds no row", async () => {
  const r = await rig();
  const body = { client_id: "ca-replay", description: "Capacitor", amount: 150 };
  const post = () =>
    r.kit.app.inject({
      method: "POST",
      url: `/api/jobs/${r.id}/costs`,
      headers: auth(r.meena),
      payload: body,
    });
  const [a, b] = [await post(), await post()];
  assert.equal(a.statusCode, 200);
  assert.deepEqual(json(b), json(a));
  assert.equal((await r.detail()).job.cost, 150);
  const rows = await r.kit.db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM job_item WHERE kind = 'cost' AND job_id = $1",
    [r.id],
  );
  assert.equal(rows[0]?.n, 1);
});

test("bad bodies are 400", async () => {
  const r = await rig();
  for (const body of [
    { description: "", amount: 10 },
    { description: "   ", amount: 10 },
    { description: "x".repeat(81), amount: 10 },
    { description: "ok", amount: 0 },
    { description: "ok", amount: -5 },
    { description: "ok", amount: 1.5 },
    { description: "ok", amount: "150" },
    { description: "ok", amount: 1_000_000_000 },
    { description: 7, amount: 10 },
    { amount: 10 },
  ])
    assert.equal((await r.add(r.meena, body)).statusCode, 400, JSON.stringify(body));
  assert.equal((await r.detail()).job.cost, 0);
});

test("a technician sees no part, no cost and no profit on the job", async () => {
  const r = await rig();
  await r.add(r.meena, { description: "Capacitor", amount: 150 });
  const raw = (
    await r.kit.app.inject({ method: "GET", url: `/api/jobs/${r.id}`, headers: auth(r.raju) })
  ).body;
  assert.doesNotMatch(raw, /Capacitor/);
  const d = JSON.parse(raw) as JobDetail;
  assert.deepEqual(d.cost_items, []);
  assert.equal(d.job.cost, 0);
});

test("parts that together pass the money cap are a 400 and add nothing", async () => {
  const r = await rig();
  assert.equal((await r.add(r.meena, { description: "A", amount: 999_999_999 })).statusCode, 200);
  assert.equal((await r.add(r.meena, { description: "B", amount: 1 })).statusCode, 400);
  assert.equal((await r.detail()).cost_items.length, 1);
});
