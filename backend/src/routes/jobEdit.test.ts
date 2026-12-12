// The job page's inline edits, delete and assign, through the real routes.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, JobSummary, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician
let n = 0;
const cid = () => `je-${++n}`;

type Rig = { kit: Kit; meena: string; raju: string; id: number };
async function rig(said = "chain badli, 1000 baaki"): Promise<Rig> {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const made = await kit.say(meena, { text: "naya job Gupta ji ki scooter, chain loose" });
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  if (said) await kit.say(meena, { screen: "job", job_id: String(id), text: said });
  return { kit, meena, raju, id };
}
const auth = (t: string) => ({ authorization: `Bearer ${t}` });
const patch = (r: Rig, t: string, field: string, value: unknown, id = r.id) =>
  r.kit.app.inject({
    method: "PATCH",
    url: `/api/jobs/${id}`,
    headers: auth(t),
    payload: { field, value, client_id: cid() },
  });
const json = (res: { body: string }) => JSON.parse(res.body) as SayResponse;
const detail = async (r: Rig, t = r.meena, id = r.id) =>
  JSON.parse(
    (await r.kit.app.inject({ method: "GET", url: `/api/jobs/${id}`, headers: auth(t) })).body,
  ) as JobDetail;
const undo = (r: Rig, t = r.meena) =>
  r.kit.app.inject({
    method: "POST",
    url: "/api/undo",
    headers: auth(t),
    payload: { client_id: cid() },
  });

test("parts_cost sets my cost, profit follows, 0 clears, and undo puts it back", async () => {
  const r = await rig();
  const a = await patch(r, r.meena, "parts_cost", 300);
  assert.equal(a.statusCode, 200);
  assert.equal(json(a).card?.kind, "saved", json(a).reply?.en);
  let d = await detail(r);
  assert.deepEqual([d.job.total, d.job.cost, d.job.profit], [1000, 300, 700]);
  // set again: the old cost is replaced, never added to
  await patch(r, r.meena, "parts_cost", "450");
  d = await detail(r);
  assert.deepEqual([d.job.cost, d.job.profit], [450, 550]);
  assert.deepEqual(d.cost_items, [], "the old task costs are replaced by the one figure");
  await undo(r);
  assert.equal((await detail(r)).job.cost, 300, "undo restores the old cost");
  const cleared = await patch(r, r.meena, "parts_cost", 0);
  assert.equal(json(cleared).card?.kind, "saved");
  d = await detail(r);
  assert.deepEqual([d.job.cost, d.job.profit], [0, null]);
  await undo(r);
  assert.equal((await detail(r)).job.cost, 300);
});

test("the first parts cost on a job is undone with its row", async () => {
  const r = await rig();
  await patch(r, r.meena, "parts_cost", 200);
  assert.equal((await detail(r)).job.cost, 200);
  await undo(r);
  assert.equal((await detail(r)).job.cost, 0);
});

test("an amount edit moves profit, and a zero amount or cost-less junk is a 400", async () => {
  const r = await rig();
  await patch(r, r.meena, "parts_cost", 300);
  await patch(r, r.meena, "amount", 1200);
  const d = await detail(r);
  assert.deepEqual([d.job.total, d.job.profit], [1200, 900]);
  for (const [f, v] of [
    ["amount", 0],
    ["parts_cost", -5],
    ["parts_cost", "3.5"],
    ["parts_cost", "abc"],
    ["payment", "maybe"],
    ["payment", 0],
    ["finding", "  "],
    ["nope", "x"],
  ] as const)
    assert.equal((await patch(r, r.meena, f, v)).statusCode, 400, `${f} ${v}`);
  assert.equal((await patch(r, r.meena, "finding", "x".repeat(5000))).statusCode, 413);
});

test("finding and work_done: a job with none gets one, a job with one has it changed, both undone", async () => {
  const r = await rig("");
  const first = await patch(r, r.meena, "finding", "capacitor kharab");
  assert.equal(json(first).card?.kind, "saved", json(first).reply?.en);
  assert.equal((await detail(r)).timeline.at(-1)?.diagnosis, "capacitor kharab");
  const second = await patch(r, r.meena, "finding", "bearing kharab");
  assert.match(
    json(second).reply?.en ?? "",
    /finding changed from capacitor kharab to bearing kharab/,
  );
  await patch(r, r.meena, "work_done", "bearing badla");
  let d = await detail(r);
  assert.equal(d.timeline.filter((u) => u.diagnosis === "bearing kharab").length, 1);
  assert.ok(d.timeline.some((u) => u.work_done === "bearing badla"));
  await undo(r); // the work_done
  d = await detail(r);
  assert.ok(!d.timeline.some((u) => u.work_done === "bearing badla" && !u.deleted_at));
  // a technician may add a finding to a job that has none
  const r2 = await rig("");
  assert.equal(json(await patch(r2, r2.raju, "finding", "belt dheela")).card?.kind, "saved");
});

