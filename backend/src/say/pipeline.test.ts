import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import type { Deps } from "../app.ts";
import { type Auth, sessionIdOf } from "../routes/auth.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { claim, readLastChange, release, runSentence, runUndo, type SayInput } from "./pipeline.ts";

after(closeTestDb);

type Session = { token: string; auth: Auth; deps: Deps };

async function session(kit: Kit, mobile: string, otp: string): Promise<Session> {
  const token = await kit.login(mobile, otp);
  const row = (
    await kit.db.query<{ user_id: number; shop_id: number; role: Auth["role"] }>(
      `SELECT s.user_id, u.shop_id, u.role FROM session s JOIN "user" u ON u.id = s.user_id WHERE s.id = $1`,
      [sessionIdOf(token)],
    )
  )[0];
  if (!row) throw new Error("no session");
  return {
    token: sessionIdOf(token),
    auth: {
      sessionId: sessionIdOf(token),
      userId: row.user_id,
      shopId: row.shop_id,
      role: row.role,
    },
    deps: { db: kit.db, now: () => new Date(kit.clock.get()), env: {}, fetch },
  };
}

let seq = 0;
async function say(s: Session, text: string, extra: Partial<SayInput> = {}): Promise<SayResponse> {
  const input: SayInput = {
    text,
    screen: extra.jobId ? "job" : "jobs",
    source: "typed",
    jobId: null,
    create: false,
    clientId: `c${++seq}`,
    claimedAt: "",
    ...extra,
  };
  const c = await claim(s.deps.db, s.auth.sessionId, input.clientId, s.auth.userId, s.deps.now());
  assert.equal(c.state, "run");
  return runSentence({ ...input, claimedAt: c.token }, s.auth, s.deps);
}

type Cred = readonly [string, string];
const RAJU: Cred = ["9000000003", "333333"];
const MEENA: Cred = ["9000000002", "222222"];
const IMRAN: Cred = ["9000000001", "111111"];
const WORK = "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.";
const count = async (kit: Kit) =>
  (
    await kit.db.query<{ j: number; u: number }>(
      "SELECT (SELECT count(*) FROM job) AS j, (SELECT count(*) FROM job_update) AS u",
    )
  )[0];
const job141 = async (kit: Kit) =>
  (
    await kit.db.query<{ id: number }>(
      "SELECT id FROM job WHERE number = 141 AND shop_id = (SELECT id FROM shop WHERE kind = 'team' LIMIT 1)",
    )
  )[0]?.id as number;

test("a save, then 'hata do', runs the undo", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  const saved = await say(s, WORK);
  assert.equal(saved.intent, "update_job");
  assert.equal(
    saved.reply?.en,
    "Saved on job 141 (Sharma ji, Swift): work done, ₹1,500 charged, completed.",
  );
  assert.ok(await readLastChange(kit.db, s.auth.sessionId));
  const undone = await say(s, "hata do");
  assert.equal(undone.intent, "undo");
  assert.equal(undone.reply?.en, "Removed the last change on Sharma ji.");
  assert.equal(await readLastChange(kit.db, s.auth.sessionId), null, "an undo works once");
  assert.equal((await say(s, "hata do")).reply?.en, "Nothing to remove.");
});

test("'nahi' alone undoes a save under 30 seconds old, and is not understood after", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  await say(s, WORK);
  kit.clock.advance(10_000);
  assert.equal((await say(s, "nahi")).intent, "undo");
  await say(s, WORK);
  kit.clock.advance(31_000);
  const late = await say(s, "nahi");
  assert.equal(late.reply?.en, "Not understood. Nothing was saved.");
  assert.equal(late.intent, "unknown");
});

test("'paisa baaki' (P1 item 5): reply 35 for the manager, 33 for a technician, and writes nothing", async () => {
  const kit = await makeKit();
  const lines = ["Kitna paisa baaki hai?", "Paisa baaki kiska hai"];
  const before = await count(kit);
  for (const [who, line] of [
    [RAJU, "Only the manager can do this."],
    // three finished jobs with a bill nobody has paid yet count as owed, as on Home and in Hisaab
    [MEENA, "4 jobs unpaid, ₹3,300 in all."],
  ] as const) {
    const s = await session(kit, ...who);
    for (const text of lines) assert.equal((await say(s, text)).reply?.en, line, text);
  }
  assert.deepEqual(await count(kit), before);
});

test("what cannot be read: reply 19, or 39 for a question", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  const baleno = await say(s, "Reddy ji ki Baleno, oil badla");
  assert.equal(baleno.reply?.en, "Not understood. Nothing was saved.");
  assert.equal((await say(s, "kahan hai gaadi?")).reply?.en, "No answer for that yet.");
  const junk = await say(s, "asdf qwer");
  assert.equal(junk.reply?.en, "Not understood. Nothing was saved.");
  assert.deepEqual(junk.card, { kind: "error", retry: false, doubt: false });
});

test("'pehle kya hua tha?' needs a job page", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  const onPage = await say(s, "pehle kya hua tha?", { jobId: await job141(kit) });
  assert.equal(onPage.reply?.en, "2 earlier visits. The last one is read out.");
  assert.equal((await say(s, "pehle kya hua tha?")).reply?.en, "Whose? Say the name.");
});

test("a job id of another shop is a 404 and writes nothing", async () => {
  const kit = await makeKit({ seed: "all" });
  const s = await session(kit, ...RAJU);
  const foreign = (await kit.db.query<{ id: number }>("SELECT max(id) AS id FROM job"))[0]
    ?.id as number;
  const before = await count(kit);
  await assert.rejects(
    say(s, WORK, { jobId: foreign }),
    (e: { status?: number }) => e.status === 404,
  );
  assert.deepEqual(await count(kit), before);
});

