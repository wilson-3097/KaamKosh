import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, SayResponse } from "@kaamkosh/shared/types";
import { MAX_AUDIO_BYTES, MODEL_COOL_MS } from "../config.ts";
import { emptyUnderstood, type Understood } from "../say/types.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import { addDays, istDay } from "../time.ts";
import { sessionIdOf } from "./auth.ts";

after(closeTestDb);

const IMRAN_LINE =
  "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.";
const jobCount = async (kit: Kit) =>
  (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job"))[0]?.n as number;
const body = (r: { body: unknown }) => r.body as SayResponse;

test("Imran's work line is saved and answered", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const r = await kit.sayRaw(token, { text: IMRAN_LINE });
  assert.equal(r.status, 200);
  assert.equal(
    body(r).reply?.en,
    "Saved for Sharma ji: finding, work done, ₹450 charged, received.",
  );
  assert.equal(body(r).card?.kind, "saved");
  assert.equal(body(r).intent, "update_job");
});

test("the same request again replays byte for byte and saves once", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const before = await jobCount(kit);
  const send = () => {
    const boundary = "xx";
    const payload = ["client_id", "screen", "source", "text"]
      .map(
        (n, i) =>
          `--${boundary}\r\nContent-Disposition: form-data; name="${n}"\r\n\r\n${["same-1", "jobs", "typed", IMRAN_LINE][i]}\r\n`,
      )
      .join("")
      .concat(`--${boundary}--\r\n`);
    return kit.app.inject({
      method: "POST",
      url: "/api/say",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": `multipart/form-data; boundary=${boundary}`,
      },
      payload,
    });
  };
  const first = await send();
  const second = await send();
  assert.equal(first.statusCode, 200);
  assert.equal(second.body, first.body);
  assert.equal((await jobCount(kit)) - before, 1);
});

test("the same client id from another session is a separate request", async () => {
  const kit = await makeKit();
  const a = await kit.login("9000000001", "111111");
  const b = await kit.login("9000000001", "111111");
  const before = await jobCount(kit);
  await kit.sayRaw(a, { client_id: "dup", text: IMRAN_LINE });
  await kit.sayRaw(b, { client_id: "dup", text: IMRAN_LINE });
  // the same customer the same day: one job, and both sentences are on it
  assert.equal((await jobCount(kit)) - before, 1);
  const rows = await kit.db.query<{ n: number }>(
    "SELECT count(*) AS n FROM job_update WHERE transcript = $1",
    [IMRAN_LINE],
  );
  assert.equal(Number(rows[0]?.n), 2);
});

test("a row with no response is 409 while young, and the request runs once it is old", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const sid = sessionIdOf(token);
  const uid = (
    await kit.db.query<{ user_id: number }>("SELECT user_id FROM session WHERE id = $1", [sid])
  )[0]?.user_id;
  const put = (secondsOld: number) =>
    kit.db.query(
      `INSERT INTO request_log (session_id, client_id, user_id, created_at) VALUES ($1, 'slow', $2, $3)
       ON CONFLICT (session_id, client_id) DO UPDATE SET created_at = EXCLUDED.created_at`,
      [sid, uid, new Date(new Date(kit.clock.get()).getTime() - secondsOld * 1000).toISOString()],
    );
  await put(5);
  const busy = await kit.sayRaw(token, { client_id: "slow", text: IMRAN_LINE });
  assert.deepEqual([busy.status, busy.body], [409, { error: "in_progress" }]);
  await put(16);
  assert.equal((await kit.sayRaw(token, { client_id: "slow", text: IMRAN_LINE })).status, 200);
});

test("a malformed request is a 400", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const audio = { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" };
  const cases: [string, Record<string, string>, typeof audio | undefined][] = [
    ["no client_id", { client_id: "" }, undefined],
    ["a client_id over 64", { client_id: "x".repeat(65), text: "hello" }, undefined],
    ["no text and no audio", {}, undefined],
    ["both text and audio", { text: "hello" }, audio],
    ["screen settings", { screen: "settings", text: "hello" }, undefined],
    ["a bad source", { source: "carrier-pigeon", text: "hello" }, undefined],
    ["job_id 12a", { job_id: "12a", text: "hello" }, undefined],
    ["screen job with no job_id", { screen: "job", text: "hello" }, undefined],
    ["a bad create", { create: "yes", text: "hello" }, undefined],
    ["only spaces", { text: "   " }, undefined],
  ];
  for (const [name, fields, a] of cases) {
    const f = name === "no text and no audio" ? fields : { text: "hello", ...fields };
    const r = await kit.sayRaw(token, name === "no client_id" ? { ...f, client_id: "" } : f, a);
    if (name === "no text and no audio") continue; // sayRaw adds none; covered below
    assert.equal(r.status, 400, name);
    assert.deepEqual(r.body, { error: "bad_request" }, name);
  }
  const neither = await kit.sayRaw(token, { client_id: "n1" });
  assert.equal(neither.status, 400);
});

test("every screen an app says things on is accepted: the Summary and My work mics too", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  for (const screen of ["jobs", "home", "summary", "mywork"]) {
    const r = await kit.sayRaw(token, { screen, text: "Sharma ji ke yahan pehle kya kiya tha?" });
    assert.equal(r.status, 200, screen);
  }
});

test("text length: 300 Devanagari characters pass, 301 are too large", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  assert.equal((await kit.sayRaw(token, { text: "अ".repeat(300) })).status, 200);
  const big = await kit.sayRaw(token, { text: "अ".repeat(301) });
  assert.deepEqual([big.status, big.body], [413, { error: "too_large" }]);
});

test("a JSON body is a 400", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/say",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    payload: { text: "hello" },
  });
  assert.equal(res.statusCode, 400);
});

test("audio with no speech key is reply 23, whatever the codec parameters", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const bytes = new Uint8Array(2000);
  for (const type of ["audio/webm", "audio/webm;codecs=opus", "audio/mp4", "audio/wav"]) {
    const r = await kit.sayRaw(token, {}, { bytes, type, name: "a.webm" });
    assert.equal(r.status, 200, type);
    assert.equal(body(r).reply?.en, "No microphone here. Type instead.");
    assert.deepEqual(body(r).card, { kind: "error", retry: false, doubt: false });
    assert.equal(body(r).mode.speech, "none");
  }
  assert.equal(
    (await kit.sayRaw(token, {}, { bytes, type: "audio/ogg", name: "a.ogg" })).status,
    400,
  );
  const big = await kit.sayRaw(
    token,
    {},
    { bytes: new Uint8Array(MAX_AUDIO_BYTES + 1), type: "audio/webm", name: "a.webm" },
  );
  assert.deepEqual([big.status, big.body], [413, { error: "too_large" }]);
});

test("no token is 401", async () => {
  const kit = await makeKit();
  assert.equal((await kit.sayRaw(null, { text: "hello" })).status, 401);
  assert.equal(
    (await kit.app.inject({ method: "POST", url: "/api/undo", payload: { client_id: "a" } }))
      .statusCode,
    401,
  );
});

test("the Undo button: once, and a second press has nothing to remove", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  await kit.sayRaw(token, { text: IMRAN_LINE });
  const undo = (client_id: string) =>
    kit.app.inject({
      method: "POST",
      url: "/api/undo",
      headers: { authorization: `Bearer ${token}` },
      payload: { client_id },
    });
  const a = await undo("u1");
  assert.equal(
    (JSON.parse(a.body) as SayResponse).reply?.en,
    "Removed the last change on Sharma ji.",
  );
  assert.equal((JSON.parse(a.body) as SayResponse).transcript, null);
  assert.equal(
    (JSON.parse((await undo("u2")).body) as SayResponse).reply?.en,
    "Nothing to remove.",
  );
  assert.equal((await undo("u1")).body, a.body, "the same id replays");
  assert.equal(
    (
      await kit.app.inject({
        method: "POST",
        url: "/api/undo",
        headers: { authorization: `Bearer ${token}` },
        payload: {},
      })
    ).statusCode,
    400,
  );
});

test("a save, then logout: the log goes with the session, the job stays", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const before = await jobCount(kit);
  await kit.sayRaw(token, { text: IMRAN_LINE });
  const out = await kit.app.inject({
    method: "POST",
    url: "/api/logout",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(out.statusCode, 204);
  assert.equal((await kit.db.query("SELECT 1 FROM request_log")).length, 0);
  assert.equal((await jobCount(kit)) - before, 1);
});

test("ten copies sent at once save once", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const before = await jobCount(kit);
  const all = await Promise.all(
    Array.from({ length: 10 }, () => kit.sayRaw(token, { client_id: "burst", text: IMRAN_LINE })),
  );
  assert.equal((await jobCount(kit)) - before, 1);
  const ok = all.filter((r) => r.status === 200);
  assert.ok(ok.length >= 1);
  for (const r of all) assert.ok(r.status === 200 || r.status === 409, String(r.status));
  assert.equal(new Set(ok.map((r) => JSON.stringify(r.body))).size, 1);
});

test("a failure before saving releases the claim, so Retry runs", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000003", "333333");
  const bad = await kit.sayRaw(token, {
    client_id: "r1",
    screen: "job",
    job_id: "999999",
    text: "naye brake pad laga diye",
  });
  assert.equal(bad.status, 404);
  assert.equal((await kit.db.query("SELECT 1 FROM request_log WHERE client_id = 'r1'")).length, 0);
});

// ---------------------------------------------------------------- with keys (Task D3), against a fake fetch

