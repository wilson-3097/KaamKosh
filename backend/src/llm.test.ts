import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Deps } from "./app.ts";
import { MODEL_COOL_MS } from "./config.ts";
import { backends, chat, unknownInOrder } from "./llm.ts";

// AbortSignal.timeout timers do not keep the process alive; a test waiting on one needs something that does
const keepAlive = setInterval(() => {}, 1000);
after(() => clearInterval(keepAlive));

const BOTH = { LLM_API_KEY: "groq-key", GEMINI_API_KEY: "gemini-key" };
const ALL = { ANTHROPIC_API_KEY: "claude-key", ...BOTH };
type Call = { url: string; init: RequestInit };
const claude = (c: Call) => c.url.startsWith("https://api.anthropic.com/");
const groq = (c: Call) => c.url.startsWith("https://api.groq.com/");
const gemini = (c: Call) => c.url.startsWith("https://generativelanguage.googleapis.com/");
const who = (calls: Call[]) =>
  calls.map((c) => (claude(c) ? "claude" : groq(c) ? "groq" : "gemini"));

/** An app's deps with a clock the test moves and a fetch that answers each call with `answer`. */
function rig(
  answer: (c: Call) => Response | Promise<Response>,
  env: Record<string, string> = BOTH,
) {
  const calls: Call[] = [];
  let at = 0;
  const d: Deps = {
    db: undefined as never,
    now: () => new Date(at),
    env: { ...env }, // what a provider's failure switches off is kept per env object
    fetch: (async (url: string, init: RequestInit) => {
      const c = { url: String(url), init };
      calls.push(c);
      return answer(c);
    }) as typeof fetch,
  };
  return { d, calls, advance: (ms: number) => (at += ms) };
}
// Groq and Gemini answer in OpenAI's shape, Claude in its own (a thinking block, then the text).
const says = (v: unknown, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(v) } }] }), {
    status,
  });
const claudeSays = (v: unknown, status = 200) =>
  new Response(
    JSON.stringify({
      type: "message",
      content: [
        { type: "thinking", thinking: "" },
        { type: "text", text: typeof v === "string" ? v : JSON.stringify(v) },
      ],
    }),
    { status },
  );
/** Every provider says `{ n }`, each in its own shape. */
const sayN = (n: number) => (c: Call) => (claude(c) ? claudeSays({ n }) : says({ n }));
const bare = (status: number, headers: Record<string, string> = {}) =>
  new Response("{}", { status, headers });
const job = {
  name: "t",
  schema: { type: "object" },
  system: "sys",
  user: "usr",
  maxTokens: 10,
  check: (j: unknown): number | null =>
    typeof j === "object" && j !== null && "n" in j && typeof j.n === "number" ? j.n : null,
};

test("the providers with a key, each with its defaults", () => {
  assert.deepEqual(backends({}), []);
  assert.deepEqual(backends({ ANTHROPIC_API_KEY: " ", LLM_API_KEY: "  ", GEMINI_API_KEY: "" }), []);
  assert.deepEqual(backends({ ANTHROPIC_API_KEY: "c" }), [
    {
      id: "claude",
      slot: "claude",
      kind: "anthropic",
      key: "c",
      base: "https://api.anthropic.com",
      model: "claude-haiku-5-5",
    },
  ]);
  assert.deepEqual(backends({ LLM_API_KEY: "a" }), [
    {
      id: "groq",
      slot: "groq",
      kind: "openai",
      key: "a",
      base: "https://api.groq.com/openai/v1",
      model: "openai/gpt-oss-20b",
    },
  ]);
  assert.deepEqual(backends({ GEMINI_API_KEY: "g" }), [
    {
      id: "gemini",
      slot: "gemini",
      kind: "openai",
      key: "g",
      base: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-3.5-flash-lite",
    },
  ]);
  const all = backends({
    ANTHROPIC_API_KEY: "c",
    ANTHROPIC_BASE_URL: "https://claude.test/",
    ANTHROPIC_MODEL: "claude-x",
    LLM_API_KEY: "a",
    LLM_BASE_URL: "https://llm.test/v1/",
    LLM_MODEL: "m1",
    GEMINI_API_KEY: "g",
    GEMINI_MODEL: "gemini-x",
  });
  assert.deepEqual(
    all.map((b) => [b.id, b.base, b.model]),
    [
      ["claude", "https://claude.test", "claude-x"],
      ["groq", "https://llm.test/v1", "m1"],
      ["gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-x"],
    ],
  );
});

