// Spoken control phrases never change data; a risky held save is never saved by the server's own sweep.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { HeldResult, SayResponse } from "@kaamkosh/shared/types";
import { buildApp, type Deps } from "../app.ts";
import { sweepHeld } from "../say/pipeline.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const KEYS = { SARVAM_API_KEY: "sarvam-test" };
const AUDIO = { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
const body = (r: { body: unknown }) => r.body as SayResponse;
const SAID = "Sharma ji ka MCB badla, 450 liye";
const PHRASES = [
  "stop",
  "stop listening",
  "stop recording",
  "stop it",
  "cancel listening",
  "band karo",
  "band kar do",
  "bas",
  "bas karo",
  "ruko",
  "ruk jao",
  "mic band",
  "mic band karo",
  "sunna band",
  "sunna band karo",
  "स्टॉप",
  "स्टाप",
  "स्टॉप लिसनिंग",
  "स्टाप लिसनिंग",
  "stop लिसनिंग",
  "बंद करो",
  "बंद कर दो",
  "बस",
  "बस करो",
  "रुको",
  "रुक जाओ",
  "माइक बंद",
  "mic बंद",
  "माइक बंद करो",
  "सुनना बंद",
  "सुनना बंद करो",
];

const counts = async (kit: Kit) => {
  const n = async (t: string) =>
    Number((await kit.db.query<{ n: number }>(`SELECT count(*) AS n FROM ${t}`))[0]?.n);
  const ctx = await kit.db.query<{ c: unknown }>("SELECT context AS c FROM session ORDER BY id");
  return {
    job: await n("job"),
    job_update: await n("job_update"),
    job_item: await n("job_item"),
    change_log: await n("change_log"),
    held: await n("held_save"),
    stack: JSON.stringify(ctx.map((r) => (r.c as { undo_stack?: unknown })?.undo_stack ?? null)),
  };
};
const post = async (kit: Kit, token: string, url: string) =>
  JSON.parse(
    (await kit.app.inject({ method: "POST", url, headers: { authorization: `Bearer ${token}` } }))
      .body,
  ) as HeldResult;
const depsOf = (kit: Kit) =>
  ({ db: kit.db, now: () => new Date(kit.clock.get()), env: {}, fetch }) as unknown as Deps;

test("every stop phrase, typed or by voice, is a control that writes nothing", async () => {
  const kit = await makeKit({ env: KEYS });
  const t = await kit.login("9000000001", "111111");
  const first = await kit.say(t, { text: SAID });
  const job = first.card?.kind === "saved" ? first.card.job.id : null;
  assert.ok(job, first.reply?.en);
  const before = await counts(kit);
  for (const said of PHRASES) {
    kit.clock.advance(61_000); // the per-minute limit of 40 sentences
    for (const where of [{} as Record<string, string>, { screen: "job", job_id: String(job) }]) {
      const typed = await kit.say(t, { text: said, source: "device_speech", ...where });
      assert.equal(typed.control, "stop_listening", `text ${said}`);
      assert.equal(typed.intent, "control");
      assert.equal(typed.reply, null);
      assert.equal(typed.card, null);
      const asTyped = await kit.say(t, { text: said, source: "typed", ...where });
      assert.equal(asTyped.control, "stop_listening", `typed ${said}`);
      kit.respond(() => json({ transcript: said }));
      const heard = body(await kit.sayRaw(t, { source: "voice", ...where }, AUDIO));
      assert.equal(heard.control, "stop_listening", `audio ${said}`);
      assert.equal(heard.intent, "control");
      assert.deepEqual(heard.stt?.provider, "sarvam");
    }
  }
  assert.deepEqual(await counts(kit), before, "nothing was written");
});

test("a stop with punctuation, please, and ok in front is still a stop", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  for (const said of ["Stop listening!", "ok stop.", "bas karo please", "रुको ना"]) {
    const r = await kit.say(t, { text: said, source: "device_speech" });
    assert.equal(r.control, "stop_listening", said);
  }
});

test("a choice is never a stop", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const r = await kit.say(t, { text: "stop", source: "choice" });
  assert.equal(r.control, undefined);
});