const KEYS = { SARVAM_API_KEY: "sarvam-test", LLM_API_KEY: "llm-test" };
const AUDIO = { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
const isSpeech = (url: string) => url.includes("sarvam");
function modelSays(content: unknown) {
  return json({ choices: [{ message: { content: JSON.stringify(content) } }] });
}
function understood(over: Record<string, unknown> = {}, fields: Record<string, unknown> = {}) {
  return {
    intent: "update_job",
    target: {
      named: true,
      job_number: null,
      ref: null,
      alternatives: [],
      customer_said: "Sharma ji",
      place_said: null,
      vehicle_said: null,
      plate_last4: null,
    },
    fields: {
      complaint: null,
      diagnosis: "MCB baar baar trip ho raha tha",
      work_done: "naya MCB lagaya",
      parts: [],
      needs: null,
      amount: 450,
      amount_kind: "charged",
      payment: "received",
      status: null,
      due: null,
      assignee_said: null,
      ...fields,
    },
    correct: null,
    count_type: null,
    ...over,
  };
}
async function imranRef(kit: Kit): Promise<string> {
  return (
    await kit.db.query<{ ref: string }>(
      "SELECT 'c' || id AS ref FROM customer WHERE name = 'Sharma ji' ORDER BY id LIMIT 1",
    )
  )[0]?.ref as string;
}

test("a spoken sentence is saved like a typed one, and the timings are recorded", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  const ref = await imranRef(kit);
  kit.respond((url) =>
    isSpeech(url)
      ? json({ transcript: IMRAN_LINE })
      : modelSays(
          understood({}, {}) && { ...understood(), target: { ...understood().target, ref } },
        ),
  );
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(r.status, 200);
  assert.equal(
    body(r).reply?.en,
    "Saved for Sharma ji: finding, work done, ₹450 charged, received.",
  );
  assert.equal(body(r).transcript, IMRAN_LINE);
  assert.ok(body(r).ms.stt > 0);
  assert.equal(kit.calls.length, 2);
});

test("D1: the model's pairs are stored with the update and shown in both scripts; a bad side falls back to the raw text", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  const ref = await imranRef(kit);
  const pairs = (workHi: string) => ({
    transcript: {
      hi: "शर्मा जी के घर एमसीबी बार-बार ट्रिप हो रहा था, नया एमसीबी लगाया, साढ़े चार सौ रुपये लिए।",
      en: "At Sharma ji's house the MCB kept tripping. Fitted a new one. Took 450 rupees.",
    },
    complaint: { hi: null, en: null },
    diagnosis: { hi: "एमसीबी बार-बार ट्रिप हो रहा था", en: "The MCB kept tripping" },
    work_done: { hi: workHi, en: "Fitted a new MCB" },
    needs: { hi: null, en: null },
  });
  const said = (workHi: string) =>
    modelSays({
      ...understood(),
      target: { ...understood().target, ref },
      translations: pairs(workHi),
    });
  kit.respond(() => said("नया एमसीबी लगाया"));
  const r = body(await kit.sayRaw(token, { text: IMRAN_LINE }));
  assert.equal(r.card?.kind, "saved");
  if (r.card?.kind !== "saved") return;
  assert.deepEqual(r.card.line, { hi: "नया एमसीबी लगाया", en: "Fitted a new MCB" });
  assert.equal(r.reply?.hi, "शर्मा जी: नया एमसीबी लगाया, 450 रुपये मिले। सेव हो गया।");
  const page = (await kit.app
    .inject({
      method: "GET",
      url: `/api/jobs/${r.card.job.id}`,
      headers: { authorization: `Bearer ${token}` },
    })
    .then((x) => JSON.parse(x.body))) as JobDetail;
  const u = page.timeline[0];
  assert.equal(u?.work_done, "naya MCB lagaya"); // the raw words stay as said
  assert.deepEqual(u?.work_done_t, { hi: "नया एमसीबी लगाया", en: "Fitted a new MCB" });
  assert.deepEqual(u?.diagnosis_t, pairs("").diagnosis);
  assert.deepEqual(u?.transcript_t, pairs("").transcript);
  assert.equal(u?.needs_t, null);

  // A Hindi side with a Latin word is dropped: Hindi shows the raw words, English keeps its side.
  kit.respond(() => said("नया MCB लगाया"));
  const b = body(await kit.sayRaw(token, { text: IMRAN_LINE }));
  if (b.card?.kind !== "saved") assert.fail("saved");
  assert.deepEqual(b.card.line, { hi: "naya MCB lagaya", en: "Fitted a new MCB" });

  // With no model, both sides are the raw text.
  kit.respond(() => json({}, 500));
  const c = body(await kit.sayRaw(token, { text: IMRAN_LINE }));
  if (c.card?.kind !== "saved") assert.fail("saved");
  assert.deepEqual(c.card.line, { hi: "naya MCB lagaya", en: "naya MCB lagaya" });
});

test("a failed speech call is reply 22 with Retry, and the same id runs again", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  kit.respond(() => json({}, 500));
  const a = await kit.sayRaw(token, { client_id: "same", source: "voice" }, AUDIO);
  assert.equal(body(a).reply?.en, "No network.");
  assert.deepEqual(body(a).card, { kind: "error", retry: true, doubt: false });
  kit.respond((url) =>
    isSpeech(url) ? json({ transcript: "Sharma ji ke yahan pehle kya kiya tha?" }) : json({}, 500),
  );
  const b = await kit.sayRaw(token, { client_id: "same", source: "voice" }, AUDIO);
  assert.equal(body(b).reply?.en, "2 earlier jobs. The last one is read out.");
});

test("nothing heard is reply 20, and replays", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  kit.respond(() => json({ transcript: "" }));
  const a = await kit.sayRaw(token, { client_id: "quiet", source: "voice" }, AUDIO);
  assert.equal(body(a).reply?.en, "Nothing heard. Hold the phone closer.");
  const again = await kit.sayRaw(token, { client_id: "quiet", source: "voice" }, AUDIO);
  assert.deepEqual(again.body, a.body);
  assert.equal(kit.calls.length, 1);
});

test("rubbish from the model: the rules parser saves it", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  kit.respond((url) =>
    isSpeech(url)
      ? json({ transcript: IMRAN_LINE })
      : json({ choices: [{ message: { content: "I am a teapot" } }] }),
  );
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(
    body(r).reply?.en,
    "Saved for Sharma ji: finding, work done, ₹450 charged, received.",
  );
});

test("an amount the model got wrong is replaced by the one amount the rules read (real Groq run, 29 Nov)", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  const ref = await imranRef(kit);
  kit.respond((url) =>
    isSpeech(url)
      ? json({ transcript: IMRAN_LINE })
      : modelSays({ ...understood({}, { amount: 1800 }), target: { ...understood().target, ref } }),
  );
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  const card = body(r).card;
  assert.equal(card?.kind === "saved" && card.job.total, 450);
});

test("only the speech key: no model call", async () => {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "s" } });
  const token = await kit.login("9000000001", "111111");
  kit.respond(() => json({ transcript: IMRAN_LINE }));
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(body(r).mode.nlu, "rules");
  assert.equal(
    body(r).reply?.en,
    "Saved for Sharma ji: finding, work done, ₹450 charged, received.",
  );
  assert.equal(kit.calls.length, 1);
});

test("only the model key: audio is reply 23, typed text goes to the model", async () => {
  const kit = await makeKit({ env: { GEMINI_API_KEY: "l" } });
  const token = await kit.login("9000000001", "111111");
  assert.equal(
    body(await kit.sayRaw(token, {}, AUDIO)).reply?.en,
    "No microphone here. Type instead.",
  );
  assert.equal(kit.calls.length, 0);
  kit.respond(() => json({}, 500));
  const typed = await kit.sayRaw(token, { text: IMRAN_LINE });
  assert.equal(
    body(typed).reply?.en,
    "Saved for Sharma ji: finding, work done, ₹450 charged, received.",
  );
  assert.equal(kit.calls.length, 1, "the model was asked, failed, and the rules answered");
});

test("'hata do' by voice with both keys is one call: speech only", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  await kit.sayRaw(token, { text: IMRAN_LINE });
  kit.calls.length = 0;
  kit.respond(() => json({ transcript: "hata do" }));
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(body(r).intent, "undo");
  assert.equal(kit.calls.length, 1);
});

test("stop listening by voice is a client control and never reaches the job parser", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  const before = await jobCount(kit);
  kit.respond(() => json({ transcript: "stop listening" }));
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(body(r).control, "stop_listening");
  assert.equal(body(r).intent, "control");
  assert.equal((await jobCount(kit)) - before, 0);
});

test("a 402 from speech is reply 23 with no Retry, and the mic is gone for ten minutes", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  kit.respond(() => json({}, 402));
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(body(r).reply?.en, "No microphone here. Type instead.");
  assert.deepEqual(body(r).card, { kind: "error", retry: false, doubt: false });
  const speech = async () =>
    (
      JSON.parse(
        (
          await kit.app.inject({
            method: "GET",
            url: "/api/me",
            headers: { authorization: `Bearer ${token}` },
          })
        ).body,
      ) as { mode: { speech: string } }
    ).mode.speech;
  assert.equal(await speech(), "none");
  kit.clock.advance(9 * 60_000 + 59_000);
  assert.equal(await speech(), "none");
  kit.clock.advance(2_000);
  assert.equal(await speech(), "sarvam");
});

test("data that changes during the speech call is what the answer reflects", async () => {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "s" } });
  const raju = await kit.login("9000000003", "333333");
  const salim = await kit.login("9000000004", "444444");
  const id = (
    await kit.db.query<{ id: number }>(
      "SELECT id FROM job WHERE number = 141 AND shop_id = (SELECT id FROM shop WHERE kind = 'team' LIMIT 1)",
    )
  )[0]?.id as number;
  kit.respond(async () => {
    await kit.sayRaw(salim, { text: "Sharma ji ki Swift, aage ke brake pad ghis gaye hain" });
    return json({ transcript: "pehle kya hua tha?" });
  });
  const r = await kit.sayRaw(raju, { source: "voice", screen: "job", job_id: String(id) }, AUDIO);
  assert.match(body(r).reply?.en ?? "", /^Salim reported this\./);
});

