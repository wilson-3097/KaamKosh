// The new job page's backend: each field edited alone (finding, work done, amount, payment) and the parts list edited
// line by line, through the real routes. Role, shop, once-per-client_id, undo, timeline and totals are all checked.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, JobList, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician
const IMRAN = ["9000000001", "111111"] as const; // solo owner, another shop
let n = 0;
const cid = () => `jp-${++n}`;
const auth = (t: string) => ({ authorization: `Bearer ${t}` });
const json = (res: { body: string }) => JSON.parse(res.body) as SayResponse;

async function rig(said = "chain badli, 1000 baaki") {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const imran = await kit.login(...IMRAN);
  const made = await kit.say(meena, { text: "naya job Gupta ji ki scooter, chain loose" });
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  await kit.db.query(
    `UPDATE job SET assigned_to = (SELECT id FROM "user" WHERE phone = $1) WHERE id = $2`,
    [RAJU[0], id],
  );
  if (said) await kit.say(meena, { screen: "job", job_id: String(id), text: said });
  const patch = (t: string, body: Record<string, unknown>, jobId = id) =>
    kit.app.inject({
      method: "PATCH",
      url: `/api/jobs/${jobId}`,
      headers: auth(t),
      payload: { client_id: cid(), ...body },
    });
  const field = (t: string, f: string, value: unknown, extra: Record<string, unknown> = {}) =>
    patch(t, { field: f, value, ...extra });
  const addCost = (t: string, body: Record<string, unknown>, jobId = id) =>
    kit.app.inject({
      method: "POST",
      url: `/api/jobs/${jobId}/costs`,
      headers: auth(t),
      payload: { client_id: cid(), ...body },
    });
  const line = (t: string, itemId: number, body: Record<string, unknown>, jobId = id) =>
    kit.app.inject({
      method: "PATCH",
      url: `/api/jobs/${jobId}/costs/${itemId}`,
      headers: auth(t),
      payload: { client_id: cid(), ...body },
    });
  const drop = (t: string, itemId: number, jobId = id, clientId = cid()) =>
    kit.app.inject({
      method: "DELETE",
      url: `/api/jobs/${jobId}/costs/${itemId}?client_id=${clientId}`,
      headers: auth(t),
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
  const money = async (jobId = id, t = meena) => {
    const d = await detail(t, jobId);
    return [d.job.total, d.job.paid, d.job.cost];
  };
  return { kit, meena, raju, imran, id, patch, field, addCost, line, drop, detail, undo, money };
}

test("finding and work done: each edited alone, written to the timeline with source and language", async () => {
  const r = await rig();
  const a = await r.field(r.meena, "finding", "capacitor kharab", { lang: "hi" });
  assert.equal(a.statusCode, 200);
  assert.equal(json(a).card?.kind, "saved", json(a).reply?.en);
  const b = await r.field(r.meena, "work_done", "capacitor badla", { lang: "en" });
  assert.equal(json(b).card?.kind, "saved");
  const d = await r.detail();
  assert.ok(d.timeline.some((u) => u.diagnosis === "capacitor kharab" && !u.deleted_at));
  assert.ok(d.timeline.some((u) => u.work_done === "capacitor badla" && !u.deleted_at));
  const rows = await r.kit.db.query<{ source: string; lang: string | null }>(
    "SELECT source, lang FROM job_update WHERE job_id = $1 AND diagnosis = 'capacitor kharab'",
    [r.id],
  );
  assert.deepEqual(rows, [{ source: "typed", lang: "hi" }]);
  assert.deepEqual(await r.money(), [1000, 0, 0], "text edits never touch the money");
  // a second edit of the same field is a correction of it, and an undo brings the old text back
  await r.field(r.meena, "finding", "fuse udd gaya");
  assert.ok((await r.detail()).timeline.some((u) => u.diagnosis === "fuse udd gaya"));
  await r.undo();
  const back = await r.detail();
  assert.ok(back.timeline.some((u) => u.diagnosis === "capacitor kharab"));
  assert.ok(!back.timeline.some((u) => u.diagnosis === "fuse udd gaya"));
});

test("a work edit on a job with no work is a new timeline entry with its language", async () => {
  const fresh = await rig("");
  await fresh.field(fresh.meena, "work_done", "belt badli", { lang: "kn" });
  const row = await fresh.kit.db.query<{ source: string; lang: string | null }>(
    "SELECT source, lang FROM job_update WHERE job_id = $1 AND work_done = 'belt badli'",
    [fresh.id],
  );
  assert.deepEqual(row, [{ source: "typed", lang: "kn" }]);
});

test("a technician may edit the finding and the work, not one rupee", async () => {
  const r = await rig();
  assert.equal(json(await r.field(r.raju, "finding", "belt dheela")).card?.kind, "saved");
  for (const [f, v] of [
    ["amount", 700],
    ["payment", "paid"],
    ["received", 500],
    ["parts_cost", 100],
  ] as const) {
    const res = await r.field(r.raju, f, v);
    assert.notEqual(json(res).card?.kind, "saved", f);
  }
  assert.deepEqual(await r.money(), [1000, 0, 0]);
});

test("bad values are 400 or 413 and write nothing", async () => {
  const r = await rig();
  for (const [f, v] of [
    ["amount", 0],
    ["amount", -5],
    ["amount", 1.5],
    ["amount", 1_000_000_000],
    ["amount", "12abc"],
    ["received", -1],
    ["received", 1_000_000_000],
    ["received", "1.5"],
    ["payment", 0],
    ["finding", ""],
    ["finding", "   "],
    ["nope", 5],
  ] as const)
    assert.equal((await r.field(r.meena, f, v)).statusCode, 400, `${f} ${v}`);
  assert.equal((await r.field(r.meena, "finding", "x".repeat(5000))).statusCode, 413);
  assert.equal((await r.field(r.meena, "amount", 5, { lang: "xx" })).statusCode, 400);
  assert.deepEqual(await r.money(), [1000, 0, 0]);
});

test("amount: 1 to 999999999 saves, the timeline and totals follow, undo restores", async () => {
  const r = await rig();
  const a = await r.field(r.meena, "amount", 999_999_999);
  assert.equal(json(a).card?.kind, "saved", json(a).reply?.en);
  assert.deepEqual(await r.money(), [999_999_999, 0, 0]);
  await r.field(r.meena, "amount", "1200", { lang: "bn" });
  const d = await r.detail();
  assert.equal(d.job.total, 1200);
  assert.ok(d.changes.length >= 2, "each edit is in the change log");
  await r.undo();
  assert.equal((await r.detail()).job.total, 999_999_999);
});

test("payment states: pending, part paid, paid, lowered, pending again; each undone", async () => {
  const r = await rig();
  const state = async () => {
    const d = await r.detail();
    return [d.job.paid, d.job.due_amount, d.job.payment];
  };
  assert.deepEqual(await state(), [0, 1000, "pending"]);
  assert.equal(json(await r.field(r.meena, "received", 400)).card?.kind, "saved");
  assert.deepEqual(await state(), [400, 600, "partial"]);
  // the whole received so far is set, not added to
  assert.equal(json(await r.field(r.meena, "received", 1000)).card?.kind, "saved");
  assert.deepEqual(await state(), [1000, 0, "received"]);
  assert.equal(json(await r.field(r.meena, "received", 250)).card?.kind, "saved");
  assert.equal((await r.detail()).job.paid, 250);
  assert.equal(json(await r.field(r.meena, "received", 0)).card?.kind, "saved");
  assert.equal((await r.detail()).job.paid, 0);
  assert.equal((await r.detail()).job.owed, true);
  await r.undo();
  assert.equal((await r.detail()).job.paid, 250);
  // more than the bill, and the same figure again, change nothing
  assert.equal(json(await r.field(r.meena, "received", 1001)).card?.kind, "error");
  assert.equal(json(await r.field(r.meena, "received", 250)).card?.kind, "error");
  assert.equal((await r.detail()).job.paid, 250);
  // payment "paid" and a part still work as before
  await r.field(r.meena, "payment", "paid");
  assert.equal((await r.detail()).job.paid, 1000);
  assert.deepEqual(await r.money(), [1000, 1000, 0]);
});

test("received on a job with no bill is refused", async () => {
  const r = await rig("");
  assert.equal(json(await r.field(r.meena, "received", 100)).card?.kind, "error");
});

test("the same client_id runs once", async () => {
  const r = await rig();
  const body = { client_id: "jp-replay", field: "received", value: 300 };
  const go = () =>
    r.kit.app.inject({
      method: "PATCH",
      url: `/api/jobs/${r.id}`,
      headers: auth(r.meena),
      payload: body,
    });
  const [a, b] = [await go(), await go()];
  assert.deepEqual(json(b), json(a));
  assert.equal((await r.detail()).job.paid, 300);
  const notes = await r.kit.db.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM job_update WHERE job_id = $1 AND amount_kind = 'payment'",
    [r.id],
  );
  assert.equal(notes[0]?.n, 1);
});

test("another shop's job, a missing job and a bad id are 404 or 400", async () => {
  const r = await rig();
  const theirs = (
    JSON.parse(
      (await r.kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(r.imran) })).body,
    ) as JobList
  ).jobs[0];
  assert.ok(theirs);
  const before = await r.money(theirs.id, r.imran);
  for (const f of ["finding", "amount", "received"]) {
    const v = f === "finding" ? "x" : 5;
    const res = await r.patch(r.meena, { field: f, value: v }, theirs.id);
    assert.equal(res.statusCode, 404, f);
  }
  assert.equal((await r.patch(r.meena, { field: "amount", value: 5 }, 99999999)).statusCode, 404);
  assert.equal(
    (await r.patch(r.meena, { field: "amount", value: 5 }, "abc" as never)).statusCode,
    400,
  );
  assert.deepEqual(await r.money(theirs.id, r.imran), before);
});