test("in the hands-free cancel window 'ruko' stays the undo word, not stop-listening", async () => {
  const kit = await makeKit({ env: { FEATURES: "hands_free" } });
  const t = await kit.login("9000000001", "111111");
  const saved = await kit.say(t, { text: SAID });
  assert.equal(saved.card?.kind, "saved");
  const r = await kit.say(t, { text: "ruko", source: "device_speech", in_cancel_window: "true" });
  assert.equal(r.control, undefined, "not a stop inside the window");
  assert.equal(r.intent, "undo");
});

test("a stop cancels a held read-back and says so; nothing is saved", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const before = await counts(kit);
  const held = await kit.say(t, { text: SAID, hold: "true" });
  assert.ok(held.held);
  const stop = await kit.say(t, { text: "stop listening", source: "device_speech" });
  assert.equal(stop.control, "stop_listening");
  assert.equal(stop.held_cancelled, true);
  const rows = await kit.db.query<{ state: string }>("SELECT state FROM held_save");
  assert.deepEqual(
    rows.map((r) => r.state),
    ["cancelled"],
  );
  kit.clock.advance(60_000);
  assert.equal(await sweepHeld(depsOf(kit)), 0);
  const out = await post(kit, t, `/api/held/${held.held?.id}/commit`);
  assert.equal(out.status, "cancelled");
  const after = await counts(kit);
  assert.equal(after.job, before.job);
  assert.equal(after.job_update, before.job_update);
  assert.equal(after.change_log, before.change_log);
});

test("a stop with no held row has no held_cancelled", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const stop = await kit.say(t, { text: "stop", source: "device_speech" });
  assert.equal(stop.held_cancelled, undefined);
});

test("silence and a failed speech call leave the held row and report it as held_pending", async () => {
  const kit = await makeKit({ env: KEYS });
  const t = await kit.login("9000000001", "111111");
  const held = await kit.say(t, { text: SAID, hold: "true" });
  assert.ok(held.held);
  kit.clock.advance(1000);
  kit.respond(() => json({ transcript: "" }));
  const quiet = body(await kit.sayRaw(t, { source: "voice" }, AUDIO));
  assert.equal(quiet.held_pending?.id, held.held?.id);
  assert.equal(quiet.held_pending?.remaining_ms, 4000);
  kit.respond(() => json({}, 500));
  const failed = body(await kit.sayRaw(t, { source: "voice" }, AUDIO));
  assert.equal(failed.card?.kind, "error");
  assert.equal(failed.held_pending?.id, held.held?.id);
  const rows = await kit.db.query<{ state: string }>("SELECT state FROM held_save");
  assert.deepEqual(
    rows.map((r) => r.state),
    ["held"],
  );
});

test("a sentence that starts with a stop phrase and goes on saves nothing and asks again", async () => {
  const kit = await makeKit({ env: KEYS });
  const t = await kit.login("9000000001", "111111");
  const before = await counts(kit);
  const said = "stop listening, save 500 for Raju";
  const typed = await kit.say(t, { text: said, source: "device_speech" });
  assert.equal(typed.control, undefined);
  assert.equal(typed.card?.kind, "error");
  assert.match(typed.reply?.en ?? "", /without the stop words/);
  for (const l of ["hi", "kn", "bn", "ta"] as const) assert.ok(typed.reply?.[l], l);
  kit.respond(() => json({ transcript: said }));
  const heard = body(await kit.sayRaw(t, { source: "voice" }, AUDIO));
  assert.match(heard.reply?.en ?? "", /without the stop words/);
  assert.deepEqual(await counts(kit), before);
});

test("a held sentence stays pending when the next sentence starts with stop", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const held = await kit.say(t, { text: SAID, hold: "true" });
  const r = await kit.say(t, {
    text: "stop listening, save 500 for Raju",
    source: "device_speech",
  });
  assert.equal(r.held_pending?.id, held.held?.id);
});