test("every response carries the mode, the timing and the transcript as typed", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...IMRAN);
  const r = await say(s, "  Sharma ji ke yahan pehle kya kiya tha?");
  assert.deepEqual(r.mode, { speech: "none", nlu: "rules", limited: false });
  assert.ok(r.ms.total >= 0);
  assert.equal(r.transcript, "  Sharma ji ke yahan pehle kya kiya tha?");
  assert.equal(r.reply?.en, "2 earlier jobs. The last one is read out.");
});

test("a failure after the first write rolls everything back", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  const flaky: Deps = {
    ...s.deps,
    db: {
      ...kit.db,
      tx: (shop, fn) =>
        kit.db.tx(shop, (q) =>
          fn({
            ...q,
            query: (text: string, params?: unknown[]) => {
              if (text.includes("UPDATE request_log")) throw new Error("boom");
              return q.query(text, params);
            },
          } as typeof q),
        ),
    },
  };
  const before = await count(kit);
  const input: SayInput = {
    text: WORK,
    screen: "jobs",
    source: "typed",
    jobId: null,
    create: false,
    clientId: "x1",
    claimedAt: s.deps.now().toISOString(),
  };
  await claim(kit.db, s.auth.sessionId, "x1", s.auth.userId, s.deps.now());
  await assert.rejects(runSentence(input, s.auth, flaky), /boom/);
  assert.deepEqual(await count(kit), before);
  const row = (
    await kit.db.query<{ response: string | null }>(
      "SELECT response FROM request_log WHERE client_id = 'x1'",
    )
  )[0];
  assert.equal(row?.response, null);
  assert.equal(await readLastChange(kit.db, s.auth.sessionId), null);
});

test("claim: new, busy, then done once a response is stored", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  const now = s.deps.now();
  assert.deepEqual(await claim(kit.db, s.token, "k", s.auth.userId, now), {
    state: "run",
    token: now.toISOString(),
  });
  assert.deepEqual(await claim(kit.db, s.token, "k", s.auth.userId, now), { state: "busy" });
  await kit.db.query("UPDATE request_log SET response = $1 WHERE client_id = 'k'", [
    JSON.stringify({ hello: 1 }),
  ]);
  assert.deepEqual(await claim(kit.db, s.token, "k", s.auth.userId, now), {
    state: "done",
    response: { hello: 1 } as never,
  });
});

test("claim: an old row with no response is taken over", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  await claim(kit.db, s.token, "k", s.auth.userId, s.deps.now());
  kit.clock.advance(14_000);
  assert.equal((await claim(kit.db, s.token, "k", s.auth.userId, s.deps.now())).state, "busy");
  kit.clock.advance(1_000);
  assert.equal((await claim(kit.db, s.token, "k", s.auth.userId, s.deps.now())).state, "run");
});

test("claim, release, claim runs both times; release leaves a stored response alone", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  const c = () => claim(kit.db, s.token, "k", s.auth.userId, s.deps.now());
  const token = s.deps.now().toISOString();
  assert.equal((await c()).state, "run");
  await release(kit.db, s.token, "k", token);
  assert.equal((await c()).state, "run");
  await kit.db.query("UPDATE request_log SET response = '{}' WHERE client_id = 'k'");
  await release(kit.db, s.token, "k", token);
  assert.equal((await c()).state, "done");
});

test("the same client id in two sessions is two requests", async () => {
  const kit = await makeKit();
  const a = await session(kit, ...RAJU);
  const b = await session(kit, ...RAJU);
  assert.equal((await claim(kit.db, a.token, "k", a.auth.userId, a.deps.now())).state, "run");
  assert.equal((await claim(kit.db, b.token, "k", b.auth.userId, b.deps.now())).state, "run");
});

test("runUndo is the Undo button: the same rules, a null transcript", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  await say(s, WORK);
  await claim(kit.db, s.token, "u1", s.auth.userId, s.deps.now());
  const r = await runUndo("u1", s.deps.now().toISOString(), s.auth, s.deps);
  assert.equal(r.intent, "undo");
  assert.equal(r.transcript, null);
  assert.equal(r.reply?.en, "Removed the last change on Sharma ji.");
  assert.deepEqual(r.card, { kind: "done", can_undo: false });
});

test("finding 4: a run whose claim was taken over saves nothing, and its release keeps the new run's row", async () => {
  const kit = await makeKit();
  const s = await session(kit, ...RAJU);
  const before = await count(kit);
  const a = await claim(kit.db, s.token, "k", s.auth.userId, s.deps.now());
  kit.clock.advance(16_000);
  const b = await claim(kit.db, s.token, "k", s.auth.userId, s.deps.now());
  assert.ok(a.state === "run" && b.state === "run");
  const input = (claimedAt: string): SayInput => ({
    text: WORK,
    screen: "jobs",
    source: "typed",
    jobId: null,
    create: false,
    clientId: "k",
    claimedAt,
  });
  // the slow first run finishes after the takeover: refused, and its save rolled back
  await assert.rejects(runSentence(input(a.token), s.auth, s.deps), { status: 409 });
  assert.deepEqual(await count(kit), before);
  await release(kit.db, s.token, "k", a.token);
  assert.equal((await kit.db.query("SELECT 1 FROM request_log WHERE client_id = 'k'")).length, 1);
  const r = await runSentence(input(b.token), s.auth, s.deps);
  assert.equal(r.card?.kind, "saved");
  // the same claim never stores twice
  await assert.rejects(runSentence(input(b.token), s.auth, s.deps), { status: 409 });
  assert.equal(((await count(kit))?.u as number) - (before?.u as number), 1);
  await release(kit.db, s.token, "k", b.token);
  assert.equal((await claim(kit.db, s.token, "k", s.auth.userId, s.deps.now())).state, "done");
});