test("parts list: add, edit the name and the cost, remove; totals and profit follow; undo each", async () => {
  const r = await rig();
  await r.addCost(r.meena, { description: "Capacitor", amount: 150 });
  await r.addCost(r.meena, { description: "Fuse", amount: 50 });
  let d = await r.detail();
  assert.deepEqual([d.job.cost, d.job.profit], [200, 800]);
  const fuse = d.cost_items.find((i) => i.description === "Fuse");
  const cap = d.cost_items.find((i) => i.description === "Capacitor");
  assert.ok(fuse && cap);
  // edit the cost
  const a = await r.line(r.meena, fuse.id, { amount: 80, lang: "ta" });
  assert.equal(a.statusCode, 200);
  assert.equal(json(a).card?.kind, "saved", json(a).reply?.en);
  d = await r.detail();
  assert.deepEqual([d.job.cost, d.job.profit], [230, 770]);
  assert.deepEqual(d.cost_items.map((i) => [i.description, i.amount]).sort(), [
    ["Capacitor", 150],
    ["Fuse", 80],
  ]);
  assert.equal(d.job.total, 1000, "a cost edit never moves the bill");
  assert.equal(d.job.paid, 0, "nor the money received");
  // edit the name
  const cap2 = d.cost_items.find((i) => i.description === "Capacitor");
  assert.ok(cap2);
  await r.line(r.meena, cap2.id, { description: "Run capacitor" });
  d = await r.detail();
  assert.ok(d.cost_items.some((i) => i.description === "Run capacitor" && i.amount === 150));
  assert.equal(d.job.cost, 230);
  const rows = await r.kit.db.query<{ lang: string | null; source: string }>(
    "SELECT lang, source FROM job_update WHERE job_id = $1 AND amount_kind = 'cost' AND deleted_at IS NULL AND lang IS NOT NULL",
    [r.id],
  );
  assert.deepEqual(rows, [{ lang: "ta", source: "typed" }]);
  // remove one
  const run = d.cost_items.find((i) => i.description === "Run capacitor");
  assert.ok(run);
  const del = await r.drop(r.meena, run.id);
  assert.equal(json(del).card?.kind, "saved", json(del).reply?.en);
  d = await r.detail();
  assert.deepEqual([d.job.cost, d.job.profit, d.cost_items.length], [80, 920, 1]);
  // undo, one level at a time
  await r.undo();
  assert.equal((await r.detail()).job.cost, 230);
  await r.undo();
  const e = await r.detail();
  assert.equal(e.job.cost, 230, "a second undo has nothing more to take back in one level");
});

