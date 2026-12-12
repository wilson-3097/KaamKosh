// POST /api/tts and its provider chain: Sarvam, then ElevenLabs, then a clear 503.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { buildApp, type Deps } from "../app.ts";
import { ttsCaps } from "../mode.ts";
import { closeTestDb, makeKit } from "../testkit.ts";
import { istDay } from "../time.ts";
import {
  ELEVEN_TTS_URL,
  SARVAM_TTS_URL,
  synthesize,
  TTS_HEDGE_MS,
  TTS_TIMEOUT_MS,
  ttsCache,
} from "../tts.ts";

after(closeTestDb);

const MP3 = Buffer.from([0xff, 0xf3, 0xc0, 0xc4, 1, 2, 3]);
const sarvamOk = (_url?: string) =>
  new Response(JSON.stringify({ request_id: "r", audios: [MP3.toString("base64")] }));
const elevenOk = () => new Response(MP3, { headers: { "content-type": "audio/mpeg" } });
const KEYS = { SARVAM_API_KEY: "s-key", ELEVENLABS_API_KEY: "e-key" };
// Pinned to Sarvam first: these tests are about Sarvam answering and ElevenLabs backing it up. The default order has its own test.
const BOTH = { ...KEYS, TTS_PROVIDER_ORDER: "sarvam,elevenlabs" };

function deps(
  env: Record<string, string>,
  answer: (url: string, init: RequestInit) => Response | Promise<Response>,
) {
  const calls: { url: string; init: RequestInit }[] = [];
  const d: Deps = {
    db: undefined as never,
    now: () => new Date(),
    env,
    fetch: (async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), init });
      return answer(String(url), init);
    }) as typeof fetch,
  };
  return { d, calls };
}

test("Sarvam answers: its decoded audio, with the key in the header and the language mapped", async () => {
  const { d, calls } = deps(BOTH, sarvamOk);
  const r = await synthesize("हाँ, बोलिए", "hi", d);
  assert.ok(!("error" in r));
  assert.equal(r.provider, "sarvam");
  assert.equal(r.type, "audio/mpeg");
  assert.deepEqual(Buffer.from(r.bytes), MP3);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, SARVAM_TTS_URL);
  assert.equal(
    ((calls[0] as { init: RequestInit }).init.headers as Record<string, string>)[
      "api-subscription-key"
    ],
    "s-key",
  );
  const sent = JSON.parse(String(calls[0]?.init.body));
  assert.equal(sent.language_code, "hi-IN");
  assert.equal(sent.model, "bulbul:v3");
  assert.equal(sent.text, "हाँ, बोलिए");
});

test("each of the five languages maps to Sarvam's code", async () => {
  for (const [lang, code] of [
    ["en", "en-IN"],
    ["hi", "hi-IN"],
    ["kn", "kn-IN"],
    ["bn", "bn-IN"],
    ["ta", "ta-IN"],
  ] as const) {
    const { d, calls } = deps(BOTH, sarvamOk);
    await synthesize("x", lang, d);
    assert.equal(JSON.parse(String(calls[0]?.init.body)).language_code, code);
  }
});

test("no Sarvam key: ElevenLabs answers, with its key and the default voice", async () => {
  const { d, calls } = deps({ ELEVENLABS_API_KEY: "e-key" }, elevenOk);
  const r = await synthesize("Yes, go ahead", "en", d);
  assert.ok(!("error" in r));
  assert.equal(r.provider, "elevenlabs");
  assert.deepEqual(Buffer.from(r.bytes), MP3);
  assert.equal(calls.length, 1);
  assert.ok(calls[0]?.url.startsWith(`${ELEVEN_TTS_URL}/0muxiGNHAVvmM1qWRtyV?`));
  assert.equal(
    ((calls[0] as { init: RequestInit }).init.headers as Record<string, string>)["xi-api-key"],
    "e-key",
  );
  assert.equal(JSON.parse(String(calls[0]?.init.body)).model_id, "eleven_flash_v2_5");
});