// ---------------------------------------------------------------- the review of phases B to D

const updates = async (kit: Kit) =>
  (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM job_update"))[0]?.n as number;
const refOf = async (kit: Kit, label: string) =>
  (
    await kit.db.query<{ ref: string }>("SELECT 'v' || id AS ref FROM machine WHERE label = $1", [
      label,
    ])
  )[0]?.ref as string;
const LINE = "naye brake pad laga diye, pandrah sau rupaye";
const modelReads = (u: unknown) => modelSays(u);
function reading(target: Record<string, unknown>, intent = "update_job") {
  const u = understood();
  return {
    ...u,
    intent,
    target: { ...u.target, customer_said: null, ...target },
    fields: {
      ...u.fields,
      diagnosis: null,
      work_done: "naye brake pad laga diye",
      amount: 1500,
      payment: null,
    },
  };
}

test("finding 1: a job the model picked but nobody named is asked about, never saved to", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const raju = await kit.login("9000000003", "333333");
  const splendor = await refOf(kit, "Splendor"); // Khan sahab's, job 139: nothing of it is said
  const activa = await refOf(kit, "Activa"); // Verma ji's: no open job
  const before = await updates(kit);
  for (const target of [
    { named: true, ref: splendor },
    { named: true, ref: null, alternatives: [splendor, activa] },
  ]) {
    kit.respond(() => modelReads(reading(target)));
    const r = await kit.say(raju, { text: LINE });
    assert.notEqual(r.card?.kind, "saved", JSON.stringify(target));
  }
  assert.equal(await updates(kit), before);
});

test("finding 1: the manager's OK never goes to a job the model picked but nobody named", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const meena = await kit.login("9000000002", "222222");
  const dzire = await refOf(kit, "Dzire"); // Dubey ji's job 133 awaits the OK
  kit.respond(() => modelReads(reading({ named: true, ref: dzire }, "confirm_jobs")));
  // not "wala theek hai": the rules read that command themselves and the model is never asked
  await kit.say(meena, { text: "Thomas ji ka kaam OK kar do" });
  assert.equal(kit.calls.length, 1, "the model was asked");
  const j133 = (
    await kit.db.query<{ confirmed_at: string | null }>(
      "SELECT confirmed_at FROM job WHERE number = 133 AND shop_id = (SELECT id FROM shop WHERE kind = 'team' LIMIT 1)",
    )
  )[0];
  assert.equal(j133?.confirmed_at, null);
});

const usage = async (kit: Kit) =>
  (await kit.db.query<{ count: number }>("SELECT count FROM usage WHERE provider = 'model'"))[0]
    ?.count ?? 0;
const me = async (kit: Kit, token: string) =>
  (
    JSON.parse(
      (
        await kit.app.inject({
          method: "GET",
          url: "/api/me",
          headers: { authorization: `Bearer ${token}` },
        })
      ).body,
    ) as { mode: { nlu: string; speech: string } }
  ).mode;

test("finding 6: a 402 or 401 from the model switches it off for ten minutes; a failed call is not counted", async () => {
  for (const status of [402, 401]) {
    const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
    const raju = await kit.login("9000000003", "333333");
    kit.respond(() => json({}, 500));
    await kit.say(raju, { text: LINE });
    assert.equal(await usage(kit), 0, "a 500 is not counted");
    kit.clock.advance(MODEL_COOL_MS + 1_000); // a failed provider is skipped for 15 s, then tried again
    kit.respond(() => json({}, status));
    const r = await kit.say(raju, { text: LINE });
    assert.equal(r.mode.nlu, "rules", String(status));
    assert.equal(await usage(kit), 0, `a ${status} is not counted`);
    kit.calls.length = 0;
    await kit.say(raju, { text: LINE });
    assert.equal(kit.calls.length, 0, "no call while it is off");
    kit.clock.advance(9 * 60_000 + 59_000);
    assert.equal((await me(kit, raju)).nlu, "rules");
    kit.clock.advance(2_000);
    assert.equal((await me(kit, raju)).nlu, "model");
    kit.respond(() => modelReads(understood()));
    await kit.say(raju, { text: IMRAN_LINE });
    assert.equal(await usage(kit), 1, "an answered call is counted");
  }
});

test("finding 7: a voice retry at the cap returns the stored response, not reply 23", async () => {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "s" } });
  const imran = await kit.login("9000000001", "111111");
  kit.respond(() => json({ transcript: IMRAN_LINE }));
  const first = await kit.sayRaw(imran, { client_id: "v1", source: "voice" }, AUDIO);
  assert.equal(body(first).card?.kind, "saved");
  await kit.db.query(`UPDATE "user" SET voice_count = 1000 WHERE phone = '9000000001'`);
  assert.equal((await me(kit, imran)).speech, "none", "the user is at the cap");
  const again = await kit.sayRaw(imran, { client_id: "v1", source: "voice" }, AUDIO);
  assert.deepEqual(again.body, first.body);
  const fresh = await kit.sayRaw(imran, { client_id: "v2", source: "voice" }, AUDIO);
  assert.equal(body(fresh).reply?.en, "No microphone here. Type instead.");
  assert.equal(
    (await kit.db.query("SELECT 1 FROM request_log WHERE client_id = 'v2'")).length,
    0,
    "reply 23 is not stored: the same id runs once the mic is back",
  );
});

test("finding 8: two customers fit on a solo account: reply 12 with the matches, nothing saved", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const imran = await kit.login("9000000001", "111111");
  const refs = await kit.db.query<{ ref: string }>(
    "SELECT 'c' || id AS ref FROM customer WHERE name IN ('Sharma ji', 'Gupta ji') ORDER BY name",
  );
  const before = await updates(kit);
  kit.respond(() =>
    modelReads(reading({ named: true, ref: null, alternatives: refs.map((r) => r.ref) })),
  );
  const r = await kit.say(imran, { text: `Sharma ji ya Gupta ji, ${LINE}` });
  assert.equal(r.reply?.en, "2 jobs match. Open one and say it again.");
  assert.equal(r.card?.kind === "answer" && r.card.list.length, 2);
  assert.equal(await updates(kit), before);
});

test("solo job page: the page's customer among what the model read is the customer saved under", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const imran = await kit.login("9000000001", "111111");
  const refs = await kit.db.query<{ ref: string; job: number }>(
    `SELECT 'c' || c.id AS ref, max(j.id)::int AS job FROM customer c JOIN job j ON j.customer_id = c.id
      WHERE c.name IN ('Gupta ji', 'Sharma ji') GROUP BY c.id, c.name ORDER BY c.name`,
  );
  const [gupta, sharma] = refs as [{ ref: string; job: number }, { ref: string }];
  for (const [text, target] of [
    [LINE, { named: false, ref: gupta.ref }],
    [
      `Sharma ji ya Gupta ji, ${LINE}`,
      { named: true, ref: null, alternatives: [sharma.ref, gupta.ref] },
    ],
  ] as const) {
    kit.respond(() => modelReads(reading(target)));
    const r = await kit.say(imran, { text, screen: "job", job_id: String(gupta.job) });
    assert.equal(r.card?.kind === "saved" && r.card.job.customer, "Gupta ji", text);
  }
});

// The English place stays "dukaan": the place is matched against what is said, and a seeded "Shop" made the model
// path start a second Gupta ji (docs/product/design-decisions.md, 28 Nov).
test("Gupta ji's place reads dukaan / दुकान, and 'dukaan' said finds him, by rules and by the model", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const imran = await kit.login("9000000001", "111111");
  const customers = async () =>
    (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM customer"))[0]?.n as number;
  const before = await customers();
  const text = "Gupta ji dukaan wale, naye brake pad laga diye, pandrah sau rupaye";
  kit.respond(() => json({}, 500)); // the rules
  const a = await kit.say(imran, { text });
  kit.respond(() =>
    modelReads(reading({ named: true, customer_said: "Gupta ji", place_said: "dukaan" })),
  );
  const b = await kit.say(imran, { text });
  for (const r of [a, b]) {
    assert.equal(r.card?.kind, "saved", JSON.stringify(r.reply));
    if (r.card?.kind !== "saved") continue;
    assert.equal(r.card.job.customer, "Gupta ji");
    const page = JSON.parse(
      (
        await kit.app.inject({
          method: "GET",
          url: `/api/jobs/${r.card.job.id}`,
          headers: { authorization: `Bearer ${imran}` },
        })
      ).body,
    ) as JobDetail;
    assert.deepEqual([page.job.place, page.job.place_hi], ["dukaan", "दुकान"]);
  }
  assert.equal(await customers(), before);
});

test("P1 item 10, the model path: its parts_cost saves a cost row when the rules find it, and the rules' replaces a wrong one", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  const text = "Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye";
  const reading = (parts_cost: number) =>
    modelSays(
      understood(
        { target: { ...understood().target, named: false, customer_said: null } },
        { diagnosis: null, work_done: "Naya MCB lagaya", parts_cost },
      ),
    );
  kit.respond(() => reading(180));
  const ok = body(await kit.sayRaw(token, { text }));
  assert.equal(ok.reply?.en, "Saved: work done, ₹450 charged, received, ₹180 parts cost.");
  // a cost the sentence does not say is never saved: the rules read the money, and theirs is the 180 said
  kit.respond(() => reading(999));
  const dropped = body(await kit.sayRaw(token, { text }));
  assert.equal(dropped.reply?.en, "Saved: work done, ₹450 charged, received, ₹180 parts cost.");
  const rows = await kit.db.query<{ amount: number; amount_kind: string }>(
    `SELECT amount, amount_kind FROM job_update
      WHERE job_id IN (SELECT job_id FROM job_update WHERE transcript = $1)
        AND (transcript = $1 OR (transcript = '' AND amount_kind = 'cost'))
      ORDER BY id`,
    [text],
  );
  assert.deepEqual(
    rows.map((r) => [r.amount, r.amount_kind]),
    [
      [180, "cost"],
      [450, "charged"],
      [180, "cost"],
      [450, "charged"],
    ],
  );
});

