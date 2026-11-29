import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Deps } from "../app.ts";
import { TEAM_CTX } from "./fixtures.ts";
import { understand } from "./model.ts";
import { emptyUnderstood, type ParseCtx, type Understood } from "./types.ts";

// AbortSignal.timeout timers do not keep the process alive; a test waiting on one needs something that does
const keepAlive = setInterval(() => {}, 1000);
after(() => clearInterval(keepAlive));

const ENV = { LLM_API_KEY: "secret-key", LLM_BASE_URL: "https://llm.test/v1/", LLM_MODEL: "m1" };
const extra = { screen: "jobs", role: "technician" as const, today: "2026-11-28", pageEntry: null };
type Call = { url: string; init: RequestInit };

function deps(
  answer: (c: Call) => Response | Promise<Response>,
  env: Record<string, string> = ENV,
) {
  const calls: Call[] = [];
  const d: Deps = {
    db: undefined as never,
    now: () => new Date(),
    env: { ...env }, // a copy: a provider that failed is skipped for a while, per env object (switches.ts)
    fetch: (async (url: string, init: RequestInit) => {
      const c = { url: String(url), init };
      calls.push(c);
      return answer(c);
    }) as typeof fetch,
  };
  return { d, calls };
}
const reply = (content: unknown, status = 200) =>
  new Response(
    JSON.stringify({
      choices: [
        { message: { content: typeof content === "string" ? content : JSON.stringify(content) } },
      ],
    }),
    { status },
  );

const TEXT = "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di";
function good(): Understood {
  const u = emptyUnderstood("update_job");
  u.target = {
    ...u.target,
    named: true,
    ref: "v1",
    customer_said: "Sharma ji",
    vehicle_said: "Swift",
  };
  u.fields = {
    ...u.fields,
    work_done: "naye brake pad laga diye",
    amount: 1500,
    amount_kind: "charged",
    status: "completed",
  };
  return u;
}

test("a valid answer comes back as the Understood", async () => {
  const { d } = deps(() => reply(good()));
  assert.deepEqual((await understand(TEXT, TEAM_CTX, extra, d)).u, good());
});

test("the call: base URL, model, strict schema, low effort, no key in the body", async () => {
  const { d, calls } = deps(() => reply(good()));
  await understand(TEXT, TEAM_CTX, extra, d);
  const c = calls[0] as Call;
  assert.equal(c.url, "https://llm.test/v1/chat/completions");
  assert.equal((c.init.headers as Record<string, string>).authorization, "Bearer secret-key");
  const body = JSON.parse(c.init.body as string);
  assert.equal(body.model, "m1");
  assert.equal(body.temperature, 0);
  assert.equal(body.reasoning_effort, "low");
  assert.equal(body.response_format.type, "json_schema");
  assert.equal(body.response_format.json_schema.strict, true);
  assert.equal(body.response_format.json_schema.schema.additionalProperties, false);
  assert.doesNotMatch(c.init.body as string, /secret-key/);
  assert.equal(
    (c.init.body as string).split("naye brake pad laga diye").length - 1,
    1,
    "the transcript appears once",
  );
});

test("bad output: not JSON, a missing field, an unknown intent, an extra field", async () => {
  const missing = structuredClone(good()) as Record<string, unknown>;
  delete missing.count_type;
  const bad = [
    "not json at all",
    missing,
    { ...good(), intent: "delete_everything" },
    { ...good(), shop_id: 7 },
    { ...good(), fields: { ...good().fields, amount: "1500" } },
  ];
  for (const b of bad) {
    const { d } = deps(() => reply(b));
    assert.equal(
      (await understand(TEXT, TEAM_CTX, extra, d)).u,
      null,
      JSON.stringify(b).slice(0, 60),
    );
  }
});

test("a ref that was not in the list is treated as not found", async () => {
  const u = good();
  u.target.ref = "v777";
  const r = (await understand(TEXT, TEAM_CTX, extra, deps(() => reply(u)).d)).u;
  assert.equal(r?.target.ref, null);
});