test("TTS_PROVIDER_ORDER puts ElevenLabs first, with Sarvam as its backup", async () => {
  const { d, calls } = deps({ ...BOTH, TTS_PROVIDER_ORDER: "elevenlabs" }, (url) =>
    url === SARVAM_TTS_URL ? sarvamOk() : new Response("{}", { status: 401 }),
  );
  const r = await synthesize("x", "hi", d);
  assert.equal(!("error" in r) && r.provider, "sarvam");
  assert.ok(calls[0]?.url.startsWith(ELEVEN_TTS_URL));
  assert.equal(calls[1]?.url, SARVAM_TTS_URL);
});

test("ElevenLabs is skipped for Kannada and Bengali, which its models do not speak", async () => {
  const only = deps({ ELEVENLABS_API_KEY: "e" }, elevenOk);
  assert.deepEqual(await synthesize("x", "kn", only.d), { error: "no_provider" });
  assert.equal(only.calls.length, 0);
  const both = deps(BOTH, () => new Response("{}", { status: 429 }));
  assert.deepEqual(await synthesize("x", "bn", both.d), { error: "failed" });
  assert.equal(both.calls.length, 1);
});

test("ELEVENLABS_VOICE_ID picks the voice", async () => {
  const { d, calls } = deps({ ELEVENLABS_API_KEY: "e", ELEVENLABS_VOICE_ID: "v123" }, elevenOk);
  await synthesize("x", "en", d);
  assert.ok(calls[0]?.url.startsWith(`${ELEVEN_TTS_URL}/v123?`));
});

for (const status of [402, 429, 500, 503]) {
  test(`Sarvam ${status}: ElevenLabs answers`, async () => {
    const { d, calls } = deps(BOTH, (url) =>
      url === SARVAM_TTS_URL ? new Response("{}", { status }) : elevenOk(),
    );
    const r = await synthesize("x", "en", d);
    assert.equal(!("error" in r) && r.provider, "elevenlabs");
    assert.equal(calls.length, 2);
  });
}

test("Sarvam throws (timeout or network) or sends no audio: ElevenLabs answers", async () => {
  const thrown = deps(BOTH, (url) => {
    if (url === SARVAM_TTS_URL) throw Object.assign(new Error("t"), { name: "TimeoutError" });
    return elevenOk();
  });
  const r = await synthesize("x", "en", thrown.d);
  assert.equal(!("error" in r) && r.provider, "elevenlabs");
  const empty = deps(BOTH, (url) =>
    url === SARVAM_TTS_URL ? new Response(JSON.stringify({ audios: [] })) : elevenOk(),
  );
  const r2 = await synthesize("x", "en", empty.d);
  assert.equal(!("error" in r2) && r2.provider, "elevenlabs");
});

test("no key at all: no_provider and no call; both failing: failed", async () => {
  const none = deps({}, sarvamOk);
  assert.deepEqual(await synthesize("x", "en", none.d), { error: "no_provider" });
  assert.equal(none.calls.length, 0);
  const bad = deps(BOTH, () => new Response("{}", { status: 429 }));
  assert.deepEqual(await synthesize("x", "en", bad.d), { error: "failed" });
  assert.equal(bad.calls.length, 2);
});

test("the cache drops its least recently used line past the cap", () => {
  const c = ttsCache(2);
  const a = { bytes: new Uint8Array(1), type: "audio/mpeg", provider: "sarvam" as const };
  c.set("a", a);
  c.set("b", a);
  c.get("a");
  c.set("c", a);
  assert.equal(c.size, 2);
  assert.ok(c.get("a"));
  assert.equal(c.get("b"), undefined);
});

// ---------------------------------------------------------------- the route

const post = (kit: Awaited<ReturnType<typeof makeKit>>, token: string | null, payload: object) =>
  kit.app.inject({
    method: "POST",
    url: "/api/tts",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload,
  });

