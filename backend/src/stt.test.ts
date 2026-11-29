import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Deps } from "./app.ts";
import { STT_URL } from "./config.ts";
import { transcribe } from "./stt.ts";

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