test("a spoken save without hold is logged as no_hold and still saves as before", async () => {
  const kit = await makeKit();
  const lines: string[] = [];
  const app = buildApp(
    {
      db: kit.db,
      now: () => new Date(kit.clock.get()),
      env: { SIGNUP_OTP_IN_REPLY: "true" },
      fetch,
    },
    { logger: true, logStream: { write: (l) => lines.push(l) } },
  );
  await app.ready();
  const login = await app.inject({
    method: "POST",
    url: "/api/login",
    payload: { mobile: "9000000001", otp: "111111" },
  });
  const token = (JSON.parse(login.body) as { token: string }).token;
  const boundary = `----kk${randomUUID()}`;
  const fields: Record<string, string> = {
    client_id: randomUUID(),
    screen: "jobs",
    source: "device_speech",
    text: SAID,
  };
  const payload =
    Object.entries(fields)
      .map(
        ([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`,
      )
      .join("") + `--${boundary}--\r\n`;
  const res = await app.inject({
    method: "POST",
    url: "/api/say",
    headers: {
      "content-type": `multipart/form-data; boundary=${boundary}`,
      authorization: `Bearer ${token}`,
    },
    payload,
  });
  await app.close();
  assert.equal((JSON.parse(res.body) as SayResponse).card?.kind, "saved");
  const hits = lines
    .map((l) => JSON.parse(l) as { say?: { no_hold?: boolean; source?: string } })
    .filter((l) => l.say?.no_hold === true);
  assert.equal(hits.length, 1);
  assert.equal(hits[0]?.say?.source, "device_speech");
});

test("a held removal needs review; an ordinary held save does not", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const plain = await kit.say(t, { text: SAID, hold: "true" });
  assert.deepEqual(plain.review, { required: false, reasons: [] });
  const saved = await kit.say(t, { text: "Verma ji ka MCB badla, 300 liye" });
  const job = saved.card?.kind === "saved" ? saved.card.job.id : null;
  assert.ok(job, saved.reply?.en);
  const rm = await kit.say(t, {
    screen: "job",
    job_id: String(job),
    text: "ye job hata do",
    hold: "true",
  });
  assert.equal(rm.intent, "remove_job");
  assert.ok(rm.held);
  assert.deepEqual(rm.review, { required: true, reasons: ["removal"] });
});

test("an unusual amount held for review is flagged", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const first = await kit.say(t, { text: "Sharma ji ki Swift ka brake pad laga 800" });
  const job = first.card?.kind === "saved" ? first.card.job.id : null;
  assert.ok(job, first.reply?.en);
  const type = (
    await kit.db.query<{ work_type: string }>("SELECT work_type FROM job WHERE id = $1", [job])
  )[0]?.work_type;
  assert.ok(type);
  await kit.db.query(
    "UPDATE job SET work_type = $2, total = 1000 WHERE id IN (SELECT id FROM job WHERE id <> $1 AND deleted_at IS NULL AND shop_id = (SELECT shop_id FROM job WHERE id = $1) ORDER BY id LIMIT 6)",
    [job, type],
  );
  await kit.db.query("UPDATE job SET total = 1000 WHERE work_type = $2 AND id <> $1", [job, type]);
  const wild = await kit.say(t, {
    text: "Sharma ji ki Swift ka brake pad laga 80000",
    hold: "true",
  });
  assert.ok(wild.held, wild.reply?.en);
  assert.equal(wild.review?.required, true);
  assert.ok(wild.review?.reasons.includes("amount_unusual"), JSON.stringify(wild.review));
});

test("the sweep cancels a review-required held row and still saves a normal one", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const saved = await kit.say(t, { text: "Verma ji ka MCB badla, 300 liye" });
  const job = saved.card?.kind === "saved" ? saved.card.job.id : null;
  assert.ok(job);
  const rm = await kit.say(t, {
    screen: "job",
    job_id: String(job),
    text: "ye job hata do",
    hold: "true",
  });
  assert.equal(rm.review?.required, true);
  // another phone of the same user: its own session, so its held row waits beside the removal
  const t2 = await kit.login("9000000001", "111111");
  const normal = await kit.say(t2, { text: SAID, hold: "true" });
  assert.equal(normal.review?.required, false);
  const before = await counts(kit);
  kit.clock.advance(21_000);
  assert.equal(await sweepHeld(depsOf(kit)), 1, "only the normal one is saved");
  const rows = await kit.db.query<{ id: string; state: string }>("SELECT id, state FROM held_save");
  const stateOf = (id?: string) => rows.find((r) => r.id === id)?.state;
  assert.equal(stateOf(rm.held?.id), "cancelled");
  assert.equal(stateOf(normal.held?.id), "committed");
  const after = await counts(kit);
  assert.equal(
    (
      await kit.db.query<{ n: number }>(
        "SELECT count(*) AS n FROM job WHERE id = $1 AND deleted_at IS NULL",
        [job],
      )
    )[0]?.n,
    1,
    "the job was not removed",
  );
  assert.equal(after.job_update, before.job_update + 1);
  const gone = await post(kit, t, `/api/held/${rm.held?.id}/commit`);
  assert.equal(gone.status, "cancelled");
  assert.equal(gone.response, null);
});

test("an audio sentence answers stt provider and ms", async () => {
  const kit = await makeKit({ env: KEYS });
  const t = await kit.login("9000000001", "111111");
  kit.respond(() => json({ transcript: SAID }));
  const r = body(await kit.sayRaw(t, { source: "voice" }, AUDIO));
  assert.equal(r.stt?.provider, "sarvam");
  assert.equal(typeof r.stt?.ms, "number");
});

test("another sentence saves a normal held row first but only cancels a review-required one", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const saved = await kit.say(t, { text: "Verma ji ka MCB badla, 300 liye" });
  const job = saved.card?.kind === "saved" ? saved.card.job.id : null;
  assert.ok(job);
  const normal = await kit.say(t, { text: "Gupta ji ka MCB badla, 200 liye", hold: "true" });
  assert.equal(normal.review?.required, false);
  const rm = await kit.say(t, {
    screen: "job",
    job_id: String(job),
    text: "ye job hata do",
    hold: "true",
  });
  assert.equal(rm.review?.required, true);
  await kit.say(t, { text: "Sharma ji ka MCB badla, 450 liye" });
  const rows = await kit.db.query<{ id: string; state: string }>("SELECT id, state FROM held_save");
  const st = (id?: string) => rows.find((r) => r.id === id)?.state;
  assert.equal(st(normal.held?.id), "committed");
  assert.equal(st(rm.held?.id), "cancelled");
  const live = await kit.db.query<{ n: number }>(
    "SELECT count(*) AS n FROM job WHERE id = $1 AND deleted_at IS NULL",
    [job],
  );
  assert.equal(Number(live[0]?.n), 1, "the job was not removed");
});

test("in the hands-free cancel window a stop phrase stops the mic and cancels a held row", async () => {
  const kit = await makeKit({ env: { FEATURES: "hands_free" } });
  const t = await kit.login("9000000001", "111111");
  const held = await kit.say(t, { text: SAID, hold: "true" });
  assert.ok(held.held);
  const before = await counts(kit);
  for (const phrase of ["stop listening", "mic band", "band karo", "bas"]) {
    const r = await kit.say(t, { text: phrase, source: "device_speech", in_cancel_window: "true" });
    assert.equal(r.control, "stop_listening", phrase);
  }
  const rows = await kit.db.query<{ state: string }>("SELECT state FROM held_save");
  assert.deepEqual(
    rows.map((r) => r.state),
    ["cancelled"],
  );
  const after = await counts(kit);
  assert.equal(after.job, before.job);
  assert.equal(after.job_update, before.job_update);
  assert.equal(after.change_log, before.change_log);
  assert.equal(after.stack, before.stack);
});

test("a payment that is cut back after an earlier part payment needs review", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000001", "111111");
  const saved = await kit.say(t, { text: "Sharma ji ka MCB badla, 450 liye" });
  const job = saved.card?.kind === "saved" ? saved.card.job.id : null;
  assert.ok(job);
  await kit.db.query("UPDATE job SET total = 1000, paid = 800, payment = 'partial' WHERE id = $1", [
    job,
  ]);
  const r = await kit.say(t, {
    screen: "job",
    job_id: String(job),
    text: "500 mile",
    hold: "true",
  });
  assert.ok(r.held, r.reply?.en);
  assert.ok(r.review?.reasons.includes("received_over_bill"), JSON.stringify(r.review));
});