test("the route needs a session", async () => {
  const kit = await makeKit({ env: BOTH });
  kit.respond(sarvamOk);
  const res = await post(kit, null, { text: "Yes, go ahead", lang: "en" });
  assert.equal(res.statusCode, 401);
  assert.equal(kit.calls.length, 0);
});

test("the route answers audio bytes and the provider; the same line again makes no second call", async () => {
  const kit = await makeKit({ env: BOTH });
  kit.respond(sarvamOk);
  const t = await kit.login("9000000001", "111111");
  const before = kit.calls.length;
  const res = await post(kit, t, { text: "Cancelled. Nothing saved.", lang: "en" });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["content-type"], "audio/mpeg");
  assert.equal(res.headers["x-tts-provider"], "sarvam");
  assert.deepEqual(res.rawPayload, MP3);
  const again = await post(kit, t, { text: " Cancelled. Nothing saved. ", lang: "en" });
  assert.equal(again.statusCode, 200);
  assert.deepEqual(again.rawPayload, MP3);
  assert.equal(kit.calls.length - before, 1);
  // another language is another line
  await post(kit, t, { text: "Cancelled. Nothing saved.", lang: "hi" });
  assert.equal(kit.calls.length - before, 2);
});

test("the route refuses text over 400 characters, an empty text and an unknown language", async () => {
  const kit = await makeKit({ env: BOTH });
  kit.respond(sarvamOk);
  const t = await kit.login("9000000001", "111111");
  const before = kit.calls.length;
  assert.equal((await post(kit, t, { text: "a".repeat(401), lang: "en" })).statusCode, 413);
  assert.equal((await post(kit, t, { text: "a".repeat(400), lang: "en" })).statusCode, 200);
  assert.equal((await post(kit, t, { text: "  ", lang: "en" })).statusCode, 400);
  assert.equal((await post(kit, t, { text: "hi", lang: "fr" })).statusCode, 400);
  assert.equal((await post(kit, t, { text: "hi", lang: "toString" })).statusCode, 400);
  assert.equal((await post(kit, t, { text: 5, lang: "en" })).statusCode, 400);
  assert.equal(kit.calls.length - before, 1);
});

test("the route says tts_unavailable (503) when no provider can speak", async () => {
  const kit = await makeKit({ env: {} });
  const t = await kit.login("9000000001", "111111");
  const res = await post(kit, t, { text: "Yes, go ahead", lang: "en" });
  assert.equal(res.statusCode, 503);
  assert.deepEqual(JSON.parse(res.body), { error: "tts_unavailable" });
});

test("by default ElevenLabs speaks first, and Sarvam alone speaks Kannada", async () => {
  const seen: string[] = [];
  const d = deps(KEYS, (url) => {
    seen.push(url);
    return url.includes("elevenlabs")
      ? new Response(new Uint8Array([0x49, 0x44, 0x33, 1, 2, 3]), { status: 200 })
      : sarvamOk(url);
  });
  const en = await synthesize("Cancelled.", "en", d.d);
  assert.ok(!("error" in en));
  assert.equal(en.provider, "elevenlabs");
  const kn = await synthesize("ರದ್ದಾಯಿತು", "kn", d.d);
  assert.ok(!("error" in kn));
  assert.equal(kn.provider, "sarvam");
});

// ---------------------------------------------------------------- the deadline and the hedge

const ELEVEN_FIRST = { ...KEYS, TTS_PROVIDER_ORDER: "elevenlabs,sarvam" };
/** A fetch that never answers until it is aborted. */
const hang = (_url: string, init: RequestInit) =>
  new Promise<Response>((_, reject) =>
    (init.signal as AbortSignal).addEventListener("abort", () =>
      reject((init.signal as AbortSignal).reason),
    ),
  );