test("LLM_ORDER picks and orders the providers: the deployed link leaves Claude out", () => {
  const ids = (order?: string) =>
    backends({ ...ALL, ...(order === undefined ? {} : { LLM_ORDER: order }) }).map((b) => b.id);
  assert.deepEqual(ids(), ["claude", "groq", "gemini"], "unset: Claude first, for local runs");
  assert.deepEqual(ids(""), ["claude", "groq", "gemini"]);
  assert.deepEqual(ids("groq,gemini"), ["groq", "gemini"]);
  assert.deepEqual(ids(" Gemini , groq "), ["gemini", "groq"]);
  assert.deepEqual(ids("grok, anthropic"), ["groq", "claude"], "the names people use for them");
  assert.deepEqual(ids("groq,groq"), ["groq"]);
  assert.deepEqual(ids("claude"), ["claude"]);
  const noKey = backends({ LLM_ORDER: "claude,groq", LLM_API_KEY: "a" });
  assert.deepEqual(
    noKey.map((b) => b.id),
    ["groq"],
    "a provider with no key is not there",
  );
  assert.deepEqual(unknownInOrder({ LLM_ORDER: "groq, gemni, claud" }), ["gemni", "claud"]);
  assert.deepEqual(unknownInOrder({ LLM_ORDER: "grok,Claude" }), []);
  assert.deepEqual(unknownInOrder({}), []);
});

test("a Claude Code token is the local Claude; an API key wins over it; the deployed order never uses it", () => {
  const token = { CLAUDE_CODE_OAUTH_TOKEN: "oat", LLM_API_KEY: "g" };
  assert.deepEqual(
    backends(token).map((b) => [b.id, b.kind]),
    [
      ["claude", "claude-code"],
      ["groq", "openai"],
    ],
  );
  assert.deepEqual(
    backends({ ...token, ANTHROPIC_API_KEY: "k" }).map((b) => b.kind),
    ["anthropic", "openai"],
  );
  assert.deepEqual(
    backends({ ...token, LLM_ORDER: "groq,gemini" }).map((b) => b.id),
    ["groq"],
  );
});

