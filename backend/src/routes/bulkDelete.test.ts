// POST /api/jobs/bulk-delete: all or none, one undo, same rules as the single delete.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobSummary, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

let n = 0;
const cid = () => `bd-${++n}`;
const auth = (t: string) => ({ authorization: `Bearer ${t}` });

async function rig() {
  const kit = await makeKit({ seed: "all" });
  const meena = await kit.login("9000000002", "222222"); // manager
  const raju = await kit.login("9000000003", "333333"); // technician
  const ids: number[] = [];
  for (const text of [
    "naya job Gupta ji ki scooter, chain loose",
    "naya job Verma ji ki cycle, brake",
  ]) {
    const made = await kit.say(meena, { text });
    if (made.card?.kind === "saved") ids.push(made.card.job.id);
  }
  assert.equal(ids.length, 2);
  const post = (t: string, payload: Record<string, unknown>) =>
    kit.app.inject({ method: "POST", url: "/api/jobs/bulk-delete", headers: auth(t), payload });
  const live = async (t = meena) =>
    (
      JSON.parse((await kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(t) })).body)
        .jobs as JobSummary[]
    ).map((j) => j.id);
  const undo = () =>
    kit.app.inject({
      method: "POST",
      url: "/api/undo",
      headers: auth(meena),
      payload: { client_id: cid() },
    });
  return { kit, meena, raju, ids, post, live, undo };
}

test("removes every job in one request and one undo brings them all back", async () => {
  const r = await rig();
  const before = await r.live();
  const res = await r.post(r.meena, { client_id: cid(), job_ids: r.ids });
  assert.equal(res.statusCode, 200);
  assert.equal((JSON.parse(res.body) as SayResponse).card?.kind, "done");
  const after = await r.live();
  assert.ok(r.ids.every((id) => !after.includes(id)));
  assert.equal(after.length, before.length - 2);
  const back = await r.undo();
  assert.equal(back.statusCode, 200);
  assert.equal((JSON.parse(back.body) as SayResponse).card?.kind, "done", back.body);
  assert.deepEqual((await r.live()).sort(), before.sort());
});

test("replaying a client_id answers the stored response and removes nothing more", async () => {
  const r = await rig();
  const id = cid();
  const a = await r.post(r.meena, { client_id: id, job_ids: r.ids });
  const b = await r.post(r.meena, { client_id: id, job_ids: r.ids });
  assert.equal(b.statusCode, 200);
  assert.equal(b.body, a.body);
});

test("a technician is refused and nothing is removed", async () => {
  const r = await rig();
  const res = await r.post(r.raju, { client_id: cid(), job_ids: r.ids });
  assert.equal(res.statusCode, 403);
  const live = await r.live();
  assert.ok(r.ids.every((id) => live.includes(id)));
});

test("a missing job rolls the whole batch back; bad bodies are 400", async () => {
  const r = await rig();
  const res = await r.post(r.meena, { client_id: cid(), job_ids: [...r.ids, 999999] });
  assert.equal(res.statusCode, 404);
  const live = await r.live();
  assert.ok(r.ids.every((id) => live.includes(id)));
  for (const job_ids of [[], "1", [1.5], [0], ["1"]])
    assert.equal((await r.post(r.meena, { client_id: cid(), job_ids })).statusCode, 400);
  assert.equal((await r.post(r.meena, { job_ids: r.ids })).statusCode, 400);
});

test("a job of another shop is a 404 and the batch is rolled back", async () => {
  const r = await rig();
  const theirs = await r.kit.login("9000020001", "720001");
  const foreign = (
    JSON.parse(
      (await r.kit.app.inject({ method: "GET", url: "/api/jobs", headers: auth(theirs) })).body,
    ).jobs as JobSummary[]
  )[0];
  assert.ok(foreign);
  const res = await r.post(r.meena, { client_id: cid(), job_ids: [r.ids[0], foreign.id] });
  assert.equal(res.statusCode, 404);
  assert.ok((await r.live()).includes(r.ids[0] as number));
});

test("an id above MAX_ID is a 404 like the path routes; over the cap is 413 too_many", async () => {
  const r = await rig();
  const big = await r.post(r.meena, { client_id: cid(), job_ids: [r.ids[0], 2_147_483_648] });
  assert.equal(big.statusCode, 404);
  assert.deepEqual(JSON.parse(big.body), { error: "not_found" });
  const many = await r.post(r.meena, {
    client_id: cid(),
    job_ids: Array.from({ length: 201 }, (_, i) => i + 1),
  });
  assert.equal(many.statusCode, 413);
  assert.deepEqual(JSON.parse(many.body), { error: "too_many" });
  const live = await r.live();
  assert.ok(r.ids.every((id) => live.includes(id)));
});