test("a hanging first provider: the backup starts after the hedge delay, wins, and the first is aborted", async () => {
  const signals: AbortSignal[] = [];
  const started: string[] = [];
  const { d, calls } = deps(ELEVEN_FIRST, (url, init) => {
    if (url === SARVAM_TTS_URL) return sarvamOk();
    signals.push(init.signal as AbortSignal);
    return hang(url, init);
  });
  const t0 = performance.now();
  const r = await synthesize("x", "hi", d, 2000, {
    hedgeMs: 40,
    onCall: (p) => started.push(p),
  });
  const took = performance.now() - t0;
  assert.ok(!("error" in r));
  assert.equal(r.provider, "sarvam");
  assert.ok(took >= 35 && took < 500, `took ${took} ms`);
  assert.equal(calls.length, 2);
  assert.deepEqual(started, ["elevenlabs", "sarvam"]);
  assert.equal(signals[0]?.aborted, true, "the loser is aborted");
});

test("a first provider that answers inside the hedge delay is alone: no second call", async () => {
  const { d, calls } = deps(ELEVEN_FIRST, () => elevenOk());
  const r = await synthesize("x", "en", d, 2000, { hedgeMs: 200 });
  assert.equal(!("error" in r) && r.provider, "elevenlabs");
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(calls.length, 1);
});

test("a first provider that fails fast: the backup starts at once, not after the hedge delay", async () => {
  const { d, calls } = deps(ELEVEN_FIRST, (url) =>
    url === SARVAM_TTS_URL ? sarvamOk() : new Response("{}", { status: 500 }),
  );
  const t0 = performance.now();
  const r = await synthesize("x", "en", d, 2000, { hedgeMs: 1500 });
  assert.equal(!("error" in r) && r.provider, "sarvam");
  assert.ok(performance.now() - t0 < 500);
  assert.equal(calls.length, 2);
});

test("a slow winner after the hedge still counts: the first success wins, even the first provider", async () => {
  const { d } = deps(ELEVEN_FIRST, (url) =>
    url === SARVAM_TTS_URL
      ? new Promise<Response>((r) => setTimeout(() => r(sarvamOk()), 200))
      : new Promise<Response>((r) => setTimeout(() => r(elevenOk()), 80)),
  );
  const r = await synthesize("x", "en", d, 2000, { hedgeMs: 20 });
  assert.equal(!("error" in r) && r.provider, "elevenlabs");
});

test("both providers hanging: one deadline for the whole call, then failed", async () => {
  const { d, calls } = deps(ELEVEN_FIRST, hang);
  const t0 = performance.now();
  const r = await synthesize("x", "en", d, 150, { hedgeMs: 40 });
  const took = performance.now() - t0;
  assert.deepEqual(r, { error: "failed" });
  assert.ok(took >= 140 && took < 600, `took ${took} ms`);
  assert.equal(calls.length, 2);
});

test("the default budget is under the app's 6 s wait, with the hedge before it", () => {
  assert.ok(TTS_TIMEOUT_MS === 4500 && TTS_HEDGE_MS === 1500);
});

// ---------------------------------------------------------------- metering and the daily ceilings

const usageOf = async (kit: Awaited<ReturnType<typeof makeKit>>, provider: string) =>
  (
    await kit.db.query<{ count: number }>(
      "SELECT count FROM usage WHERE provider = $1 AND day = $2",
      [provider, istDay(new Date(kit.clock.get()))],
    )
  )[0]?.count ?? 0;

test("every provider call is counted, for all users and for the user; a cached line is not", async () => {
  const kit = await makeKit({ env: BOTH });
  kit.respond(sarvamOk);
  const t = await kit.login("9000000001", "111111");
  await post(kit, t, { text: "one", lang: "en" });
  await post(kit, t, { text: "one", lang: "en" });
  await post(kit, t, { text: "two", lang: "en" });
  assert.equal(await usageOf(kit, "tts_all"), 2);
  const [u] = await kit.db.query<{ id: number }>(
    `SELECT id FROM "user" WHERE phone = '9000000001'`,
  );
  assert.ok(u);
  assert.equal(await usageOf(kit, `tts:u${u?.id}`), 2);
});