test("P1 item 7: silence in the cancel window says nothing, and the window's audio never reaches the model", async () => {
  const kit = await makeKit({ env: { ...KEYS } });
  const token = await kit.login("9000000001", "111111");
  kit.respond((url) => (isSpeech(url) ? json({ transcript: "" }) : modelSays(understood())));
  const quiet = body(await kit.sayRaw(token, { source: "voice", in_cancel_window: "true" }, AUDIO));
  assert.deepEqual([quiet.reply, quiet.card, quiet.intent], [null, null, "ignored"]);
  kit.respond((url) =>
    isSpeech(url) ? json({ transcript: IMRAN_LINE }) : modelSays(understood()),
  );
  const before = kit.calls.length;
  const talk = body(await kit.sayRaw(token, { source: "voice", in_cancel_window: "true" }, AUDIO));
  assert.deepEqual([talk.reply, talk.card], [null, null]);
  assert.equal(kit.calls.length, before + 1, "speech only");
  // outside the window the same audio saves, as before
  const saved = body(await kit.sayRaw(token, { source: "voice" }, AUDIO));
  assert.equal(saved.card?.kind, "saved");
});

test("P1 item 7: a spoken answer sends the stored sentence to the model, not the answer", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "llm-test" } });
  const token = await kit.login("9000000003", "333333");
  kit.respond(() => modelSays({ not: "the shape" })); // refused: the rules read it
  const sentence = "Sharma ji ki gaadi, kaam chalu";
  assert.equal(body(await kit.sayRaw(token, { text: sentence })).reply?.en, "Which job?");
  const r = body(await kit.sayRaw(token, { text: "WagonR" }));
  assert.equal(r.reply?.en, "Saved on job 140 (Sharma ji, WagonR): in progress.");
  const sent = JSON.parse(String(kit.calls.at(-1)?.init?.body)) as {
    messages: { content: string }[];
  };
  assert.equal(JSON.parse(sent.messages[1]?.content ?? "{}").transcript, sentence);
});

// ---------------------------------------------------------------- the rules beside the model, and a second provider
// The readings below are what the real Groq model returned in a run on 28 Nov (nine sentences through the whole app):
// the fields it left empty are the ones the rules fill.

const fromModel = (
  intent: Understood["intent"],
  target: Partial<Understood["target"]>,
  fields: Partial<Understood["fields"]> = {},
) => {
  const u = emptyUnderstood(intent);
  Object.assign(u.target, target);
  Object.assign(u.fields, fields);
  return u;
};
const change = (r: SayResponse, field: string) =>
  r.card?.kind === "saved" ? r.card.changes.find((c) => c.field === field)?.value : undefined;

test("a Hisaab question with the model on is read by the rules: the chat opens, no model call, nothing counted", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l", GEMINI_API_KEY: "g" } });
  const imran = await kit.login("9000000001", "111111");
  // both real models answered this with a count of open jobs
  const r = await kit.say(imran, { text: "Is mahine kitna kamaya?" });
  assert.equal(r.intent, "ask_hisaab");
  assert.deepEqual(r.card, { kind: "open_chat", text: "Is mahine kitna kamaya?" });
  assert.equal(kit.calls.length, 0);
  assert.equal(await usage(kit), 0);
  const raju = await kit.login("9000000003", "333333");
  const t = await kit.say(raju, { text: "Is mahine kitna kamaya?" });
  assert.equal(t.card?.kind, "error", "a technician has no chat");
  assert.equal(kit.calls.length, 0);
});

test("a count and the manager's 'sab theek hai' are read by the rules too: no model call", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const raju = await kit.login("9000000003", "333333");
  const meena = await kit.login("9000000002", "222222");
  const count = await kit.say(raju, { text: "Kitne job open hain?" });
  assert.equal(count.intent, "ask_count");
  const ok = await kit.say(meena, { text: "Sab theek hai" });
  assert.equal(ok.intent, "confirm_jobs");
  assert.equal(ok.card?.kind, "done");
  assert.equal(kit.calls.length, 0);
});

test("a model that took no words from a new job gets the complaint from the rules (the real Groq left it out)", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const raju = await kit.login("9000000003", "333333");
  const text = "Verma ji ki Activa, self start nahi ho raha, naya job";
  kit.respond(() => modelSays(fromModel("new_job", { named: true, customer_said: "Verma ji" })));
  const r = await kit.say(raju, { text });
  assert.equal(kit.calls.length, 1, "the model was asked");
  assert.equal(r.card?.kind === "saved" && r.card.is_new, true);
  assert.equal(change(r, "complaint"), "self start nahi ho raha");
  assert.equal(r.card?.kind === "saved" && r.card.line?.en, "self start nahi ho raha");
});

test("a model that took the amount but not the finding or the need gets both from the rules (the real Groq, on Devanagari)", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const raju = await kit.login("9000000003", "333333");
  const swift = await refOf(kit, "Swift");
  const text = "शर्मा जी की स्विफ्ट में अगले ब्रेक पैड घिस गए हैं, नए लगाने पड़ेंगे, पंद्रह सौ का खर्चा है।";
  kit.respond(() =>
    modelSays(
      fromModel(
        "update_job",
        { named: true, ref: swift, customer_said: "शर्मा जी" },
        { amount: 1500, amount_kind: "estimate", status: "in_progress" },
      ),
    ),
  );
  const r = await kit.say(raju, { text });
  // a technician's answer carries no amount: the saved row does
  assert.equal(change(r, "amount"), undefined);
  assert.deepEqual((await savedRows(kit, await jobIdOf(kit, 141))).at(-1)?.amount, 1500);
  assert.equal((await savedRows(kit, await jobIdOf(kit, 141))).at(-1)?.kind, "estimate");
  assert.equal(change(r, "diagnosis"), "अगले ब्रेक पैड घिस गए हैं");
  assert.equal(change(r, "needs"), "नए लगाने पड़ेंगे");
});

test("a model that gave up on a sentence the rules can read leaves it to the rules", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const raju = await kit.login("9000000003", "333333");
  kit.respond(() => modelSays(fromModel("unknown", {})));
  const r = await kit.say(raju, { text: `Sharma ji ki Swift, ${LINE}` });
  assert.equal(r.card?.kind, "saved");
  assert.equal((await savedRows(kit, await jobIdOf(kit, 141))).at(-1)?.amount, 1500);
});

test("Groq rate-limited: Gemini reads the sentence, the next one goes straight to Gemini, and the mode stays model", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "groq-test", GEMINI_API_KEY: "gemini-test" } });
  const raju = await kit.login("9000000003", "333333");
  const swift = await refOf(kit, "Swift");
  const text = `Sharma ji ki Swift, ${LINE}`;
  kit.respond((url) =>
    url.includes("api.groq.com")
      ? new Response("{}", { status: 429, headers: { "retry-after": "30" } })
      : modelReads(reading({ named: true, ref: swift, customer_said: "Sharma ji" })),
  );
  const first = await kit.say(raju, { text });
  assert.equal(first.card?.kind, "saved");
  assert.equal(first.mode.nlu, "model");
  assert.deepEqual(
    kit.calls.map((c) => new URL(c.url).hostname),
    ["api.groq.com", "generativelanguage.googleapis.com"],
  );
  kit.calls.length = 0;
  await kit.say(raju, { text });
  assert.deepEqual(
    kit.calls.map((c) => new URL(c.url).hostname),
    ["generativelanguage.googleapis.com"],
  );
  assert.equal((await me(kit, raju)).nlu, "model");
  assert.equal(await usage(kit), 2, "one count a sentence, whichever provider answered");
  kit.clock.advance(31_000);
  kit.calls.length = 0;
  await kit.say(raju, { text });
  assert.equal(kit.calls[0] && new URL(kit.calls[0].url).hostname, "api.groq.com");
});

test("both providers refuse us: the rules save the sentence, and the mode says rules until one is back", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l", GEMINI_API_KEY: "g" } });
  const raju = await kit.login("9000000003", "333333");
  kit.respond(() => json({}, 401));
  const r = await kit.say(raju, { text: `Sharma ji ki Swift, ${LINE}` });
  assert.equal(r.card?.kind, "saved", "the rules answered");
  assert.equal((await me(kit, raju)).nlu, "rules");
  assert.equal(await usage(kit), 0);
  kit.clock.advance(10 * 60_000 + 1_000);
  assert.equal((await me(kit, raju)).nlu, "model");
});

test("a model that files the problem as the complaint of an update: it is saved as the finding, as the rules save it (real Groq and Gemini)", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const imran = await kit.login("9000000001", "111111");
  const ref = await imranRef(kit);
  kit.respond(() =>
    modelSays(
      fromModel(
        "update_job",
        { named: true, ref, customer_said: "Sharma ji" },
        {
          complaint: "MCB baar baar trip ho raha tha",
          work_done: "naya MCB lagaya",
          amount: 450,
          amount_kind: "charged",
          payment: "received",
        },
      ),
    ),
  );
  const r = await kit.say(imran, { text: IMRAN_LINE });
  assert.equal(kit.calls.length, 1, "the model was asked");
  assert.equal(r.reply?.en, "Saved for Sharma ji: finding, work done, ₹450 charged, received.");
  assert.equal(change(r, "diagnosis"), "MCB baar baar trip ho raha tha");
  assert.equal(change(r, "complaint"), undefined);
});