test("a ref whose names are not in the transcript becomes an alternative", async () => {
  const u = good();
  u.target.ref = "v3"; // Khan sahab's Splendor: nothing of it was said
  const r = (await understand(TEXT, TEAM_CTX, extra, deps(() => reply(u)).d)).u;
  assert.equal(r?.target.ref, null);
  assert.deepEqual(r?.target.alternatives, ["v3"]);
});

test("failures are null: 429, 500, a timeout, a throw, no 200 body, no key", async () => {
  for (const status of [429, 500])
    assert.equal(
      (await understand(TEXT, TEAM_CTX, extra, deps(() => reply(good(), status)).d)).u,
      null,
    );
  const hang = deps(
    ({ init }) =>
      new Promise((_, rej) =>
        (init.signal as AbortSignal).addEventListener("abort", () =>
          rej((init.signal as AbortSignal).reason),
        ),
      ),
  );
  assert.equal((await understand(TEXT, TEAM_CTX, extra, hang.d, 20)).u, null);
  const thrower: Deps = {
    ...deps(() => reply(good())).d,
    fetch: (async () => {
      throw new Error("offline");
    }) as typeof fetch,
  };
  assert.equal((await understand(TEXT, TEAM_CTX, extra, thrower)).u, null);
  assert.equal((await understand(TEXT, TEAM_CTX, extra, deps(() => new Response("{}")).d)).u, null);
  const none = deps(() => reply(good()), {});
  assert.equal((await understand(TEXT, TEAM_CTX, extra, none.d)).u, null);
  assert.equal(none.calls.length, 0);
});

test("the prompt holds at most 40 entries when the shop has 60", async () => {
  const many: ParseCtx = {
    ...TEAM_CTX,
    entries: Array.from({ length: 60 }, (_, i) => ({
      ...(TEAM_CTX.entries[0] as ParseCtx["entries"][number]),
      ref: `v${i + 1}`,
      customer: `Cust${i}`,
      vehicle: `Veh${i}`,
    })),
  };
  const { d, calls } = deps(() => reply(good()));
  await understand(TEXT, many, extra, d);
  const user = JSON.parse(
    (JSON.parse((calls[0] as Call).init.body as string) as { messages: { content: string }[] })
      .messages[1]?.content ?? "{}",
  );
  assert.equal(user.entries.length, 40);
  assert.equal(user.entries[0].ref, "v1");
});

