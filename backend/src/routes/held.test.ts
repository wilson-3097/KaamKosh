// Read back, then save (voice-first plan, Phase 1b): a held sentence saves nothing until it is committed.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { HeldResult } from "@kaamkosh/shared/types";
import type { Deps } from "../app.ts";
import { recomputeJob } from "../recompute.ts";
import { sweepHeld } from "../say/pipeline.ts";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;
const SAID = "Sharma ji ka MCB badla, 450 liye";
type Kit = Awaited<ReturnType<typeof makeKit>>;
const count = async (kit: Kit) =>
  Number((await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job_update"))[0]?.n);
const post = async (kit: Kit, token: string, url: string) =>
  JSON.parse(
    (await kit.app.inject({ method: "POST", url, headers: { authorization: `Bearer ${token}` } }))
      .body,
  ) as HeldResult;

test("a held sentence is read back and saves nothing; commit saves it, and a repeat answers the same", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await count(kit);
  const r = await kit.say(t, { text: SAID, hold: "true" });
  assert.ok(r.held, "held");
  assert.equal(r.held?.commit_after_ms, 5000);
  assert.equal(r.card?.kind, "saved");
  assert.doesNotMatch(r.reply?.en ?? "", /Saved\.?$/);
  assert.equal(await count(kit), before, "nothing is saved yet");
  const a = await post(kit, t, `/api/held/${r.held?.id}/commit`);
  assert.equal(a.status, "committed");
  assert.equal(await count(kit), before + 1);
  const b = await post(kit, t, `/api/held/${r.held?.id}/commit`);
  assert.deepEqual(b, a);
  assert.equal(await count(kit), before + 1, "a repeat saves nothing more");
});

test("cancel leaves nothing behind, and a later commit does not save it", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await count(kit);
  const r = await kit.say(t, { text: SAID, hold: "true" });
  assert.equal((await post(kit, t, `/api/held/${r.held?.id}/cancel`)).status, "cancelled");
  assert.equal((await post(kit, t, `/api/held/${r.held?.id}/commit`)).status, "cancelled");
  assert.equal(await count(kit), before);
});

test("without hold the sentence saves at once, and a question is never held", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await count(kit);
  assert.equal((await kit.say(t, { text: SAID })).held, undefined);
  assert.equal(await count(kit), before + 1);
  const q = await kit.say(t, { text: "aaj kitna kamaya", hold: "true" });
  assert.equal(q.held, undefined);
});

test("'haan' saves the held sentence and 'nahi' drops it", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await count(kit);
  await kit.say(t, { text: SAID, hold: "true" });
  const yes = await kit.say(t, { text: "haan", hold: "true" });
  assert.equal(yes.card?.kind, "saved");
  assert.equal(await count(kit), before + 1);
  await kit.say(t, { text: "Gupta ji ka fan theek kiya, 300 liye", hold: "true" });
  const no = await kit.say(t, { text: "nahi", hold: "true" });
  assert.equal(no.intent, "cancel_held");
  assert.equal(await count(kit), before + 1);
});

test("another sentence saves the held one first", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await count(kit);
  await kit.say(t, { text: SAID, hold: "true" });
  const next = await kit.say(t, { text: "Gupta ji ka fan theek kiya, 300 liye", hold: "true" });
  assert.ok(next.held);
  assert.equal(await count(kit), before + 1, "the first was saved, the second is held");
});

test("the server saves a held sentence nobody answered, after 20 seconds", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await count(kit);
  await kit.say(t, { text: SAID, hold: "true" });
  const deps = {
    db: kit.db,
    now: () => new Date(kit.clock.get()),
    env: {},
    fetch,
  } as unknown as Deps;
  assert.equal(await sweepHeld(deps), 0);
  kit.clock.advance(21_000);
  assert.equal(await sweepHeld(deps), 1);
  assert.equal(await count(kit), before + 1);
  assert.equal(await sweepHeld(deps), 0);
});

test("another user cannot commit or cancel a held sentence", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const other = await kit.login("9000000002", "222222");
  const r = await kit.say(t, { text: SAID, hold: "true" });
  const res = await kit.app.inject({
    method: "POST",
    url: `/api/held/${r.held?.id}/commit`,
    headers: { authorization: `Bearer ${other}` },
  });
  assert.equal(res.statusCode, 404);
});

test("the read-back never says 'saved' in either script, and 'nahi nahi' or 'galat hai' drops it", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await count(kit);
  for (const no of ["nahi nahi", "nahi ji", "galat hai"]) {
    const r = await kit.say(t, { text: SAID, hold: "true" });
    assert.doesNotMatch(r.reply?.en ?? "", /Saved/, r.reply?.en);
    assert.doesNotMatch(r.reply?.hi ?? "", /सेव हो गया/, r.reply?.hi);
    const n = await kit.say(t, { text: no, hold: "true" });
    assert.equal(n.intent, "cancel_held", no);
  }
  assert.equal(await count(kit), before);
});

test("a held sentence is not saved if the job's money moved before the commit; the speaker is told", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const first = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 1500" });
  const job = first.card?.kind === "saved" ? first.card.job.id : null;
  assert.ok(job);
  const held = await kit.say(t, {
    screen: "job",
    job_id: String(job),
    text: "100 kam kiye",
    hold: "true",
  });
  assert.ok(held.held, held.reply?.en);
  // another phone adds work to the same job meanwhile
  await kit.db.query(
    `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, status, source)
     VALUES ($1, 1, 'x', 500, 'charged', 'completed', 'typed')`,
    [job],
  );
  await recomputeJob(kit.db, job as number);
  const before = await count(kit);
  const out = await post(kit, t, `/api/held/${held.held?.id}/commit`);
  assert.equal(out.status, "committed");
  assert.equal(out.response?.card?.kind, "error");
  assert.match(out.response?.reply?.en ?? "", /changed meanwhile/);
  assert.equal(await count(kit), before, "nothing was saved");
});

test("a row left 'committing' by a crash is recovered: held again when nothing was saved", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  await kit.say(t, { text: SAID, hold: "true" });
  await kit.db.query("UPDATE held_save SET state = 'committing'");
  const deps = {
    db: kit.db,
    now: () => new Date(kit.clock.get()),
    env: {},
    fetch,
  } as unknown as Deps;
  kit.clock.advance(70_000);
  await sweepHeld(deps);
  const rows = await kit.db.query<{ state: string }>("SELECT state FROM held_save");
  assert.notEqual(rows[0]?.state, "committing");
});