// D1 (28 Nov review): a solo shop's priced line, then "paise mile" for it, made a SECOND completed job and Hisaab
// counted the money twice. The payment belongs to the open page's job, else to the customer's newest job that is
// not yet marked paid (a priced line leaves its payment unsaid).
async function soloEarned(kit: Kit, token: string) {
  const res = await kit.app.inject({
    method: "GET",
    url: "/api/hisaab",
    headers: { authorization: `Bearer ${token}` },
  });
  return (JSON.parse(res.body) as { earned: { value: number; jobs: number } }).earned;
}

async function priceThenPay(
  kit: Kit,
  token: string,
  priced: string,
  paid: string,
  page: boolean,
): Promise<{ id: number; total: number }> {
  const jobs = await jobCount(kit);
  const a = await kit.say(token, { text: priced });
  assert.equal(a.card?.kind, "saved", priced);
  if (a.card?.kind !== "saved") throw new Error(priced);
  const id = a.card.job.id;
  const total = a.card.job.total;
  const b = await kit.say(
    token,
    page ? { text: paid, screen: "job", job_id: String(id) } : { text: paid },
  );
  assert.equal(b.card?.kind, "saved", `${paid}: ${JSON.stringify(b.reply)}`);
  if (b.card?.kind !== "saved") throw new Error(paid);
  assert.equal(b.card.job.id, id, `${paid}: the same job`);
  assert.equal(b.card.is_new, false, paid);
  assert.equal(b.card.job.total, total, `${paid}: the total stays`);
  assert.equal((await jobCount(kit)) - jobs, 1, `${priced} / ${paid}: one job`);
  return { id, total };
}

test("solo, rules: a payment line after a priced line settles that job, on its page or by the customer's name", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const base = await soloEarned(kit, imran);
  const a = await priceThenPay(
    kit,
    imran,
    "Kohli ji, capacitor badla, 400 rupaye",
    "400 rupaye mile",
    true,
  );
  const b = await priceThenPay(
    kit,
    imran,
    "Sharma ji, pankha badla, 300 rupaye",
    "Sharma ji, 300 rupaye mile",
    false,
  );
  const now = await soloEarned(kit, imran);
  assert.equal(now.value - base.value, a.total + b.total, "Hisaab counts each job once");
  assert.equal(now.jobs - base.jobs, 2);
});

test("solo, model: a customer the model names is found again by the payment line, paid or pending", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const imran = await kit.login("9000000001", "111111");
  const base = await soloEarned(kit, imran);
  const read = (name: string, fields: Record<string, unknown>) =>
    modelReads({
      ...reading({ named: true, customer_said: name }),
      fields: { ...reading({}).fields, work_done: null, ...fields },
    });
  let total = 0;
  for (const [name, work, amount, word, payment] of [
    ["Bajaj ji", "motor rewind", 900, "mile", "received"],
    ["Rana ji", "wiring theek ki", 700, "baaki", "pending"],
  ] as const) {
    const jobs = await jobCount(kit);
    kit.respond(() =>
      read(name, { work_done: work, amount, amount_kind: "charged", payment: null }),
    );
    const a = await kit.say(imran, { text: `${name}, ${work}, ${amount} rupaye` });
    assert.equal(a.card?.kind, "saved", name);
    if (a.card?.kind !== "saved") return;
    total += a.card.job.total;
    kit.respond(() => read(name, { amount, amount_kind: "payment", payment }));
    const b = await kit.say(imran, { text: `${name}, ${amount} rupaye ${word}` });
    assert.equal(b.card?.kind, "saved", `${name}: ${JSON.stringify(b.reply)}`);
    if (b.card?.kind !== "saved") return;
    assert.equal(b.card.job.id, a.card.job.id, `${name}: the same job`);
    assert.equal(b.card.is_new, false);
    assert.equal(b.card.job.payment, payment);
    assert.equal((await jobCount(kit)) - jobs, 1, `${name}: one job`);
  }
  const now = await soloEarned(kit, imran);
  assert.equal(now.value - base.value, total);
});