test("payment: paid settles the due, a number is a part payment, nothing due is refused", async () => {
  const r = await rig();
  const part = await patch(r, r.meena, "payment", 400);
  assert.equal(json(part).card?.kind, "saved", json(part).reply?.en);
  let d = await detail(r);
  assert.deepEqual([d.job.paid, d.job.payment], [400, "partial"]);
  assert.equal((await patch(r, r.meena, "payment", 9999)).statusCode, 200);
  assert.equal(json(await patch(r, r.meena, "payment", 9999)).card?.kind, "error");
  const paid = await patch(r, r.meena, "payment", "paid");
  assert.equal(json(paid).card?.kind, "saved", json(paid).reply?.en);
  d = await detail(r);
  assert.deepEqual([d.job.paid, d.job.due_amount], [1000, 0]);
  assert.equal(json(await patch(r, r.meena, "payment", "paid")).card?.kind, "error");
  await undo(r);
  assert.equal((await detail(r)).job.paid, 400);
});

test("a technician cannot edit cost or payment, and sees no money back from a text edit", async () => {
  const r = await rig();
  for (const [f, v] of [
    ["parts_cost", 100],
    ["payment", "paid"],
  ] as const) {
    const res = await patch(r, r.raju, f, v);
    assert.equal(json(res).card?.kind, "error", f);
  }
  const d = await detail(r);
  assert.deepEqual([d.job.cost, d.job.paid], [0, 0]);
  const t = await patch(r, r.raju, "finding", "belt dheela");
  assert.doesNotMatch(t.body, /1000|₹/);
});

test("a repeated client id replays, and does not edit twice", async () => {
  const r = await rig();
  const send = () =>
    r.kit.app.inject({
      method: "PATCH",
      url: `/api/jobs/${r.id}`,
      headers: auth(r.meena),
      payload: { field: "parts_cost", value: 300, client_id: "same-edit" },
    });
  const a = await send();
  const b = await send();
  assert.equal(b.body, a.body);
  assert.equal((await detail(r)).job.cost, 300);
});

test("DELETE removes a job for the manager, undo brings it back, a technician cannot", async () => {
  const r = await rig();
  const del = (t: string, id = r.id, q = "") =>
    r.kit.app.inject({
      method: "DELETE",
      url: `/api/jobs/${id}${q}`,
      headers: auth(t),
      payload: { client_id: cid() },
    });
  const tech = await del(r.raju);
  assert.equal(json(tech).card?.kind, "error");
  assert.equal((await detail(r)).job.id, r.id, "still there");
  const ok = await del(r.meena);
  assert.equal(ok.statusCode, 200);
  assert.equal(json(ok).card?.kind, "done");
  assert.equal(
    (await r.kit.app.inject({ method: "GET", url: `/api/jobs/${r.id}`, headers: auth(r.meena) }))
      .statusCode,
    404,
  );
  const list = JSON.parse(
    (await r.kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(r.meena) })).body,
  ).jobs as JobSummary[];
  assert.ok(!list.some((j) => j.id === r.id));
  assert.equal((await del(r.meena)).statusCode, 404);
  await undo(r);
  assert.equal((await detail(r)).job.id, r.id);
  // the client id in the query works too, and a missing one is a 400
  const viaQuery = await r.kit.app.inject({
    method: "DELETE",
    url: `/api/jobs/${r.id}?client_id=${cid()}`,
    headers: auth(r.meena),
  });
  assert.equal(viaQuery.statusCode, 200);
  assert.equal(
    (await r.kit.app.inject({ method: "DELETE", url: `/api/jobs/${r.id}`, headers: auth(r.meena) }))
      .statusCode,
    400,
  );
});