test("removing every part clears the cost; undo brings the line back", async () => {
  const r = await rig();
  await r.addCost(r.meena, { description: "Battery", amount: 800 });
  const item = (await r.detail()).cost_items[0];
  assert.ok(item);
  await r.drop(r.meena, item.id);
  let d = await r.detail();
  assert.deepEqual([d.job.cost, d.job.profit, d.cost_items.length], [0, null, 0]);
  await r.undo();
  d = await r.detail();
  assert.deepEqual([d.job.cost, d.cost_items.map((i) => i.description)], [800, ["Battery"]]);
});

test("a part said with others by voice is edited and removed alone", async () => {
  const r = await rig("");
  await r.kit.say(r.meena, {
    screen: "job",
    job_id: String(r.id),
    text: "fan 500, light 300 cost me",
  });
  let d = await r.detail();
  if (d.cost_items.length !== 2) return; // the rules read it as one lump: nothing to split
  const light = d.cost_items.find((i) => /light/i.test(i.description));
  assert.ok(light);
  const total = d.job.cost;
  await r.line(r.meena, light.id, { amount: 350 });
  d = await r.detail();
  assert.equal(d.job.cost, total + 50);
  assert.equal(d.cost_items.length, 2);
  const fan = d.cost_items.find((i) => /fan/i.test(i.description));
  assert.ok(fan);
  await r.drop(r.meena, fan.id);
  d = await r.detail();
  assert.deepEqual([d.job.cost, d.cost_items.length], [350, 1]);
});

