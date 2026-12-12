// The undo stack: the last 5 saves of a session, newest first, each undone once (design 6.3).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const NAMES = [
  "Gupta ji ki scooter",
  "Verma ji ki Activa",
  "Mishra ji ki Splendor",
  "Yadav ji ki Pulsar",
  "Joshi ji ki Bullet",
  "Pandey ji ki Jupiter",
];
let n = 0;
const cid = () => `us-${++n}`;
const post = (kit: Awaited<ReturnType<typeof makeKit>>, token: string, body: object) =>
  kit.app
    .inject({
      method: "POST",
      url: "/api/undo",
      headers: { authorization: `Bearer ${token}` },
      payload: { client_id: cid(), ...body },
    })
    .then((r) => JSON.parse(r.body) as SayResponse);

async function saves(count: number) {
  const kit = await makeKit();
  const token = await kit.login("9000000002", "222222");
  const ids: string[] = [];
  const jobs: number[] = [];
  for (let i = 0; i < count; i++) {
    const client_id = cid();
    const out = await kit.say(token, { client_id, text: `naya job ${NAMES[i]}, chain loose` });
    ids.push(client_id);
    jobs.push(out.card?.kind === "saved" ? out.card.job.id : 0);
  }
  return { kit, token, ids, jobs };
}

test("undo walks back through the last 5 saves, newest first, then has nothing", async () => {
  const { kit, token, jobs } = await saves(6);
  for (let i = 5; i >= 1; i--) {
    const out = await post(kit, token, {});
    assert.equal(out.card?.kind, "done", `undo ${6 - i}: ${out.reply?.en}`);
    const job = await kit.app.inject({
      method: "GET",
      url: `/api/jobs/${jobs[i]}`,
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(job.statusCode, 404, "the newest remaining job is gone");
  }
  const none = await post(kit, token, {});
  assert.equal(none.card?.kind, "error", "the 6th save fell off the stack");
});

test("a toast undoes its own older save when no later change touched that job", async () => {
  const { kit, token, ids, jobs } = await saves(3);
  const out = await post(kit, token, { target_client_id: ids[0] });
  assert.equal(out.card?.kind, "done");
  const get = (id: number | undefined) =>
    kit.app.inject({
      method: "GET",
      url: `/api/jobs/${id}`,
      headers: { authorization: `Bearer ${token}` },
    });
  assert.equal((await get(jobs[0])).statusCode, 404);
  assert.equal((await get(jobs[2])).statusCode, 200, "the newer jobs stay");
  const again = await post(kit, token, { target_client_id: ids[0] });
  assert.equal(again.card?.kind, "error", "each save is undone once");
  assert.equal((await post(kit, token, {})).card?.kind, "done", "the plain undo takes the newest");
  assert.equal((await get(jobs[2])).statusCode, 404);
});

test("a toast is refused when a later change touched the same job", async () => {
  const { kit, token, ids, jobs } = await saves(1);
  await kit.say(token, { screen: "job", job_id: String(jobs[0]), text: "1000 baaki" });
  const out = await post(kit, token, { target_client_id: ids[0] });
  assert.equal(out.card?.kind, "error");
  assert.match(out.reply?.en ?? "", /changed since/);
});