test("TTS_DAILY_CEILING: over it the route answers 503 tts_unavailable, no call; a cached line still plays", async () => {
  const kit = await makeKit({ env: { ...BOTH, TTS_DAILY_CEILING: "2" }, seed: "all" });
  kit.respond(sarvamOk);
  const t = await kit.login("9000000001", "111111");
  assert.equal((await post(kit, t, { text: "a", lang: "en" })).statusCode, 200);
  assert.equal((await post(kit, t, { text: "b", lang: "en" })).statusCode, 200);
  const before = kit.calls.length;
  const over = await post(kit, t, { text: "c", lang: "en" });
  assert.equal(over.statusCode, 503);
  assert.deepEqual(JSON.parse(over.body), { error: "tts_unavailable" });
  assert.equal(kit.calls.length, before);
  assert.equal((await post(kit, t, { text: "a", lang: "en" })).statusCode, 200);
  assert.equal(await usageOf(kit, "tts_all"), 2);
  // another user is over the all-users ceiling too
  const t2 = await kit.login("9000000003", "333333");
  assert.equal((await post(kit, t2, { text: "d", lang: "en" })).statusCode, 503);
});

test("TTS_PER_USER_DAY: one user is stopped, another is not", async () => {
  const kit = await makeKit({ env: { ...BOTH, TTS_PER_USER_DAY: "1" }, seed: "all" });
  kit.respond(sarvamOk);
  const t = await kit.login("9000000001", "111111");
  assert.equal((await post(kit, t, { text: "a", lang: "en" })).statusCode, 200);
  const over = await post(kit, t, { text: "b", lang: "en" });
  assert.equal(over.statusCode, 503);
  assert.deepEqual(JSON.parse(over.body), { error: "tts_unavailable" });
  const t2 = await kit.login("9000000003", "333333");
  assert.equal((await post(kit, t2, { text: "b", lang: "en" })).statusCode, 200);
});

test("the defaults are 6000 a day in all and 1500 a user", () => {
  assert.deepEqual(ttsCaps({}), { all: 6000, perUser: 1500 });
  assert.deepEqual(ttsCaps({ TTS_DAILY_CEILING: "9", TTS_PER_USER_DAY: "x" }), {
    all: 9,
    perUser: 1500,
  });
});

test("one tts log line per request, with provider, ms, cached, lang and chars, and never the text", async () => {
  const kit = await makeKit({ env: BOTH });
  const lines: string[] = [];
  const app = buildApp(
    {
      db: kit.db,
      now: () => new Date(kit.clock.get()),
      env: { SIGNUP_OTP_IN_REPLY: "true", ...BOTH },
      fetch: (async () => sarvamOk()) as typeof fetch,
    },
    { logger: true, logStream: { write: (line: string) => lines.push(line) } },
  );
  await app.ready();
  const login = await app.inject({
    method: "POST",
    url: "/api/login",
    payload: { mobile: "9000000001", otp: "111111" },
  });
  const token = (JSON.parse(login.body) as { token: string }).token;
  const secret = "Sharma ji owes four thousand";
  for (let i = 0; i < 2; i++)
    await app.inject({
      method: "POST",
      url: "/api/tts",
      headers: { authorization: `Bearer ${token}` },
      payload: { text: secret, lang: "en" },
    });
  await app.close();
  const tts = lines
    .map((l) => JSON.parse(l) as { tts?: Record<string, unknown> })
    .filter((l) => l.tts)
    .map((l) => l.tts as Record<string, unknown>);
  assert.equal(tts.length, 2);
  assert.deepEqual(Object.keys(tts[0] as object).sort(), [
    "cached",
    "chars",
    "lang",
    "ms",
    "provider",
  ]);
  assert.equal(tts[0]?.provider, "sarvam");
  assert.equal(tts[0]?.cached, false);
  assert.equal(tts[1]?.cached, true);
  assert.equal(tts[0]?.lang, "en");
  assert.equal(tts[0]?.chars, secret.length);
  assert.ok(!lines.join("").includes(secret), "the text is never logged");
});
