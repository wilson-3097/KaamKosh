import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { MAX_AUDIO_BYTES } from "../config.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const IMRAN_LINE =
  "Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.";
const jobCount = async (kit: Kit) =>
  (await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM job"))[0]?.n as number;
const body = (r: { body: unknown }) => r.body as SayResponse;

test("Imran's work line is saved and answered", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "1111");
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
  const token = await kit.login("9000000001", "1111");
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
  const a = await kit.login("9000000001", "1111");
  const b = await kit.login("9000000001", "1111");
  const before = await jobCount(kit);
  await kit.sayRaw(a, { client_id: "dup", text: IMRAN_LINE });
  await kit.sayRaw(b, { client_id: "dup", text: IMRAN_LINE });
  assert.equal((await jobCount(kit)) - before, 2);
});

test("a row with no response is 409 while young, and the request runs once it is old", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "1111");
  const uid = (
    await kit.db.query<{ user_id: number }>("SELECT user_id FROM session WHERE id = $1", [token])
  )[0]?.user_id;
  const put = (secondsOld: number) =>
    kit.db.query(
      `INSERT INTO request_log (session_id, client_id, user_id, created_at) VALUES ($1, 'slow', $2, $3)
       ON CONFLICT (session_id, client_id) DO UPDATE SET created_at = EXCLUDED.created_at`,
      [token, uid, new Date(new Date(kit.clock.get()).getTime() - secondsOld * 1000).toISOString()],
    );
  await put(5);
  const busy = await kit.sayRaw(token, { client_id: "slow", text: IMRAN_LINE });
  assert.deepEqual([busy.status, busy.body], [409, { error: "in_progress" }]);
  await put(16);
  assert.equal((await kit.sayRaw(token, { client_id: "slow", text: IMRAN_LINE })).status, 200);
});

test("a malformed request is a 400", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "1111");
  const audio = { bytes: new Uint8Array([1, 2, 3]), type: "audio/webm", name: "a.webm" };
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

test("text length: 300 Devanagari characters pass, 301 are too large", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "1111");
  assert.equal((await kit.sayRaw(token, { text: "अ".repeat(300) })).status, 200);
  const big = await kit.sayRaw(token, { text: "अ".repeat(301) });
  assert.deepEqual([big.status, big.body], [413, { error: "too_large" }]);
});

test("a JSON body is a 400", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "1111");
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
  const token = await kit.login("9000000001", "1111");
  const bytes = new Uint8Array(1000);
  for (const type of ["audio/webm", "audio/webm;codecs=opus", "audio/mp4", "audio/wav"]) {
    const r = await kit.sayRaw(token, {}, { bytes, type, name: "a.webm" });
    assert.equal(r.status, 200, type);
    assert.equal(body(r).reply?.en, "No microphone here. Type instead.");
    assert.deepEqual(body(r).card, { kind: "error", retry: false });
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
  const token = await kit.login("9000000001", "1111");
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
  const token = await kit.login("9000000001", "1111");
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
  const token = await kit.login("9000000001", "1111");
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
  const token = await kit.login("9000000003", "3333");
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
  const token = await kit.login("9000000001", "1111");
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

test("a failed speech call is reply 22 with Retry, and the same id runs again", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "1111");
  kit.respond(() => json({}, 500));
  const a = await kit.sayRaw(token, { client_id: "same", source: "voice" }, AUDIO);
  assert.equal(body(a).reply?.en, "No network. Retry, or type.");
  assert.deepEqual(body(a).card, { kind: "error", retry: true });
  kit.respond((url) =>
    isSpeech(url) ? json({ transcript: "Sharma ji ke yahan pehle kya kiya tha?" }) : json({}, 500),
  );
  const b = await kit.sayRaw(token, { client_id: "same", source: "voice" }, AUDIO);
  assert.equal(body(b).reply?.en, "2 earlier jobs. The last one is read out.");
});

test("nothing heard is reply 20, and replays", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "1111");
  kit.respond(() => json({ transcript: "" }));
  const a = await kit.sayRaw(token, { client_id: "quiet", source: "voice" }, AUDIO);
  assert.equal(body(a).reply?.en, "Nothing heard. Hold the phone closer.");
  const again = await kit.sayRaw(token, { client_id: "quiet", source: "voice" }, AUDIO);
  assert.deepEqual(again.body, a.body);
  assert.equal(kit.calls.length, 1);
});

test("rubbish from the model: the rules parser saves it", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "1111");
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

test("an amount the model made up is dropped, with reply 4", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "1111");
  const ref = await imranRef(kit);
  kit.respond((url) =>
    isSpeech(url)
      ? json({ transcript: IMRAN_LINE })
      : modelSays({ ...understood({}, { amount: 1800 }), target: { ...understood().target, ref } }),
  );
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.match(body(r).reply?.en ?? "", /Amount not understood\. Say it again\.$/);
  const card = body(r).card;
  assert.equal(card?.kind === "saved" && card.job.total, 0);
});

test("only the speech key: no model call", async () => {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "s" } });
  const token = await kit.login("9000000001", "1111");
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
  const kit = await makeKit({ env: { LLM_API_KEY: "l" } });
  const token = await kit.login("9000000001", "1111");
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
  const token = await kit.login("9000000001", "1111");
  await kit.sayRaw(token, { text: IMRAN_LINE });
  kit.calls.length = 0;
  kit.respond(() => json({ transcript: "hata do" }));
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(body(r).intent, "undo");
  assert.equal(kit.calls.length, 1);
});

test("a 402 from speech is reply 23 with no Retry, and the mic is gone for ten minutes", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "1111");
  kit.respond(() => json({}, 402));
  const r = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(body(r).reply?.en, "No microphone here. Type instead.");
  assert.deepEqual(body(r).card, { kind: "error", retry: false });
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
  const raju = await kit.login("9000000003", "3333");
  const salim = await kit.login("9000000004", "4444");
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