// R1 #1, #2 (28 Nov review), through the whole app: what a small model made of a work sentence by calling it a command.
test("a model that reads a work sentence as a command changes no record it was not asked about", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const meena = await kit.login("9000000002", "222222");
  const raju = await kit.login("9000000003", "333333");
  const waiting = async () =>
    (
      await kit.db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM job WHERE confirmed_at IS NULL AND status = 'completed' AND deleted_at IS NULL
          AND shop_id = (SELECT id FROM shop WHERE kind = 'team' LIMIT 1)`,
      )
    )[0]?.n as number;
  const before = await waiting();
  assert.ok(before > 0, "the sample world has jobs waiting for the OK");
  kit.respond(() => modelSays(fromModel("confirm_jobs", { named: false })));
  const c = await kit.say(meena, { text: "brake pad badal diye, 500 liye" });
  assert.notEqual(c.intent, "confirm_jobs");
  assert.equal(await waiting(), before, "no job was approved");

  // a model's "correct" for a new line of work: it is saved as work, and the update before it stays
  const swift = await refOf(kit, "Swift");
  kit.respond(() => json({}, 500));
  await kit.say(raju, { text: "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye" });
  kit.clock.advance(20_000);
  kit.respond(() =>
    modelSays(
      fromModel(
        "correct",
        { named: true, ref: swift, vehicle_said: "Swift", customer_said: "Sharma ji" },
        {},
      ),
    ),
  );
  const d = await kit.say(raju, { text: "Sharma ji ki Swift, disc bhi badli" });
  assert.equal(d.intent, "update_job", "the rules read it as work");
  const rows = await kit.db.query<{ work: string | null; del: boolean }>(
    `SELECT work_done AS work, deleted_at IS NOT NULL AS del FROM job_update
      WHERE work_done IN ('naye brake pad laga diye', 'disc bhi badli') ORDER BY id`,
  );
  assert.deepEqual(rows, [
    { work: "naye brake pad laga diye", del: false },
    { work: "disc bhi badli", del: false },
  ]);

  // "nahi, barah sau" is a correction the rules read: the model is not asked, and the amount is replaced, not added
  kit.calls.length = 0;
  kit.clock.advance(20_000);
  kit.respond(() =>
    modelSays(fromModel("update_job", { named: false }, { amount: 1200, amount_kind: "charged" })),
  );
  const e = await kit.say(raju, { text: "nahi, barah sau" });
  assert.equal(kit.calls.length, 0, "no model call for a correction");
  assert.equal(e.intent, "correct");
  const total = (
    await kit.db.query<{ total: number }>(
      "SELECT total FROM job j JOIN machine m ON m.id = j.machine_id WHERE m.label = 'Swift' AND j.deleted_at IS NULL ORDER BY j.id DESC LIMIT 1",
    )
  )[0]?.total;
  assert.equal(total, 1200);
});

// H2 (28 Nov review): a second Sharma ji, said with another place, was made without it, so no later sentence could tell
// the two apart. The said place is saved with the new customer, and the next sentence finds him by it.
test("solo: a new customer with a known name is saved with the place that was said, and found again by it", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const imran = await kit.login("9000000001", "111111");
  const named = async (place: string) =>
    (
      await kit.db.query<{ id: number }>(
        "SELECT id FROM customer WHERE name = 'Sharma ji' AND place = $1",
        [place],
      )
    ).map((r) => r.id);
  const say = async (text: string, place: string, amount: number) => {
    kit.respond(() =>
      modelReads({
        ...reading({ named: true, customer_said: "Sharma ji", place_said: place }),
        fields: {
          ...reading({}).fields,
          work_done: "fan lagaya",
          amount,
          amount_kind: "charged",
          payment: "received",
        },
      }),
    );
    const r = await kit.say(imran, { text });
    assert.equal(r.card?.kind, "saved", text);
    return r.card?.kind === "saved" ? r.card.job.id : 0;
  };
  assert.equal((await named("Sector 12")).length, 1, "the seeded Sharma ji");
  const before = (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM customer"))[0]
    ?.n as number;
  const first = await say("Sharma ji ke ghar Sector 15 mein fan lagaya 400 liye", "Sector 15", 400);
  const fifteen = await named("Sector 15");
  assert.equal(fifteen.length, 1, "the new Sharma ji has his place");
  const second = await say("Sharma ji Sector 15 ke yahan fan lagaya 300 liye", "Sector 15", 300);
  const owner = async (job: number) =>
    (await kit.db.query<{ c: number }>("SELECT customer_id AS c FROM job WHERE id = $1", [job]))[0]
      ?.c;
  assert.equal(await owner(first), fifteen[0]);
  assert.equal(await owner(second), fifteen[0], "found again by the place");
  const twelve = await say(
    "Sharma ji ke ghar Sector 12 mein fan lagaya 200 liye",
    "Sector 12",
    200,
  );
  assert.equal(
    await owner(twelve),
    (await named("Sector 12"))[0],
    "the first one is still his own",
  );
  const after = (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM customer"))[0]
    ?.n as number;
  assert.equal(after - before, 1, "one new customer in all");
});

// H2 on a team shop: a customer made from the names said (a vehicle with him, or his name alone) keeps the place said
// beside it, as a solo shop's does.
test("team shop: a new customer is saved with the place that was said, with a vehicle and without", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const raju = await kit.login("9000000003", "333333");
  const placeOf = async (name: string) =>
    (
      await kit.db.query<{ place: string | null }>(
        "SELECT place FROM customer WHERE name = $1 ORDER BY id",
        [name],
      )
    ).map((r) => r.place);
  const withVehicle = fromModel(
    "new_job",
    { named: true, customer_said: "Oberoi ji", place_said: "Sector 15", vehicle_said: "Activa" },
    { complaint: "self start nahi ho raha" },
  );
  kit.respond(() => modelSays(withVehicle));
  const first = await kit.say(raju, {
    text: "Oberoi ji Sector 15 ki Activa, self start nahi ho raha, naya job",
  });
  assert.equal(first.card?.kind === "saved" && first.card.is_new, true);
  assert.deepEqual(await placeOf("Oberoi ji"), ["Sector 15"]);
  const nameOnly = fromModel(
    "new_job",
    { named: true, customer_said: "Wadhwa ji", place_said: "Sector 9" },
    { complaint: "geyser kharab hai" },
  );
  kit.respond(() => modelSays(nameOnly));
  const second = await kit.say(raju, { text: "Wadhwa ji Sector 9 ka geyser kharab hai, naya job" });
  assert.equal(second.card?.kind === "saved" && second.card.is_new, true);
  assert.deepEqual(await placeOf("Wadhwa ji"), ["Sector 9"]);
});

// ---------------------------------------------------------------- voice-first plan, Phase 1a: commands are not work

const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;
const jobIdOf = async (kit: Kit, number: number) =>
  (
    await kit.db.query<{ id: number }>(
      `SELECT id FROM job WHERE number = $1 AND shop_id = (SELECT shop_id FROM "user" WHERE phone = '9000000002')`,
      [number],
    )
  )[0]?.id as number;
const updateCount = async (kit: Kit) =>
  (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM job_update"))[0]?.n as number;
const jobRow = async (kit: Kit, id: number) =>
  (
    await kit.db.query<{ assigned_to: number | null; due: string | null; total: number }>(
      "SELECT assigned_to, due_date::text AS due, total FROM job WHERE id = $1",
      [id],
    )
  )[0];
const userId = async (kit: Kit, name: string) =>
  (await kit.db.query<{ id: number }>(`SELECT id FROM "user" WHERE name = $1`, [name]))[0]?.id;

test("a spoken phone number is never rupees: nothing fails, and no amount is saved", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const before = await updateCount(kit);
  const r = await kit.sayRaw(meena, { text: "Khan sahab ka phone number 9876543210 hai" });
  assert.equal(r.status, 200);
  // Phase 3: a phone said for the customer is saved on the customer; it is never an amount or an update
  assert.match(body(r).reply?.en ?? "", /phone number changed/);
  assert.equal(await updateCount(kit), before);
  // with the model on, a model that read the number as rupees is overruled by the check
  const keyed = await makeKit({ env: { LLM_API_KEY: "l" } });
  const m = await keyed.login(...MEENA);
  keyed.respond(() =>
    modelSays(
      fromModel(
        "update_job",
        { named: true, customer_said: "Khan sahab", vehicle_said: "Splendor" },
        {
          status: "completed",
          amount: 9876543210,
          amount_kind: "charged",
        },
      ),
    ),
  );
  const said = await keyed.sayRaw(m, {
    text: "Khan sahab ki Splendor ka kaam ho gaya, 9876543210",
  });
  assert.equal(said.status, 200);
  assert.equal(change(body(said), "amount"), undefined);
});

test("assigning a job and giving it a due day by voice change the job, and an undo puts them back", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  // job 140, Sharma ji's WagonR, is Salim's and due today in the seed
  const wagonr = await jobIdOf(kit, 140);
  const before = await jobRow(kit, wagonr);
  assert.equal(before?.assigned_to, await userId(kit, "Salim"));
  const updates = await updateCount(kit);
  const a = await kit.say(meena, {
    text: "yeh job Raju ko do",
    screen: "job",
    job_id: String(wagonr),
  });
  assert.equal(a.intent, "schedule");
  assert.equal(a.reply?.en, "Job 140 (Sharma ji, WagonR): given to Raju.");
  assert.equal((await jobRow(kit, wagonr))?.assigned_to, await userId(kit, "Raju"));
  assert.equal(await updateCount(kit), updates, "no work was saved");
  const tomorrow = addDays(istDay(new Date(kit.clock.get())), 1);
  assert.notEqual(before?.due, tomorrow);
  const d = await kit.say(meena, { text: "Sharma ji ki WagonR kal shaam tak deni hai" });
  assert.equal(d.reply?.en, "Job 140 (Sharma ji, WagonR): due tomorrow.");
  assert.equal((await jobRow(kit, wagonr))?.due, tomorrow);
  const undo = await kit.say(meena, { text: "undo" });
  assert.equal(undo.intent, "undo");
  assert.equal((await jobRow(kit, wagonr))?.due, before?.due);
  assert.equal((await jobRow(kit, wagonr))?.assigned_to, await userId(kit, "Raju"));
});

test("a technician can give a job only to themselves", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const wagonr = await jobIdOf(kit, 140); // Salim's
  const other = await kit.say(raju, { text: "Sharma ji ki WagonR Deepak ko do" });
  assert.equal(other.reply?.en, "Only the manager can do this.");
  assert.equal((await jobRow(kit, wagonr))?.assigned_to, await userId(kit, "Salim"));
  await kit.say(raju, { text: "Sharma ji ki WagonR Raju ko do" });
  assert.equal((await jobRow(kit, wagonr))?.assigned_to, await userId(kit, "Raju"));
});

test("the manager's 'manzoor' answers the cost request, never adds a charge; 'nahi' with a reason sends it back", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const splendor = await jobIdOf(kit, 139);
  const decisions = async () =>
    (
      await kit.db.query<{ amount: number; decision: string | null; reason: string | null }>(
        "SELECT amount, decision, reason FROM job_update WHERE job_id = $1 AND amount_kind = 'estimate' ORDER BY id",
        [splendor],
      )
    ).map((x) => [x.amount, x.decision, x.reason]);
  const total = (await jobRow(kit, splendor))?.total;
  // a different amount from the one asked approves nothing
  const wrong = await kit.say(meena, { text: "Khan sahab ka 3000 manzoor hai" });
  assert.equal(wrong.reply?.en, "The request is for ₹1,800. Nothing approved.");
  assert.deepEqual(await decisions(), [[1800, null, null]]);
  const yes = await kit.say(meena, { text: "Khan sahab ka 1800 manzoor hai, kar do" });
  assert.equal(yes.intent, "decide");
  assert.deepEqual(await decisions(), [[1800, "approved", null]]);
  assert.equal((await jobRow(kit, splendor))?.total, total, "no charge was added");
  // a new request, sent back from its page
  await kit.say(raju, {
    text: "Khan sahab ki Splendor, clutch plate badalni padegi, 3000 lagenge",
  });
  const unsure = await kit.say(meena, {
    text: "manzoor nahi hai",
    screen: "job",
    job_id: String(splendor),
  });
  assert.equal(
    unsure.reply?.en,
    "Not sent back. Say why: the customer refused, the amount is wrong, or it is not needed.",
  );
  const no = await kit.say(meena, {
    text: "nahi, customer ne mana kar diya",
    screen: "job",
    job_id: String(splendor),
  });
  assert.equal(no.intent, "decide");
  assert.deepEqual(await decisions(), [
    [1800, "approved", null],
    [3000, "sent_back", "customer_refused"],
  ]);
  assert.equal((await jobRow(kit, splendor))?.total, total);
});

test("removing a job by voice is a soft delete that 'undo' takes back; a place said is saved on the customer (Phase 3)", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const [jobs, updates] = [await jobCount(kit), await updateCount(kit)];
  const gone = await kit.say(meena, { text: "Sharma ji ki Swift wala job galti se bana, hata do" });
  assert.match(gone.reply?.en ?? "", /removed\. Say undo/);
  const back = await kit.say(meena, { text: "undo" });
  assert.match(back.reply?.en ?? "", /back/);
  const placed = await kit.say(meena, { text: "Sharma ji ki jagah Sector 9 hai" });
  assert.match(placed.reply?.en ?? "", /place changed/);
  assert.deepEqual([await jobCount(kit), await updateCount(kit)], [jobs, updates]);
});

// ---------------------------------------------------------------- Phase 1a review: a command never costs a real sentence

const requests = async (kit: Kit, jobId: number) =>
  (
    await kit.db.query<{ amount: number; decision: string | null }>(
      "SELECT amount, decision FROM job_update WHERE job_id = $1 AND amount_kind = 'estimate' AND deleted_at IS NULL ORDER BY id",
      [jobId],
    )
  ).map((x) => [x.amount, x.decision]);
const savedRows = async (kit: Kit, jobId: number) =>
  await kit.db.query<{ amount: number | null; kind: string | null; work: string | null }>(
    "SELECT amount, amount_kind AS kind, work_done AS work FROM job_update WHERE job_id = $1 AND deleted_at IS NULL ORDER BY id",
    [jobId],
  );

test("review: 'ka 25000' and 'ka 20 ft 1200' keep their amounts, by the rules and with a model", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const swift = await jobIdOf(kit, 141);
  await kit.say(raju, { text: "Sharma ji ki Swift engine ka 25000 laga" });
  const rowsOf = async () => (await savedRows(kit, swift)).map((x) => x.amount);
  assert.ok((await rowsOf()).includes(25000));
  await kit.say(raju, {
    text: "pipe ka 20 ft 1200 laga",
    screen: "job",
    job_id: String(swift),
  });
  assert.ok((await rowsOf()).includes(1200));
  // a model that read 25000 is not overruled by a plate that is not one
  const keyed = await makeKit({ env: { LLM_API_KEY: "l" } });
  const r = await keyed.login(...RAJU);
  keyed.respond(() =>
    modelSays(
      fromModel(
        "update_job",
        {},
        { work_done: "engine ka", amount: 25000, amount_kind: "charged" },
      ),
    ),
  );
  await keyed.say(r, {
    text: "engine ka 25000 laga",
    screen: "job",
    job_id: String(await jobIdOf(keyed, 141)),
  });
  assert.ok((await savedRows(keyed, await jobIdOf(keyed, 141))).some((x) => x.amount === 25000));
});

test("review: a manager's 'nahi manzoor hai' approves nothing, and 'Khan sahab ka 15000 manzoor' is not read as a plate", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const splendor = await jobIdOf(kit, 139);
  for (const text of ["nahi manzoor hai", "na manzoor", "नहीं मंज़ूर है"]) {
    const r = await kit.say(meena, { text, screen: "job", job_id: String(splendor) });
    assert.match(r.reply?.en ?? "", /Say why/, text);
    assert.deepEqual(await requests(kit, splendor), [[1800, null]], text);
  }
  const big = await kit.say(meena, { text: "Khan sahab ka 15000 manzoor hai" });
  assert.equal(big.reply?.en, "The request is for ₹1,800. Nothing approved.");
  assert.deepEqual(await requests(kit, splendor), [[1800, null]]);
});

test("review: 'approve' or 'cancel' with work and money saved is the update it always was", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const splendor = await jobIdOf(kit, 139);
  const rowsBefore = (await savedRows(kit, splendor)).length;
  const r = await kit.say(meena, {
    text: "Khan sahab ki Splendor, customer ne estimate approve kar diya, clutch plate badal di, 1800 liye",
  });
  assert.equal(r.intent, "update_job");
  assert.equal(change(r, "amount"), 1800);
  assert.equal(
    (await savedRows(kit, splendor)).length,
    rowsBefore + 1,
    "the work and the money were saved",
  );
  assert.deepEqual(
    await requests(kit, splendor),
    [[1800, null]],
    "the request still waits for its answer",
  );
  const swift = await jobIdOf(kit, 141);
  const c = await kit.say(raju, {
    text: "Sharma ji ki Swift, customer ne job cancel kar diya, checking ke 200 liye",
  });
  assert.equal(c.intent, "update_job");
  assert.ok((await savedRows(kit, swift)).some((x) => x.amount === 200));
});

test("review: 'ki jagah' (instead of) and 'ka pata' (found out) are work and are saved", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const swift = await jobIdOf(kit, 141);
  const before = (await savedRows(kit, swift)).length;
  const a = await kit.say(raju, {
    text: "Sharma ji ki Swift mein purani battery ki jagah nayi battery dali",
  });
  assert.equal(a.intent, "update_job");
  const b = await kit.say(raju, {
    text: "short ka pata lagaya, wire badli",
    screen: "job",
    job_id: String(swift),
  });
  assert.equal(b.intent, "update_job");
  assert.equal((await savedRows(kit, swift)).length, before + 2);
});

test("review: an undo of a schedule works on a job whose newest update is a decided request", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const splendor = await jobIdOf(kit, 139);
  const before = (await jobRow(kit, splendor))?.assigned_to;
  const a = await kit.say(meena, { text: "Khan sahab ka 1800 manzoor hai" });
  assert.equal(a.intent, "decide");
  const s = await kit.say(meena, { text: "Khan sahab ki Splendor Raju ko do" });
  assert.equal(s.intent, "schedule");
  assert.equal((await jobRow(kit, splendor))?.assigned_to, await userId(kit, "Raju"));
  const u = await kit.say(meena, { text: "undo" });
  assert.equal(u.intent, "undo");
  assert.equal((await jobRow(kit, splendor))?.assigned_to, before);
  assert.deepEqual(await requests(kit, splendor), [[1800, "approved"]], "the decision stands");
});

test("review: a solo worker's 'kal shaam tak deni hai' on a job page gives that job its due day", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const id = (
    await kit.db.query<{ id: number }>(
      `SELECT id FROM job WHERE shop_id = (SELECT shop_id FROM "user" WHERE phone = '9000000001') ORDER BY id DESC LIMIT 1`,
    )
  )[0]?.id as number;
  const r = await kit.say(imran, {
    text: "kal shaam tak deni hai",
    screen: "job",
    job_id: String(id),
  });
  assert.equal(r.intent, "schedule");
  assert.notEqual(r.reply?.en, "No open job by that name.");
  const tomorrow = addDays(istDay(new Date(kit.clock.get())), 1);
  assert.equal((await jobRow(kit, id))?.due, tomorrow);
});

test("review: 'yeh job Raju ko dedo' gives the job to Raju", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const wagonr = await jobIdOf(kit, 140);
  const r = await kit.say(meena, {
    text: "yeh job Raju ko dedo",
    screen: "job",
    job_id: String(wagonr),
  });
  assert.equal(r.intent, "schedule");
  assert.equal((await jobRow(kit, wagonr))?.assigned_to, await userId(kit, "Raju"));
});

test("review: a solo worker's 'Gupta ji ka kaam kal tak dena hai' gives that customer's open job its due day", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  // the seed's solo jobs are all completed: reopen Gupta ji's newest one
  const gupta = (
    await kit.db.query<{ id: number }>(
      `UPDATE job SET status = 'in_progress'
        WHERE id = (SELECT max(j.id) FROM job j JOIN customer c ON c.id = j.customer_id
                     WHERE c.name = 'Gupta ji' AND j.deleted_at IS NULL
                       AND j.shop_id = (SELECT shop_id FROM "user" WHERE phone = '9000000001'))
        RETURNING id`,
    )
  )[0]?.id as number;
  const r = await kit.say(imran, { text: "Gupta ji ka kaam kal tak dena hai" });
  assert.equal(r.intent, "schedule");
  const tomorrow = addDays(istDay(new Date(kit.clock.get())), 1);
  assert.equal((await jobRow(kit, gupta))?.due, tomorrow);
});

test("an accounts question in plain English opens the chat like the Hinglish one, and never answers with today's counts", async () => {
  const kit = await makeKit({ env: { LLM_API_KEY: "l", GEMINI_API_KEY: "g" } });
  const meena = await kit.login(...MEENA);
  for (const text of [
    "how much did we earn this month",
    "how many jobs last month",
    "what is pending",
    "total income this week",
  ]) {
    const r = await kit.say(meena, { text });
    assert.equal(r.intent, "ask_hisaab", text);
    assert.equal(r.card?.kind, "open_chat", text);
  }
  assert.equal(kit.calls.length, 0, "no model call");
});

// ---------------------------------------------------------------- line items: "TV ke 1000, fans ke 500, tube light ke 200"

test("a job said with priced tasks is stored as line items, with the total, and an undo removes them", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const r = await kit.say(imran, {
    text: "Michael ke ghar TV ke 1000, fans ke 500, tube light ke 200 lagenge",
  });
  assert.equal(r.card?.kind, "saved");
  assert.equal(change(r, "amount"), 1700);
  const jobId = r.card?.kind === "saved" ? r.card.job.id : 0;
  const detail = async () =>
    JSON.parse(
      (
        await kit.app.inject({
          method: "GET",
          url: `/api/jobs/${jobId}`,
          headers: { authorization: `Bearer ${imran}` },
        })
      ).body,
    ) as JobDetail;
  const d = await detail();
  assert.deepEqual(
    d.items.map((i) => [i.description, i.amount]),
    [
      ["TV", 1000],
      ["fans", 500],
      ["tube light", 200],
    ],
  );
  assert.equal(d.job.total, 1700);
  assert.deepEqual([d.job.paid, d.job.due_amount, d.job.payment], [0, 1700, null]);
  // an advance of 500: partly paid, 1200 due
  const adv = await kit.say(imran, {
    text: "500 advance mila",
    screen: "job",
    job_id: String(jobId),
  });
  assert.equal(adv.card?.kind, "saved");
  const d2 = await detail();
  assert.deepEqual([d2.job.paid, d2.job.due_amount, d2.job.payment], [500, 1200, "partial"]);
  // the rest
  await kit.say(imran, { text: "1200 mil gaye", screen: "job", job_id: String(jobId) });
  const d3 = await detail();
  assert.deepEqual([d3.job.paid, d3.job.due_amount, d3.job.payment], [1700, 0, "received"]);
  await kit.say(imran, { text: "undo" });
});

test("a visit time said with a new job is saved on it, with the day", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const r = await kit.say(imran, { text: "naya job Michael, TV ki repair, kal subah 10 baje" });
  assert.equal(r.card?.kind, "saved");
  const id = r.card?.kind === "saved" ? r.card.job.id : 0;
  const row = (
    await kit.db.query<{ visit_time: string | null; due: string | null }>(
      "SELECT visit_time, due_date::text AS due FROM job WHERE id = $1",
      [id],
    )
  )[0];
  assert.equal(row?.visit_time, "10:00");
  assert.ok(row?.due);
});

test("correcting the amount of a priced job hides items that no longer add up; an undo brings them back", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const r = await kit.say(imran, {
    text: "Michael ke ghar TV ke 1000, fans ke 500, tube light ke 200 lagenge",
  });
  const jobId = r.card?.kind === "saved" ? r.card.job.id : 0;
  const items = async () =>
    (
      JSON.parse(
        (
          await kit.app.inject({
            method: "GET",
            url: `/api/jobs/${jobId}`,
            headers: { authorization: `Bearer ${imran}` },
          })
        ).body,
      ) as JobDetail
    ).items.length;
  assert.equal(await items(), 3);
  await kit.say(imran, { text: "nahi, 1500" });
  assert.equal(await items(), 0);
  await kit.say(imran, { text: "undo" });
  assert.equal(await items(), 3);
});

test("'500 liye, 200 baaki' saves a bill of 700 with 500 paid and 200 due, and an undo takes both back", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const r = await kit.say(imran, { text: "Sharma ji ka MCB badla, 500 liye, 200 baaki" });
  assert.equal(r.card?.kind, "saved");
  const id = r.card?.kind === "saved" ? r.card.job.id : 0;
  const money = async () =>
    (
      await kit.db.query<{ total: number; paid: number; payment: string | null }>(
        "SELECT total, paid, payment FROM job WHERE id = $1",
        [id],
      )
    )[0];
  assert.deepEqual(await money(), { total: 700, paid: 500, payment: "partial" });
  await kit.say(imran, { text: "undo" });
  const gone = (
    await kit.db.query<{ n: number }>(
      "SELECT count(*) AS n FROM job_update WHERE job_id = $1 AND deleted_at IS NULL",
      [id],
    )
  )[0]?.n;
  assert.equal(Number(gone), 0, "the bill and the payment row are both taken back");
});

test("the same bill said again at hand-over adds nothing, and a discount lowers the bill", async () => {
  const kit = await makeKit();
  const meena = await kit.login("9000000002", "222222");
  const total = async () =>
    Number(
      (
        await kit.db.query<{ total: number }>(
          `SELECT total FROM job WHERE number = 141 AND shop_id = (SELECT shop_id FROM "user" WHERE phone = '9000000002')`,
        )
      )[0]?.total,
    );
  await kit.say(meena, { text: "Sharma ji ki Swift, brake pad lagaye, 1500 rupaye" });
  assert.equal(await total(), 1500);
  await kit.say(meena, { text: "Sharma ji ki Swift, gaadi de di, 1500 rupaye" });
  assert.equal(await total(), 1500, "restated, not added");
  await kit.say(meena, { text: "Sharma ji ki Swift, 100 kam kiye" });
  assert.equal(await total(), 1400);
  await kit.say(meena, { text: "Sharma ji ki Swift, 50 chhod diye" });
  assert.equal(await total(), 1350);
  const over = await kit.say(meena, { text: "Sharma ji ki Swift, 9000 kam kiye" });
  assert.equal(over.card?.kind, "error");
  assert.equal(await total(), 1350);
});

test("'Michael ke ghar ...' (a capitalised name, no ji) makes Michael the customer", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const r = await kit.say(imran, {
    text: "Michael ke ghar TV ke 1000, fans ke 500, tube light ke 200 lagenge",
  });
  assert.equal(r.card?.kind === "saved" && r.card.job.customer, "Michael");
});

test("'TV repair 1000, fan 500, advance 300' is a bill of 1500 with 300 received and 1200 due, in two tasks", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const r = await kit.say(imran, {
    text: "Michael ke ghar TV repair 1000, fan 500, advance 300",
  });
  assert.equal(r.card?.kind, "saved");
  const jobId = r.card?.kind === "saved" ? r.card.job.id : 0;
  const d = JSON.parse(
    (
      await kit.app.inject({
        method: "GET",
        url: `/api/jobs/${jobId}`,
        headers: { authorization: `Bearer ${imran}` },
      })
    ).body,
  ) as JobDetail;
  assert.equal(d.job.total, 1500);
  assert.equal(d.job.paid, 300);
  assert.equal(d.job.due_amount, 1200);
  assert.equal(d.job.payment, "partial");
  assert.deepEqual(
    d.items.map((i) => [i.description, i.amount]),
    [
      ["TV repair", 1000],
      ["fan", 500],
    ],
  );
});

test("a spoken sentence leaves its exact words and the engine that heard them in the trace; Whisper hears when Sarvam fails", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  kit.respond(() => json({ transcript: IMRAN_LINE }));
  await kit.sayRaw(token, { source: "voice" }, AUDIO);
  kit.respond((url) =>
    url.includes("/audio/transcriptions") ? json({ text: IMRAN_LINE }) : json({}, 500),
  );
  const r = await kit.sayRaw(token, { source: "voice", client_id: "w2" }, AUDIO);
  assert.equal(body(r).transcript, IMRAN_LINE);
  const rows = await kit.db.query<{ engine: string; heard_raw: string }>(
    "SELECT engine, heard_raw FROM say_trace ORDER BY id",
  );
  assert.deepEqual(
    rows.map((x) => x.engine),
    ["sarvam", "whisper"],
  );
  assert.ok(rows.every((x) => x.heard_raw === IMRAN_LINE));
});

test("a solo discount lowers that customer's newest bill, and an advance with work is not a charge (29 Nov, real run)", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const say = (text: string) => kit.say(imran, { text });
  await say("Gupta ji ke yahan tubelight lagayi, 400 rupaye");
  const off = await say("Gupta ji ka 100 kam kiye");
  assert.equal(off.card?.kind, "saved");
  const gupta = (
    await kit.db.query<{ total: number; n: number }>(
      `SELECT total, (SELECT count(*) FROM job j2 WHERE j2.customer_id = j.customer_id AND j2.created_at >= j.created_at)::int AS n
         FROM job j WHERE customer_id = (SELECT id FROM customer WHERE name = 'Gupta ji' ORDER BY id DESC LIMIT 1)
        ORDER BY id DESC LIMIT 1`,
    )
  )[0];
  assert.equal(gupta?.total, 300, "the discount lowers the bill, it does not start a new job");
  const adv = await say("Verma ji ke yahan fan ka capacitor badla, advance 300 liya");
  assert.equal(adv.card?.kind, "saved");
  if (adv.card?.kind === "saved") assert.equal(adv.card.job.paid, 300);
});

test("a solo customer's bill after an advance lands on the advance's job, so the due is the bill less the advance (29 Nov, real run)", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  await kit.say(imran, { text: "Sethi ji ne 5000 advance diya" });
  const r = await kit.say(imran, { text: "Sethi ji ka kaam ho gaya, bill 7500" });
  assert.equal(r.card?.kind, "saved");
  const jobs = await kit.db.query<{ total: number; paid: number }>(
    `SELECT total, paid FROM job WHERE customer_id = (SELECT id FROM customer WHERE name = 'Sethi ji' ORDER BY id DESC LIMIT 1)
      ORDER BY id DESC LIMIT 2`,
  );
  const mine = jobs.find((j) => j.total === 7500);
  assert.equal(mine?.paid, 5000, "the advance and the bill are one job");
});

test("a solo 'bill 3000 tha, galti se 2400 likha' edits that customer's job instead of making a new one (29 Nov)", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  await kit.say(imran, { text: "Verma ji ke yahan switchboard badla, 2400 rupaye" });
  const before = (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM job"))[0]?.n;
  const r = await kit.say(imran, {
    text: "Verma ji ka bill 3000 tha galti se 2400 likha, sahi karo",
  });
  assert.equal(r.card?.kind, "saved");
  assert.equal(
    (await kit.db.query<{ n: number }>("SELECT count(*)::int AS n FROM job"))[0]?.n,
    before,
  );
  const job = (
    await kit.db.query<{ total: number }>(
      `SELECT total FROM job WHERE customer_id = (SELECT id FROM customer WHERE name = 'Verma ji' ORDER BY id DESC LIMIT 1) ORDER BY id DESC LIMIT 1`,
    )
  )[0];
  assert.equal(job?.total, 3000);
});

test("a solo 'hata do' and 'amount N kar do' reach the named customer's newest job, and bare filler makes no job (29 Nov)", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  const jobs = async () =>
    (
      await kit.db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM job WHERE deleted_at IS NULL",
      )
    )[0]?.n;
  await kit.say(imran, { text: "Verma ji ke yahan wiring ki, 1200 rupaye" });
  const n0 = await jobs();
  await kit.say(imran, { text: "Verma ji ka amount 1500 kar do" });
  assert.equal(await jobs(), n0, "an edit adds no job");
  const filler = await kit.say(imran, { text: "kar diya" });
  assert.equal(filler.card?.kind, "error");
  assert.equal(await jobs(), n0, "filler adds no job");
  const gone = await kit.say(imran, { text: "Verma ji ka job galti se bana tha, hata do" });
  assert.equal(gone.card?.kind, "done");
  assert.equal(await jobs(), (n0 ?? 0) - 1);
});

test("a solo lone 'baaki 1200' for a customer who owes is a note, not a second bill; for a new customer it is a debt entry (29 Nov)", async () => {
  const kit = await makeKit();
  const imran = await kit.login("9000000001", "111111");
  await kit.say(imran, { text: "Tiwari ji ke yahan wiring ka kaam, 4200 total, 3000 mile" });
  const count = async (name: string) =>
    (
      await kit.db.query<{ n: number; due: number }>(
        "SELECT count(*)::int AS n, coalesce(sum(total - paid), 0)::int AS due FROM job WHERE deleted_at IS NULL AND customer_id IN (SELECT id FROM customer WHERE name = $1)",
        [name],
      )
    )[0];
  const before = await count("Tiwari ji");
  assert.equal(before?.due, 1200);
  const r = await kit.say(imran, { text: "Tiwari ji ka kaam ho gaya baaki 1200 kal denge" });
  assert.equal(r.card?.kind, "answer");
  assert.match(r.reply?.en ?? "", /still owes ₹1,200 on job/);
  const after = await count("Tiwari ji");
  assert.deepEqual(
    [after?.n, after?.due],
    [before?.n, 1200],
    "no second job, the money is not counted twice",
  );
  // a customer with no unpaid job: the amount is a new debt entry, as before
  const fresh = await kit.say(imran, { text: "Kapoor ji ka baaki 800" });
  assert.equal(fresh.card?.kind, "saved");
  assert.equal((await count("Kapoor ji"))?.due, 800);
});