test("assign: the manager gives, re-gives and takes back a job; the technician sees it", async () => {
  const r = await rig("");
  const team = await r.kit.app.inject({
    method: "GET",
    url: "/api/team/technicians",
    headers: auth(r.meena),
  });
  const techs = JSON.parse(team.body).technicians as { id: number; name: string; open: number }[];
  assert.ok(techs.length >= 1 && techs.every((t) => typeof t.open === "number"));
  const raju = techs.find((t) => t.name === "Raju");
  assert.ok(raju, "Raju is listed");
  const assign = (t: string, userId: unknown) =>
    r.kit.app.inject({
      method: "POST",
      url: `/api/jobs/${r.id}/assign`,
      headers: auth(t),
      payload: { user_id: userId, client_id: cid() },
    });
  const a = await assign(r.meena, raju.id);
  assert.equal(a.statusCode, 200);
  const out = json(a);
  assert.equal(out.card?.kind, "saved");
  assert.equal(out.card?.kind === "saved" ? out.card.job.assignee : null, "Raju");
  const mine = JSON.parse(
    (await r.kit.app.inject({ method: "GET", url: "/api/jobs?tab=mine", headers: auth(r.raju) }))
      .body,
  ).jobs as JobSummary[];
  assert.ok(mine.some((j) => j.id === r.id));
  await undo(r);
  assert.equal((await detail(r)).job.assignee, null);
  await assign(r.meena, raju.id);
  const off = json(await assign(r.meena, null));
  assert.equal(off.card?.kind, "saved");
  assert.equal((await detail(r)).job.assignee, null);
  assert.equal(json(await assign(r.meena, null)).card?.kind, "error", "nothing to change");
  // not a technician of this shop, not a number, not the manager's own call
  const meenaId = (
    await r.kit.db.query<{ id: number }>("SELECT id FROM \"user\" WHERE name = 'Meena'")
  )[0]?.id;
  assert.equal((await assign(r.meena, meenaId)).statusCode, 400);
  assert.equal((await assign(r.meena, 99999999)).statusCode, 400);
  assert.equal((await assign(r.meena, "Raju")).statusCode, 400);
  assert.equal((await assign(r.raju, raju.id)).statusCode, 403);
  assert.equal(
    (await r.kit.app.inject({ method: "GET", url: "/api/team/technicians", headers: auth(r.raju) }))
      .statusCode,
    403,
  );
});

test("assign: a completed job is refused, a job of another shop is 404", async () => {
  const r = await rig("");
  const done = (
    JSON.parse(
      (await r.kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(r.meena) })).body,
    ).jobs as JobSummary[]
  ).find((j) => j.status === "completed");
  assert.ok(done);
  const raju = (
    await r.kit.db.query<{ id: number }>("SELECT id FROM \"user\" WHERE name = 'Raju'")
  )[0]?.id;
  const assign = (id: number) =>
    r.kit.app.inject({
      method: "POST",
      url: `/api/jobs/${id}/assign`,
      headers: auth(r.meena),
      payload: { user_id: raju, client_id: cid() },
    });
  const res = await assign(done.id);
  assert.equal(json(res).card?.kind, "error");
  assert.match(json(res).reply?.en ?? "", /is done/);
  assert.equal((await assign(99999999)).statusCode, 404);
});

test("the first amount typed on a job with none is saved, shown, and undone", async () => {
  const r = await rig("");
  assert.equal((await detail(r)).job.total, 0);
  const a = await patch(r, r.meena, "amount", 800);
  assert.equal(a.statusCode, 200);
  assert.equal(json(a).card?.kind, "saved", json(a).reply?.en);
  assert.equal((await detail(r)).job.total, 800);
  await undo(r);
  assert.equal((await detail(r)).job.total, 0, "undo takes the first amount away");
});

test("a deleted job comes back when the person says so: undo, or bring the last deleted job back", async () => {
  for (const said of [
    "undo",
    "अनडू",
    "bring the last deleted job back",
    "ब्रिंग द लास्ट डिलीटेड जब बैक",
    "job wapas lao",
    "वापस लाओ",
  ]) {
    const r = await rig("");
    const gone = await r.kit.app.inject({
      method: "DELETE",
      url: `/api/jobs/${r.id}`,
      headers: auth(r.meena),
      payload: { client_id: cid() },
    });
    assert.equal(json(gone).card?.kind, "done", said);
    const back = await r.kit.say(r.meena, { text: said, source: "device_speech" });
    assert.equal(back.intent, "undo", `${said}: ${JSON.stringify(back.reply)}`);
    assert.equal((await detail(r)).job.id, r.id, `${said}: the job is back`);
  }
});