test("the model's default base URL and model apply when only the key is set", async () => {
  const { d, calls } = deps(() => reply(good()), { LLM_API_KEY: "k" });
  await understand(TEXT, TEAM_CTX, extra, d);
  assert.equal((calls[0] as Call).url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(JSON.parse((calls[0] as Call).init.body as string).model, "openai/gpt-oss-20b");
});

test("how the call went: ok on a 200 whatever its output, payment, auth, else failed", async () => {
  const why = async (r: () => Response) => (await understand(TEXT, TEAM_CTX, extra, deps(r).d)).why;
  assert.equal(await why(() => reply(good())), "ok");
  assert.equal(await why(() => reply("not json")), "ok");
  assert.equal(await why(() => reply(good(), 402)), "payment");
  assert.equal(await why(() => reply(good(), 401)), "auth");
  assert.equal(await why(() => reply(good(), 403)), "auth");
  assert.equal(await why(() => reply(good(), 429)), "failed");
  assert.equal(await why(() => reply(good(), 500)), "failed");
});

const PAIRS = {
  transcript: {
    hi: "शर्मा जी की स्विफ्ट, नए ब्रेक पैड लगा दिए, पंद्रह सौ रुपये, गाड़ी दे दी",
    en: "Sharma ji's Swift: fitted new brake pads, 1,500 rupees, car handed over.",
  },
  complaint: { hi: null, en: null },
  diagnosis: { hi: null, en: null },
  work_done: { hi: "नए ब्रेक पैड लगा दिए", en: "Fitted new brake pads" },
  needs: { hi: null, en: null },
};

test("the pairs come back from the same call, and the schema and prompt ask for them (D1)", async () => {
  const { d, calls } = deps(() => reply({ ...good(), translations: PAIRS }));
  const u = (await understand(TEXT, TEAM_CTX, extra, d)).u;
  assert.deepEqual(u?.translations, {
    transcript: PAIRS.transcript,
    work_done: PAIRS.work_done,
  });
  const body = JSON.parse((calls[0] as Call).init.body as string);
  const schema = body.response_format.json_schema.schema;
  assert.ok(schema.required.includes("translations"));
  assert.deepEqual(schema.properties.translations.required, [
    "transcript",
    "complaint",
    "diagnosis",
    "work_done",
    "needs",
  ]);
  assert.match(body.messages[0].content, /only in Devanagari/);
});

test("a bad side is dropped and the reading is kept: Latin in Hindi, Devanagari in English, too long, not text", async () => {
  const t = {
    ...PAIRS,
    transcript: { hi: "Sharma ji की Swift", en: "शर्मा जी की स्विफ्ट" },
    work_done: { hi: "नए ब्रेक पैड लगा दिए", en: "x".repeat(601) },
    needs: { hi: 7, en: "new pads" },
    diagnosis: { hi: "5 kg का पैड, 220V", en: " " },
  };
  const u = (
    await understand(TEXT, TEAM_CTX, extra, deps(() => reply({ ...good(), translations: t })).d)
  ).u;
  assert.equal(u?.fields.work_done, "naye brake pad laga diye");
  // needs and diagnosis were not said, so their pairs go with them; the units are fine in Hindi
  assert.deepEqual(u?.translations, {
    work_done: { hi: "नए ब्रेक पैड लगा दिए" },
    needs: { en: "new pads" },
    diagnosis: { hi: "5 kg का पैड, 220V" },
  });
  for (const junk of ["no pairs", [1], null]) {
    const r = (
      await understand(
        TEXT,
        TEAM_CTX,
        extra,
        deps(() => reply({ ...good(), translations: junk })).d,
      )
    ).u;
    assert.equal(r?.fields.work_done, "naye brake pad laga diye");
    assert.equal(r?.translations, undefined);
  }
});

test("a ref is kept only when the sentence points at that entry alone (a real model picked Sharma ji's WagonR for 'pichhla kaam')", async () => {
  const pick = async (text: string, ref: string) => {
    const u = good();
    u.target = { ...u.target, ref, customer_said: "Sharma ji", vehicle_said: null };
    const r = (await understand(text, TEAM_CTX, extra, deps(() => reply(u)).d)).u;
    return [r?.target.ref, r?.target.alternatives];
  };
  // his customer name alone fits the Swift and the WagonR: ask, whichever the model picked
  assert.deepEqual(await pick("Sharma ji ka pichhla kaam kya tha?", "v2"), [null, ["v1", "v2"]]);
  assert.deepEqual(await pick("Sharma ji ka pichhla kaam kya tha?", "v1"), [null, ["v1", "v2"]]);
  // the vehicle said makes it one entry: the right pick stays, the wrong one is asked about
  assert.deepEqual(await pick("Sharma ji ki Swift ka pichhla kaam kya tha?", "v1"), ["v1", []]);
  assert.deepEqual(await pick("Sharma ji ki Swift ka pichhla kaam kya tha?", "v2"), [null, ["v1"]]);
  // the plate said does too
  assert.deepEqual(await pick("Sharma ji ki 4321 ka kaam", "v2"), ["v2", []]);
  // a customer with one entry needs no vehicle
  assert.deepEqual(await pick("Khan sahab ke yahan kaam hua", "v3"), ["v3", []]);
});