test("Groq answers first when Claude has no key: Gemini is never called, and each key goes only to its own provider", async () => {
  const { d, calls } = rig(() => says({ n: 7 }));
  const r = await chat(d, job);
  assert.deepEqual([r.value, r.why, r.via], [7, "ok", "groq"]);
  assert.equal(calls.length, 1);
  const c = calls[0] as Call;
  assert.equal(c.url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal((c.init.headers as Record<string, string>).authorization, "Bearer groq-key");
  assert.doesNotMatch(c.init.body as string, /groq-key|gemini-key/);
  const body = JSON.parse(c.init.body as string);
  assert.deepEqual(
    [body.model, body.temperature, body.max_completion_tokens, body.reasoning_effort],
    ["openai/gpt-oss-20b", 0, 10, "low"],
  );
  assert.deepEqual(body.response_format, {
    type: "json_schema",
    json_schema: { name: "t", strict: true, schema: { type: "object" } },
  });
});

test("Claude is asked first, in its own shape: the schema in the prompt, no sampling settings, no forced tool", async () => {
  const { d, calls } = rig(sayN(7), ALL);
  const r = await chat(d, job);
  assert.deepEqual([r.value, r.why, r.via], [7, "ok", "claude"]);
  assert.equal(calls.length, 1, "Groq and Gemini are not asked");
  const c = calls[0] as Call;
  assert.equal(c.url, "https://api.anthropic.com/v1/messages");
  const h = c.init.headers as Record<string, string>;
  assert.deepEqual(
    [h["x-api-key"], h["anthropic-version"], h.authorization],
    ["claude-key", "2023-06-01", undefined],
  );
  const body = JSON.parse(c.init.body as string);
  assert.deepEqual(body.messages, [{ role: "user", content: "usr" }]);
  assert.equal(body.model, "claude-haiku-5-5");
  assert.equal(body.max_tokens, 20, "twice the job's, for what thinking uses");
  assert.deepEqual(body.output_config, { effort: "low" });
  assert.ok(body.system.startsWith("sys"), "the job's own prompt comes first");
  assert.ok(body.system.includes('{"type":"object"}'), "and then the schema it must fit");
  // the Claude 5 models answer a 400 to each of these (Haiku 5.5: any temperature but 1; Sonnet and Opus 5.5: a forced tool)
  for (const refused of [
    "temperature",
    "top_p",
    "top_k",
    "tools",
    "tool_choice",
    "response_format",
    "reasoning_effort",
  ])
    assert.equal(refused in body, false, refused);
  assert.doesNotMatch(c.init.body as string, /claude-key|groq-key|gemini-key/);
});

test("Claude's JSON is found in its text: bare, fenced or among words; thinking blocks are skipped", async () => {
  const json = JSON.stringify({ n: 3 });
  for (const text of [
    json,
    `\`\`\`json\n${json}\n\`\`\``,
    `Here it is: ${json} Done.`,
    ` \n${json}\n`,
  ]) {
    const { d } = rig(() => claudeSays(text), ALL);
    assert.equal((await chat(d, job)).value, 3, text);
  }
  const split = new Response(
    JSON.stringify({
      content: [
        { type: "text", text: '{"n":' },
        { type: "text", text: "4}" },
      ],
    }),
  );
  assert.equal((await chat(rig(() => split, ALL).d, job)).value, 4, "the text split over blocks");
});

test("Claude gives nothing usable (no text, no JSON, cut off, a wrong shape): Groq is asked, and Claude is not rested", async () => {
  const bad: (() => Response)[] = [
    () => new Response(JSON.stringify({ content: [] })),
    () => new Response(JSON.stringify({ content: [{ type: "thinking", thinking: "" }] })),
    () => new Response(JSON.stringify({ stop_reason: "refusal", content: [] })),
    () => claudeSays("I cannot help with that."),
    () => claudeSays('{"n": 5'),
    () => claudeSays({ n: "five" }),
    () => new Response("not even json"),
  ];
  for (const [i, reply] of bad.entries()) {
    const { d, calls } = rig((c) => (claude(c) ? reply() : says({ n: 8 })), ALL);
    const r = await chat(d, job);
    assert.deepEqual([r.value, r.why, r.via], [8, "ok", "groq"], `case ${i}`);
    calls.length = 0;
    await chat(d, job);
    assert.deepEqual(
      who(calls),
      ["claude", "groq"],
      `case ${i}: it did answer, so it is asked again`,
    );
  }
});

test("Claude's refusals and failures rest it as long as their kind says, and Groq answers meanwhile", async () => {
  const noCredit = () =>
    new Response(
      JSON.stringify({
        type: "error",
        error: {
          type: "invalid_request_error",
          message: "Your credit balance is too low to access the Anthropic API.",
        },
      }),
      { status: 400 },
    );
  const cases: [string, () => Response, number][] = [
    ["a 400 about the credit balance", noCredit, 10 * 60_000],
    ["401", () => bare(401), 10 * 60_000],
    ["403", () => bare(403), 10 * 60_000],
    ["402", () => bare(402), 10 * 60_000],
    ["429 with 20 seconds", () => bare(429, { "retry-after": "20" }), 20_000],
    ["a 400 about anything else", () => bare(400), MODEL_COOL_MS],
    ["500", () => bare(500), MODEL_COOL_MS],
    ["529, overloaded", () => bare(529), MODEL_COOL_MS],
  ];
  for (const [label, reply, rest] of cases) {
    const { d, calls, advance } = rig((c) => (claude(c) ? reply() : says({ n: 6 })), ALL);
    const first = await chat(d, job);
    assert.deepEqual([first.value, first.via], [6, "groq"], label);
    advance(rest - 1_000);
    calls.length = 0;
    await chat(d, job);
    assert.deepEqual(who(calls), ["groq"], `${label}: still resting`);
    advance(2_000);
    calls.length = 0;
    await chat(d, job);
    assert.deepEqual(who(calls), ["claude", "groq"], `${label}: tried again`);
  }
});

test("a 400 about the credit balance means Claude only; the same words from Groq are an ordinary failure", async () => {
  const noCredit = () =>
    new Response(JSON.stringify({ error: { message: "credit balance is too low" } }), {
      status: 400,
    });
  const { d, calls, advance } = rig((c) => (groq(c) ? noCredit() : says({ n: 2 })), BOTH);
  await chat(d, job);
  advance(MODEL_COOL_MS + 1);
  calls.length = 0;
  await chat(d, job);
  assert.equal(calls.filter(groq).length, 1, "rested 15 seconds, not ten minutes");
});

test("the deployed link (LLM_ORDER=groq,gemini) never calls Claude, even with its key set and Groq down", async () => {
  const { d, calls } = rig((c) => (groq(c) ? bare(500) : says({ n: 2 })), {
    ...ALL,
    LLM_ORDER: "groq,gemini",
  });
  const r = await chat(d, job);
  assert.deepEqual([r.value, r.via], [2, "gemini"]);
  assert.deepEqual(who(calls), ["groq", "gemini"]);
});

test("Claude, Groq and Gemini in turn: each failure goes to the next, and rested ones are skipped", async () => {
  const { d, calls } = rig((c) => (gemini(c) ? says({ n: 9 }) : bare(500)), ALL);
  const r = await chat(d, job);
  assert.deepEqual([r.value, r.via], [9, "gemini"]);
  assert.deepEqual(who(calls), ["claude", "groq", "gemini"]);
  calls.length = 0;
  await chat(d, job);
  assert.deepEqual(who(calls), ["gemini"], "the next sentence goes straight to Gemini");
});

test("a rate-limited Groq: Gemini answers, Groq is skipped until its Retry-After, then tried again", async () => {
  const { d, calls, advance } = rig((c) =>
    groq(c) ? bare(429, { "retry-after": "20" }) : says({ n: 1 }),
  );
  const first = await chat(d, job);
  assert.deepEqual([first.value, first.via], [1, "gemini"]);
  assert.deepEqual(calls.map(groq), [true, false]);
  const g = calls[1] as Call;
  assert.equal(g.url, "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
  assert.equal((g.init.headers as Record<string, string>).authorization, "Bearer gemini-key");
  assert.equal(JSON.parse(g.init.body as string).model, "gemini-3.5-flash-lite");

  calls.length = 0;
  await chat(d, job);
  assert.deepEqual(calls.map(groq), [false], "the next sentence goes straight to Gemini");
  advance(19_000);
  calls.length = 0;
  await chat(d, job);
  assert.deepEqual(calls.map(groq), [false], "still within the 20 seconds");
  advance(2_000);
  calls.length = 0;
  await chat(d, job);
  assert.deepEqual(calls.map(groq), [true, false], "tried again after the Retry-After");
});

test("a 429 with no or a wild Retry-After is skipped for 30 s, never less than 5 s nor more than 60 s", async () => {
  for (const [header, skipped] of [
    [null, 30_000],
    ["0", 30_000],
    ["1", 5_000],
    ["3600", 60_000],
  ] as const) {
    const { d, calls, advance } = rig((c) =>
      groq(c) ? bare(429, header ? { "retry-after": header } : {}) : says({ n: 1 }),
    );
    await chat(d, job);
    advance(skipped - 1);
    calls.length = 0;
    await chat(d, job);
    assert.equal(calls.filter(groq).length, 0, `${header}: still skipped`);
    advance(2);
    calls.length = 0;
    await chat(d, job);
    assert.equal(calls.filter(groq).length, 1, `${header}: tried again`);
  }
});

test("a 500, a throw or a timeout on Groq: Gemini answers, and Groq rests for 15 seconds", async () => {
  const modes: [string, (c: Call) => Response | Promise<Response>][] = [
    ["500", (c) => (groq(c) ? bare(500) : says({ n: 2 }))],
    [
      "throw",
      (c) => {
        if (groq(c)) throw new Error("offline");
        return says({ n: 2 });
      },
    ],
    [
      "timeout",
      (c) =>
        groq(c)
          ? new Promise((_, rej) =>
              (c.init.signal as AbortSignal).addEventListener("abort", () =>
                rej((c.init.signal as AbortSignal).reason),
              ),
            )
          : says({ n: 2 }),
    ],
  ];
  for (const [label, answer] of modes) {
    const { d, calls, advance } = rig(answer);
    const r = await chat(d, job, 30);
    assert.deepEqual([r.value, r.via], [2, "gemini"], label);
    calls.length = 0;
    await chat(d, job, 30);
    assert.equal(calls.filter(groq).length, 0, `${label}: skipped`);
    advance(MODEL_COOL_MS + 1);
    calls.length = 0;
    await chat(d, job, 30);
    assert.equal(calls.filter(groq).length, 1, `${label}: tried again`);
  }
});

test("a 401, 402 or 403 on Groq switches it off for ten minutes; Gemini answers meanwhile", async () => {
  for (const status of [401, 402, 403]) {
    const { d, calls, advance } = rig((c) => (groq(c) ? bare(status) : says({ n: 3 })));
    assert.equal((await chat(d, job)).value, 3);
    advance(9 * 60_000 + 59_000);
    calls.length = 0;
    await chat(d, job);
    assert.equal(calls.filter(groq).length, 0, `${status}: still off`);
    advance(2_000);
    calls.length = 0;
    await chat(d, job);
    assert.equal(calls.filter(groq).length, 1, `${status}: tried again`);
  }
});

test("every provider fails: no value, and why says what happened (a refusal outranks a plain failure)", async () => {
  const both = async (a: number, b: number) => {
    const { d } = rig((c) => bare(groq(c) ? a : b));
    const r = await chat(d, job);
    return [r.value, r.why, r.via];
  };
  assert.deepEqual(await both(500, 503), [null, "failed", null]);
  assert.deepEqual(await both(429, 500), [null, "failed", null]);
  assert.deepEqual(await both(402, 500), [null, "payment", null]);
  assert.deepEqual(await both(500, 401), [null, "auth", null]);
  const three = rig((c) => bare(claude(c) ? 401 : groq(c) ? 500 : 402), ALL);
  const r = await chat(three.d, job);
  assert.deepEqual(
    [r.value, r.why, three.calls.length],
    [null, "payment", 3],
    "the last refusal says",
  );
});

test("output that fails the check is refused on one provider and the next is asked; all refusing is ok, not failed", async () => {
  const one = rig((c) => (groq(c) ? says({ n: "not a number" }) : says({ n: 9 })));
  const r = await chat(one.d, job);
  assert.deepEqual([r.value, r.why, r.via], [9, "ok", "gemini"]);
  assert.equal(one.calls.length, 2);

  const none = rig(() => says({ wrong: true }));
  const refused = await chat(none.d, job);
  assert.deepEqual([refused.value, refused.why], [null, "ok"]);
  assert.equal(none.calls.length, 2, "a refusal is no reason to rest a provider");
  await chat(none.d, job);
  assert.equal(none.calls.length, 4);

  const notJson = await chat(rig(() => new Response("{}")).d, job);
  assert.deepEqual([notJson.value, notJson.why], [null, "ok"]);
});

test("only one provider has a key: it is the only one asked; with none, nothing is called", async () => {
  const g = rig(() => says({ n: 4 }), { GEMINI_API_KEY: "gemini-key" });
  assert.deepEqual([(await chat(g.d, job)).via, g.calls.length], ["gemini", 1]);
  const c = rig(sayN(4), { ANTHROPIC_API_KEY: "claude-key" });
  assert.deepEqual([(await chat(c.d, job)).via, c.calls.length], ["claude", 1]);
  const none = rig(() => says({ n: 4 }), {});
  const r = await chat(none.d, job);
  assert.deepEqual([r.value, r.why, none.calls.length], [null, "failed", 0]);
  const why = async (status: number) =>
    (await chat(rig(() => bare(status), { ANTHROPIC_API_KEY: "claude-key" }).d, job)).why;
  assert.deepEqual([await why(401), await why(402), await why(500)], ["auth", "payment", "failed"]);
});

test("a hung Groq is cut at the timeout and Gemini still gets its turn", async () => {
  const { d, calls } = rig((c) =>
    groq(c)
      ? new Promise((_, rej) =>
          (c.init.signal as AbortSignal).addEventListener("abort", () =>
            rej((c.init.signal as AbortSignal).reason),
          ),
        )
      : says({ n: 5 }),
  );
  const t0 = performance.now();
  const r = await chat(d, job, 40);
  assert.equal(r.value, 5);
  assert.ok(performance.now() - t0 < 1000);
  assert.equal(calls.length, 2);
});

// R1 #10a (28 Nov review): a provider whose model was retired answers 404 on every call, and rested only 15 s, so
// every fourth sentence or so spent 4 of its 6 seconds on it.
test("a 404 (a retired model) switches the provider off for ten minutes, as a refusal does; Gemini answers meanwhile", async () => {
  for (const status of [404, 410]) {
    const { d, calls, advance } = rig((c) => (groq(c) ? bare(status) : says({ n: 3 })));
    assert.equal((await chat(d, job)).value, 3);
    advance(9 * 60_000 + 59_000);
    calls.length = 0;
    await chat(d, job);
    assert.equal(calls.filter(groq).length, 0, `${status}: still off`);
    advance(2_000);
    calls.length = 0;
    await chat(d, job);
    assert.equal(calls.filter(groq).length, 1, `${status}: tried again`);
  }
  // what is not about the provider stays a short rest: a 500 or a 400
  for (const status of [400, 500]) {
    const { d, calls, advance } = rig((c) => (groq(c) ? bare(status) : says({ n: 3 })));
    await chat(d, job);
    advance(MODEL_COOL_MS + 1_000);
    calls.length = 0;
    await chat(d, job);
    assert.equal(calls.filter(groq).length, 1, `${status}: tried again after 15 s`);
  }
});

// R1 #10b: from the first "{" to the last "}" takes in any braces the model wrote around its JSON.
test("Claude's JSON is the first object that parses, not everything between the first brace and the last", async () => {
  const json = JSON.stringify({ n: 5 });
  for (const text of [
    `Note {sic}: ${json}`,
    `${json}\nIf {x} is unclear, ask.`,
    `{not json} then ${json} and {more words}`,
    `\`\`\`json\n${json}\n\`\`\`\nUsed {braces} too.`,
  ]) {
    const { d } = rig(() => claudeSays(text), ALL);
    assert.equal((await chat(d, job)).value, 5, text);
  }
  const braces = JSON.stringify({ n: 6, s: "a } and { inside a string" });
  assert.equal((await chat(rig(() => claudeSays(`Here: ${braces} ok`), ALL).d, job)).value, 6);
});

test("a comma list of keys: each key is tried in turn, and a rate-limited one is skipped on its own", async () => {
  const env = { LLM_API_KEY: "k1, k2", LLM_ORDER: "groq" };
  const seen: string[] = [];
  const deps = {
    env,
    now: () => new Date("2026-11-30T06:30:00Z"),
    fetch: (async (_url: string, init?: RequestInit) => {
      const auth = String((init?.headers as Record<string, string>)?.authorization ?? "");
      seen.push(auth);
      return auth.endsWith("k1")
        ? new Response("{}", { status: 429, headers: { "retry-after": "600" } })
        : new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), {
            status: 200,
          });
    }) as unknown as typeof fetch,
  } as unknown as Parameters<typeof chat>[0];
  assert.deepEqual(
    backends(env).map((b) => b.slot),
    ["groq", "groq#2"],
  );
  const job = {
    name: "t",
    system: "s",
    user: "u",
    schema: { type: "object" },
    maxTokens: 10,
    check: (v: unknown) => v as { ok: boolean },
  } as unknown as Parameters<typeof chat>[1];
  const a = await chat(deps, job);
  assert.deepEqual(a.value, { ok: true });
  assert.deepEqual(seen, ["Bearer k1", "Bearer k2"]);
  // the limited key stays off: the next call goes straight to the second key
  await chat(deps, job);
  assert.deepEqual(seen, ["Bearer k1", "Bearer k2", "Bearer k2"]);
});
