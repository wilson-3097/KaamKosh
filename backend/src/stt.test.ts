import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Deps } from "./app.ts";
import { STT_URL } from "./config.ts";
import { sttKeyed, transcribe } from "./stt.ts";
import { isOff } from "./switches.ts";

// AbortSignal.timeout timers do not keep the process alive; a test waiting on one needs something that does
const keepAlive = setInterval(() => {}, 1000);
after(() => clearInterval(keepAlive));

const audio = { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" };
type Call = { url: string; init: RequestInit };

function deps(
  answer: (call: Call) => Response | Promise<Response>,
  env: Record<string, string> = { SARVAM_API_KEY: "test-key" },
) {
  const calls: Call[] = [];
  const d: Deps = {
    db: undefined as never,
    now: () => new Date(),
    env,
    fetch: (async (url: string, init: RequestInit) => {
      const call = { url: String(url), init };
      calls.push(call);
      return answer(call);
    }) as typeof fetch,
  };
  return { d, calls };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

test("a transcript comes back as text, with the key in the header and the settings in the form", async () => {
  const { d, calls } = deps(() => json({ transcript: "  शर्मा जी की Swift  " }));
  const r = await transcribe(audio, ["Sharma ji", "Swift"], d);
  assert.deepEqual(r.ok && r.text, "शर्मा जी की Swift");
  assert.ok(r.ms > 0);
  assert.equal((calls[0] as Call).url, STT_URL);
  assert.equal(
    ((calls[0] as Call).init.headers as Record<string, string>)["api-subscription-key"],
    "test-key",
  );
  const form = (calls[0] as Call).init.body as FormData;
  assert.equal(form.get("model"), "saaras:v4");
  assert.equal(form.get("mode"), "codemix");
  assert.equal(form.get("language_code"), "unknown");
  assert.equal(JSON.parse(form.get("keyterms") as string).length, 2);
  assert.ok(form.get("file") instanceof Blob);
});

test("the language Sarvam heard comes back, so the reply can be in it", async () => {
  const hi = await transcribe(
    audio,
    [],
    deps(() => json({ transcript: "x", language_code: "hi-IN" })).d,
  );
  assert.equal(hi.ok && hi.lang, "hi");
  const odd = await transcribe(
    audio,
    [],
    deps(() => json({ transcript: "x", language_code: "xx-YY" })).d,
  );
  assert.equal(odd.ok && odd.lang, undefined);
});

test("at most 50 key terms, without duplicates", async () => {
  const { d, calls } = deps(() => json({ transcript: "x" }));
  await transcribe(
    audio,
    Array.from({ length: 80 }, (_, i) => `name${i % 70}`),
    d,
  );
  assert.equal(
    JSON.parse(((calls[0] as Call).init.body as FormData).get("keyterms") as string).length,
    50,
  );
});

test("errors are named: 429, 402, 403, 500", async () => {
  for (const [status, why] of [
    [429, "rate_limit"],
    [402, "payment"],
    [403, "auth"],
    [500, "failed"],
  ] as const) {
    const { d } = deps(() => json({}, status));
    const r = await transcribe(audio, [], d);
    assert.deepEqual([r.ok, !r.ok && r.why], [false, why], String(status));
  }
});

test("a call that never answers is a timeout", async () => {
  const { d } = deps(
    ({ init }) =>
      new Promise((_, reject) =>
        (init.signal as AbortSignal).addEventListener("abort", () =>
          reject((init.signal as AbortSignal).reason),
        ),
      ),
  );
  const r = await transcribe(audio, [], d, 20);
  assert.deepEqual([r.ok, !r.ok && r.why], [false, "timeout"]);
});

test("a throwing fetch, a body that is not JSON, and a missing transcript are failures", async () => {
  const throwing: Deps = {
    ...deps(() => json({})).d,
    fetch: (async () => {
      throw new Error("offline");
    }) as typeof fetch,
  };
  assert.equal(((await transcribe(audio, [], throwing)) as { why: string }).why, "failed");
  assert.equal(
    ((await transcribe(audio, [], deps(() => new Response("<html>")).d)) as { why: string }).why,
    "failed",
  );
  assert.equal(
    ((await transcribe(audio, [], deps(() => json({ other: 1 })).d)) as { why: string }).why,
    "failed",
  );
});

test("an empty transcript is ok with empty text", async () => {
  const r = await transcribe(audio, [], deps(() => json({ transcript: "" })).d);
  assert.deepEqual(r.ok && r.text, "");
});

test("a 422 on the key terms is retried once without them", async () => {
  let n = 0;
  const { d, calls } = deps(() => (++n === 1 ? json({}, 422) : json({ transcript: "ok" })));
  const r = await transcribe(audio, ["Sharma ji"], d);
  assert.equal(r.ok && r.text, "ok");
  assert.equal(calls.length, 2);
  assert.equal(((calls[1] as Call).init.body as FormData).get("keyterms"), null);
});

test("the key never shows in a result", async () => {
  const { d } = deps(() => json({}, 500));
  assert.doesNotMatch(JSON.stringify(await transcribe(audio, [], d)), /test-key/);
});

test("with no key it does not call out", async () => {
  const { d, calls } = deps(() => json({ transcript: "x" }), {});
  const r = await transcribe(audio, [], d);
  assert.equal(r.ok, false);
  assert.equal(calls.length, 0);
});

// R1 #8 (28 Nov review): a heard sentence over 300 code points was cut at 300, anywhere. "do hazaar paanch sau" cut
// after "paanch" read as ₹2,005. The cut falls between words, and a number that touches it goes whole.
test("a transcript over 300 code points is cut between words, and never inside a number", async () => {
  const heard = async (text: string) => {
    const { d } = deps(() => json({ transcript: text }));
    const r = await transcribe(audio, [], d);
    assert.ok(r.ok);
    return r.ok ? r.text : "";
  };
  const pre = "ok ".repeat(94); // 282 characters
  const ok94 = pre.trim();
  // the cut falls inside "sau": the word's start goes, and the number before it is half of one
  assert.equal(await heard(`${pre}do hazaar paanch sau rupaye liye`), ok94);
  // the cut falls on the space after "paanch"
  assert.equal(await heard(`${pre} do hazaar paanch sau rupaye liye`), ok94);
  // a number that does not touch the cut is kept
  const mid = `${"ok ".repeat(20)}do hazaar paanch sau ${"ok ".repeat(80)}`.trim();
  assert.ok(mid.length > 300);
  const cut = await heard(mid);
  assert.ok(cut.length <= 300);
  assert.ok(cut.includes("do hazaar paanch sau"));
  // a short one is unchanged, and a Devanagari one is counted in code points
  assert.equal(await heard("do hazaar paanch sau rupaye liye"), "do hazaar paanch sau rupaye liye");
  assert.ok(Array.from(await heard("अ ".repeat(200))).length <= 300);
});

// ---------------------------------------------------------------- Phase 6: Groq's Whisper as the backup

const BOTH = { SARVAM_API_KEY: "s", LLM_API_KEY: "g" };
const whisperJson = (text: string, noSpeech = 0.01) =>
  json({ text, segments: [{ no_speech_prob: noSpeech }] });

test("Sarvam failing, Whisper hears the audio, with the shop's names as its prompt", async () => {
  const { d, calls } = deps(
    (c) => (c.url === STT_URL ? json({}, 500) : whisperJson("शर्मा जी की Swift")),
    { ...BOTH },
  );
  const r = await transcribe(audio, ["Sharma ji", "Swift"], d);
  assert.ok(r.ok && r.engine === "whisper" && r.text === "शर्मा जी की Swift");
  assert.equal(calls.length, 2);
  assert.match((calls[1] as Call).url, /\/audio\/transcriptions$/);
  const form = (calls[1] as Call).init.body as FormData;
  assert.equal(form.get("language"), "hi");
  assert.equal(form.get("prompt"), "Sharma ji, Swift");
});

test("after Sarvam fails and Whisper hears, the next sentence goes to Whisper at once", async () => {
  const { d, calls } = deps((c) => (c.url === STT_URL ? json({}, 500) : whisperJson("haan")), {
    ...BOTH,
  });
  await transcribe(audio, [], d);
  const r = await transcribe(audio, [], d);
  assert.ok(r.ok && r.engine === "whisper");
  assert.equal(calls.filter((c) => c.url === STT_URL).length, 1);
});

test("with no Sarvam key, Whisper alone hears; with neither key nothing is called", async () => {
  const only = deps(() => whisperJson("brake pad badla"), { LLM_API_KEY: "g" });
  const r = await transcribe(audio, [], only.d);
  assert.ok(r.ok && r.engine === "whisper");
  const none = deps(() => json({}), {});
  assert.deepEqual(await transcribe(audio, [], none.d), {
    ok: false,
    why: "auth",
    engine: "sarvam",
    ms: 1,
    attempts: [],
  });
  assert.equal(none.calls.length, 0);
});

test("a line Whisper makes up on silence, or a clip it judges silent, is no speech", async () => {
  for (const said of [
    "Thank you for watching.",
    "धन्यवाद",
    "Subtitles by the Amara.org community",
  ]) {
    const { d } = deps(() => whisperJson(said), { LLM_API_KEY: "g" });
    const r = await transcribe(audio, [], d);
    assert.ok(r.ok && r.text === "" && r.raw === "", said);
  }
  const quiet = deps(() => whisperJson("kuch bhi", 0.9), { LLM_API_KEY: "g" });
  const q = await transcribe(audio, [], quiet.d);
  assert.ok(q.ok && q.text === "");
  const real = deps(() => whisperJson("Thank you, Sharma ji ki Swift ka kaam hua"), {
    LLM_API_KEY: "g",
  });
  const ok = await transcribe(audio, [], real.d);
  assert.ok(ok.ok && ok.text.startsWith("Thank you"));
});

test("a recording too short to hold speech is empty, with no call; both engines failing keeps the first failure", async () => {
  const short = deps(() => json({ transcript: "x" }), BOTH);
  const r = await transcribe({ ...audio, bytes: new Uint8Array(100) }, [], short.d);
  assert.ok(r.ok && r.text === "");
  assert.equal(short.calls.length, 0);
  const down = deps(() => json({}, 429), BOTH);
  const f = await transcribe(audio, [], down.d);
  assert.deepEqual(f.ok, false);
  assert.ok(!f.ok && f.why === "rate_limit" && f.engine === "sarvam");
});

test("Whisper is not called on another model host, which has no such model", async () => {
  const { d, calls } = deps(() => json({}, 500), {
    LLM_API_KEY: "g",
    LLM_BASE_URL: "https://example.test/v1",
  });
  const r = await transcribe(audio, [], d);
  assert.equal(r.ok, false);
  assert.equal(calls.length, 0);
});

test("the spoken language asked for goes to Sarvam as its code, and to Whisper as two letters", async () => {
  const { d, calls } = deps((c) => (c.url === STT_URL ? json({}, 500) : whisperJson("வணக்கம்")), {
    ...BOTH,
  });
  await transcribe({ ...audio, lang: "ta" }, [], d);
  assert.equal(((calls[0] as Call).init.body as FormData).get("language_code"), "ta-IN");
  assert.equal(((calls[1] as Call).init.body as FormData).get("language"), "ta");
});

test("a short clip heard in another script (Gujarati for 'Undo.') is asked once more, in Hindi", async () => {
  const asked: unknown[] = [];
  const { d, calls } = deps((call) => {
    asked.push((call.init.body as FormData).get("language_code"));
    return asked.length === 1
      ? json({ transcript: "આંદુ.", language_code: "gu-IN" })
      : json({ transcript: "अंदु", language_code: "hi-IN" });
  });
  const r = await transcribe(audio, [], d);
  assert.deepEqual(asked, ["unknown", "hi-IN"]);
  assert.equal(calls.length, 2);
  assert.deepEqual(r.ok && [r.text, r.lang], ["अंदु", "hi"]);
});

test("a clip with a language asked for, or heard in one of the five scripts, is not asked twice", async () => {
  const one = deps(() => json({ transcript: "Undo." }));
  await transcribe(audio, [], one.d);
  assert.equal(one.calls.length, 1);
  const set = deps(() => json({ transcript: "આંદુ." }));
  await transcribe({ ...audio, lang: "en" }, [], set.d);
  assert.equal(set.calls.length, 1);
});

// ---------------------------------------------------------------- ElevenLabs (Scribe), first by default

const ELEVEN = "https://api.elevenlabs.io/v1/speech-to-text";
// Pinned to ElevenLabs first: those tests are about it hearing and Sarvam backing it up. The default order has its own test.
const KEYS = {
  SARVAM_API_KEY: "s-key",
  ELEVENLABS_API_KEY: "e-key",
  STT_PROVIDER_ORDER: "elevenlabs,sarvam",
};

test("ElevenLabs hears first by default: its key, model, language and key terms in the form", async () => {
  const { d, calls } = deps(() => json({ text: " ಐನೂರು ರೂಪಾಯಿ ", language_code: "kan" }), KEYS);
  const r = await transcribe({ ...audio, lang: "kn" }, ["Sharma ji", "a [b]"], d);
  assert.ok(r.ok);
  assert.equal(r.engine, "elevenlabs");
  assert.equal(r.text, "ಐನೂರು ರೂಪಾಯಿ");
  assert.equal(r.lang, "kn"); // ISO 639-3 "kan" is our "kn"
  assert.equal(calls.length, 1);
  assert.equal((calls[0] as Call).url, ELEVEN);
  assert.equal(((calls[0] as Call).init.headers as Record<string, string>)["xi-api-key"], "e-key");
  const form = (calls[0] as Call).init.body as FormData;
  assert.equal(form.get("model_id"), "scribe_v2");
  assert.equal(form.get("language_code"), "kn");
  assert.deepEqual(form.getAll("keyterms"), ["Sharma ji"]); // "[" is refused by Scribe, so left out
});

test("ElevenLabs refuses or times out: Sarvam hears, and ElevenLabs is skipped for a while", async () => {
  for (const [status, why] of [
    [402, "payment"],
    [429, "rate_limit"],
    [500, "failed"],
  ] as const) {
    const { d, calls } = deps(
      (c) => (c.url === ELEVEN ? json({}, status) : json({ transcript: "paanch sau" })),
      { ...KEYS },
    );
    const r = await transcribe(audio, [], d);
    assert.equal(r.ok && r.engine, "sarvam", why);
    assert.equal(calls.length, 2);
    const again = await transcribe(audio, [], d);
    assert.equal(again.ok && again.engine, "sarvam");
    assert.equal(calls.length, 3, "ElevenLabs is not asked again at once");
  }
});

test("STT_PROVIDER_ORDER=sarvam puts Sarvam first, ElevenLabs as its backup", async () => {
  const { d, calls } = deps(
    (c) =>
      c.url === STT_URL ? json({}, 503) : json({ text: "five hundred", language_code: "eng" }),
    { ...KEYS, STT_PROVIDER_ORDER: "sarvam,elevenlabs" },
  );
  const r = await transcribe(audio, [], d);
  assert.equal(r.ok && r.engine, "elevenlabs");
  assert.equal(r.ok && r.lang, "en");
  assert.deepEqual(
    calls.map((c) => c.url),
    [STT_URL, ELEVEN],
  );
});

test("no Sarvam key: ElevenLabs alone; both fail: the first failure is the answer", async () => {
  const one = deps(() => json({ text: "x" }), { ELEVENLABS_API_KEY: "e" });
  assert.equal((await transcribe(audio, [], one.d)).engine, "elevenlabs");
  const none = deps(() => json({}, 429), { ...KEYS });
  const r = await transcribe(audio, [], none.d);
  assert.ok(!r.ok);
  assert.equal(r.engine, "elevenlabs");
  assert.equal(r.why, "rate_limit");
});

// ---------------------------------------------------------------- the total budget

const hang = (c: Call) =>
  new Promise<Response>((_, reject) =>
    (c.init.signal as AbortSignal).addEventListener("abort", () =>
      reject((c.init.signal as AbortSignal).reason),
    ),
  );

test("two hanging engines end inside the total budget, with their attempts listed", async () => {
  const { d, calls } = deps(hang, { ...KEYS });
  const t0 = performance.now();
  const r = await transcribe(audio, [], d, 400, 300);
  const took = performance.now() - t0;
  assert.ok(took < 500, `took ${took} ms`);
  assert.ok(!r.ok && r.why === "timeout");
  // the first used the whole budget (it is less than its own timeout), so the second never started
  assert.equal(calls.length, 1);
  assert.deepEqual(
    r.attempts.map((a) => [a.engine, a.why]),
    [["elevenlabs", "timeout"]],
  );
  const split = deps(hang, { ...KEYS });
  const t1 = performance.now();
  const r2 = await transcribe(audio, [], split.d, 150, 300);
  assert.ok(performance.now() - t1 < 500);
  assert.deepEqual(
    r2.attempts.map((a) => [a.engine, a.why]),
    [
      ["elevenlabs", "timeout"],
      ["sarvam", "timeout"],
    ],
  );
  assert.ok(r2.attempts.every((a) => a.ms > 0));
});

test("every engine failing plainly is not cooled: the mic stays on and the user can retry", async () => {
  const both = deps(() => json({}, 500), { ...KEYS });
  const r = await transcribe(audio, [], both.d);
  assert.ok(!r.ok);
  assert.equal(both.calls.length, 2);
  await transcribe(audio, [], both.d);
  assert.equal(both.calls.length, 4, "both are asked again at once");
  assert.ok(sttKeyed(both.d.env, "sarvam") && !isOff(both.d, "sarvam"));
  assert.ok(!isOff(both.d, "elevenlabs"));
  const lone = deps(() => json({}, 500), { SARVAM_API_KEY: "s" });
  await transcribe(audio, [], lone.d);
  await transcribe(audio, [], lone.d);
  assert.equal(lone.calls.length, 2);
});

test("all failing with a rate limit cools the limited ones but keeps the last one on", async () => {
  const both = deps(() => json({}, 429), { ...KEYS });
  const r = await transcribe(audio, [], both.d);
  assert.ok(!r.ok);
  assert.equal(r.attempts.length, 2);
  assert.ok(isOff(both.d, "elevenlabs"), "the first one tried is cooled");
  assert.ok(!isOff(both.d, "sarvam"), "the last one tried stays on, so speech stays on");
  await transcribe(audio, [], both.d);
  assert.equal(both.calls.length, 3, "only the one still on is asked");
});

test("a timed-out engine is cooled even when no later engine heard", async () => {
  const { d, calls } = deps((c) => (c.url === STT_URL ? json({}, 500) : hang(c)), {
    ...KEYS,
    STT_PROVIDER_ORDER: "elevenlabs,sarvam",
  });
  const r = await transcribe(audio, [], d, 80, 1000);
  assert.deepEqual(
    r.attempts.map((a) => a.why),
    ["timeout", "failed"],
  );
  assert.ok(isOff(d, "elevenlabs"));
  const n = calls.length;
  await transcribe(audio, [], d, 80, 1000);
  assert.equal(calls.length, n + 1, "the slow one is skipped; the last one is asked again");
  assert.ok(!calls.slice(n).some((c) => c.url === ELEVEN));
});

test("a hearing engine is listed as ok", async () => {
  const r = await transcribe(audio, [], deps(() => json({ transcript: "haan" })).d);
  assert.deepEqual(
    r.attempts.map((a) => [a.engine, a.why]),
    [["sarvam", "ok"]],
  );
});