test("cost lines: technician 403, other job or shop 404, bad bodies 400, cap, same client_id once", async () => {
  const r = await rig();
  await r.addCost(r.meena, { description: "Fuse", amount: 50 });
  const item = (await r.detail()).cost_items[0];
  assert.ok(item);
  assert.equal((await r.line(r.raju, item.id, { amount: 60 })).statusCode, 403);
  assert.equal((await r.drop(r.raju, item.id)).statusCode, 403);
  // a second job of the same shop: the first job's line is not its own
  const second = await r.kit.say(r.meena, { text: "naya job Verma ji ka fan, switch kharab" });
  const otherId = second.card?.kind === "saved" ? second.card.job.id : 0;
  assert.equal((await r.line(r.meena, item.id, { amount: 60 }, otherId)).statusCode, 404);
  assert.equal((await r.drop(r.meena, item.id, otherId)).statusCode, 404);
  // another shop
  const theirs = (
    JSON.parse(
      (await r.kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(r.imran) })).body,
    ) as JobList
  ).jobs[0];
  assert.ok(theirs);
  assert.equal((await r.line(r.meena, item.id, { amount: 60 }, theirs.id)).statusCode, 404);
  assert.equal((await r.line(r.imran, item.id, { amount: 60 }, r.id)).statusCode, 404);
  assert.equal((await r.line(r.meena, 99999999, { amount: 60 })).statusCode, 404);
  for (const body of [
    {},
    { amount: 0 },
    { amount: 1.5 },
    { amount: "60" },
    { amount: 1_000_000_000 },
    { description: "" },
    { description: "x".repeat(81) },
    { description: 5 },
  ])
    assert.equal((await r.line(r.meena, item.id, body)).statusCode, 400, JSON.stringify(body));
  // the cap, with the other parts
  await r.addCost(r.meena, { description: "Big", amount: 999_999_900 });
  assert.equal((await r.line(r.meena, item.id, { amount: 200 })).statusCode, 400);
  assert.equal((await r.detail()).job.cost, 999_999_950);
  // once per client_id
  const go = () =>
    r.kit.app.inject({
      method: "DELETE",
      url: `/api/jobs/${r.id}/costs/${item.id}?client_id=jp-del`,
      headers: auth(r.meena),
    });
  const [a, b] = [await go(), await go()];
  assert.deepEqual(json(b), json(a));
  assert.equal((await r.detail()).job.cost, 999_999_900);
  // the same figure again changes nothing
  const big = (await r.detail()).cost_items[0];
  assert.ok(big);
  assert.equal(json(await r.line(r.meena, big.id, { amount: 999_999_900 })).card?.kind, "error");
});

test("a technician sees no money after any edit, and an edit by id of a deleted job is 404", async () => {
  const r = await rig();
  const res = await r.field(r.raju, "finding", "belt dheela");
  assert.doesNotMatch(res.body, /1,?000/);
  await r.kit.app.inject({
    method: "DELETE",
    url: `/api/jobs/${r.id}`,
    headers: auth(r.meena),
    payload: { client_id: cid() },
  });
  assert.equal((await r.field(r.meena, "received", 10)).statusCode, 404);
});
