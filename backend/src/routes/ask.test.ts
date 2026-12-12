import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { AskResponse, ChatMessage, Hisaab, InsightQuery } from "@kaamkosh/shared/types";
import { metrics } from "../insights/metrics.ts";
import { closeTestDb, IST_NOON, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;
const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;
const KEY = { LLM_API_KEY: "llm-test" };

async function askRaw(kit: Kit, token: string, text: string, clientId: string = randomUUID()) {
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/ask",
    headers: { authorization: `Bearer ${token}` },
    payload: { client_id: clientId, text },
  });
  return { status: res.statusCode, body: JSON.parse(res.body) };
}
async function ask(kit: Kit, token: string, text: string, clientId?: string): Promise<AskResponse> {
  const r = await askRaw(kit, token, text, clientId);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body as AskResponse;
}
async function hisaabOf(kit: Kit, token: string): Promise<Hisaab> {
  const res = await kit.app.inject({
    method: "GET",
    url: "/api/hisaab",
    headers: { authorization: `Bearer ${token}` },
  });
  return JSON.parse(res.body) as Hisaab;
}
/** A fingerprint of every table the chat must never change. */
async function untouched(kit: Kit): Promise<string> {
  const parts: string[] = [];
  for (const t of ["shop", '"user"', "customer", "machine", "job", "job_update", "change_log"]) {
    const r = await kit.db.query<{ h: string | null }>(
      `SELECT md5(string_agg(x::text, ',' ORDER BY x::text)) AS h FROM ${t} x`,
    );
    parts.push(`${t}:${r[0]?.h}`);
  }
  return parts.join(" ");
}
const modelSays = (out: unknown) =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] }), {
    status: 200,
  });
const shopOf = async (kit: Kit, kind: string) =>
  (
    (await kit.db.query<{ id: number }>("SELECT id FROM shop WHERE kind = $1", [kind]))[0] as {
      id: number;
    }
  ).id;

test("W18, no key: Imran's two questions answer with Hisaab's numbers, name their period and save nothing", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const h = await hisaabOf(kit, t);
  const before = await untouched(kit);

  const a = await ask(kit, t, "Pichhle mahine kitna kamaya?");
  assert.equal(a.result?.kind, "figures");
  assert.ok(a.result?.kind === "figures");
  assert.equal(a.result.period.label_en, "October");
  assert.equal(a.result.figures[0]?.value, h.earned.last_month);
  const oct = await metrics(kit.db, await shopOf(kit, "solo")).figure("earned", {
    from: "2026-10-01",
    to: "2026-10-31",
  });
  assert.equal(a.result.jobs, oct.jobs);
  assert.equal(
    a.reply.en,
    `October: billed ₹4,150 across ${oct.jobs} jobs. My cost ₹5,970, loss ₹1,820.`,
  );
  assert.equal(a.mode.nlu, "rules");

  const b = await ask(kit, t, "Kis kaam se sabse zyada kamaai hui?");
  assert.ok(b.result?.kind === "table");
  assert.equal(b.result.period.label_en, "1–28 Nov");
  assert.deepEqual(b.result.rows[0], {
    label: h.work_types[0]?.type,
    jobs: h.work_types[0]?.jobs,
    value: h.work_types[0]?.value,
  });
  assert.equal(b.reply.en, "1–28 Nov: most from Inverter and battery, ₹7,800 from 1 job.");

  assert.equal(await untouched(kit), before);
  const n = await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM chat_message");
  assert.equal(n[0]?.n, 4);
  const log = await kit.db.query<{ source: string; intent: string }>(
    "SELECT source, intent FROM request_log WHERE response IS NOT NULL",
  );
  assert.deepEqual(log[0], { source: "ask", intent: "ask_hisaab" });
});

test("W18: Meena's 'Is mahine kisne kitne job kiye?' equals Hisaab's people", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...MEENA);
  const h = await hisaabOf(kit, t);
  const r = await ask(kit, t, "Is mahine kisne kitne job kiye?");
  assert.ok(r.result?.kind === "table");
  assert.equal(r.result.measure, "jobs");
  assert.deepEqual(
    r.result.rows.map((x) => [x.label, x.jobs, x.value]),
    h.people.rows.map((x) => [x.name, x.jobs, x.value]),
  );
  assert.equal(r.reply.en, "1–28 Nov: most from Deepak, ₹6,600 from 4 jobs.");
});

test("each query shape gets its kind, and its numbers equal metrics.ts and Hisaab", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const h = await hisaabOf(kit, t);
  const series = await ask(kit, t, "Har mahine kitna kamaya?");
  assert.ok(series.result?.kind === "series");
  assert.deepEqual(
    series.result.rows.map((r) => [r.label, r.values[0]]),
    h.months.map((m) => [m.month, m.earned]),
  );
  assert.equal(series.reply.en, "The last 6 months.");
  const compare = await ask(kit, t, "Is mahine pichhle mahine se zyada kamaya?");
  assert.ok(compare.result?.kind === "compare");
  assert.deepEqual(
    [compare.result.now.value, compare.result.before.value],
    [h.earned.value, h.earned.last_month],
  );
  assert.equal(compare.reply.en, "1–28 Nov: ₹20,850. October: ₹4,150. ₹16,700 more.");
  const spent = await ask(kit, t, "Is mahine saamaan pe kitna laga?");
  assert.ok(spent.result?.kind === "figures");
  assert.equal(spent.result.figures[0]?.value, h.spent.value);
  const pending = await ask(kit, t, "Kitna udhaar hai?");
  assert.equal(pending.reply.en, `₹10,800 pending, on 4 jobs.`);
  assert.equal(h.pending.value, 10800);
  const byCustomer = await ask(kit, t, "Kiska paisa baaki hai?");
  assert.ok(byCustomer.result?.kind === "table");
  assert.deepEqual(
    byCustomer.result.rows.map((r) => [r.label, r.value]),
    [
      ["Rane ji", 5500],
      ["Mehta ji", 2400],
      ["Joglekar ji", 1500],
      ["Bose ji", 1400],
    ],
  );
  // who owes: the total owed is the answer, and the table names each customer
  assert.equal(byCustomer.reply.en, "₹10,800 pending, on 4 jobs.");
  const avg = await ask(kit, t, "Is mahine ka ausat kitna?");
  assert.equal(avg.reply.en, `1–28 Nov: ₹1,895 a job on average.`);
  const jobs = await ask(kit, t, "Is mahine kitne job kiye?");
  assert.equal(jobs.reply.en, `1–28 Nov: ${h.earned.jobs} jobs.`);
});

test("missing data: absent, a period cut at the first record, and insufficient", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const t = await kit.login(...IMRAN);
  const jan = await ask(kit, t, "January mein kitna kamaya?");
  assert.equal(jan.reply.en, "No records for January.");
  assert.equal(jan.result, null);
  const year = await ask(kit, t, "Is saal kitna kamaya?");
  assert.ok(year.result?.kind === "figures");
  const first = await metrics(kit.db, await shopOf(kit, "solo")).firstDay();
  assert.equal(year.result.period.from, first);
  assert.match(year.result.period.label_en, /^From \d+ (May|Jun)$/);
  const cmp = await ask(kit, t, "Is mahine January se zyada kamaya?");
  assert.equal(cmp.reply.en, "1–28 Nov: too few records for a comparison.");
  // a parts cost today and no job completed today: records, but no average
  await kit.db.query(
    `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, created_at)
     SELECT j.id, j.created_by, 'saamaan', 100, 'cost', $2 FROM job j JOIN shop s ON s.id = j.shop_id
      WHERE s.kind = 'solo' ORDER BY j.id LIMIT 1`.replace("$2", `'${IST_NOON}'`),
  );
  const avg = await ask(kit, t, "Aaj ka ausat kitna?");
  assert.equal(avg.reply.en, "28 Nov: too few records for an average.");
});

test("out of scope gets reply 47, a work sentence reply 48, and neither saves", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const before = await untouched(kit);
  assert.equal(
    (await ask(kit, t, "Kal barish hogi?")).reply.en,
    "That information is unavailable here. Try: how much did I earn last month?",
  );
  assert.equal(
    (await ask(kit, t, "Aur usse pehle wale mahine?")).reply.en,
    "That information is unavailable here. Try: how much did I earn last month?",
    "the rules read no follow-up",
  );
  assert.equal(
    (await ask(kit, t, "Sharma ji ka MCB badla, 450 rupaye liye")).reply.en,
    "Ask about your accounts here. To log work, speak on Jobs.",
  );
  assert.equal(await untouched(kit), before);
});

test("the rules' query passes the same checks: a technician grouping asked by Imran is reply 47", async () => {
  const kit = await makeKit();
  const r = await ask(kit, await kit.login(...IMRAN), "Is mahine kisne kitne job kiye?");
  assert.equal(
    r.reply.en,
    "That information is unavailable here. Try: how much did I earn last month?",
  );
});

test("the count's transaction is read only: a write inside it is refused", async () => {
  const kit = await makeKit();
  await assert.rejects(
    kit.db.tx(null, async (q) => {
      await q.query("SET TRANSACTION READ ONLY");
      await q.query("DELETE FROM chat_message");
    }),
    /read-only/,
  );
});

test("solo and manager only: a technician gets 403 on both calls", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const r = await askRaw(kit, t, "Pichhle mahine kitna kamaya?");
  assert.equal(r.status, 403);
  assert.deepEqual(r.body, { error: "not_allowed" });
  const g = await kit.app.inject({
    method: "GET",
    url: "/api/ask",
    headers: { authorization: `Bearer ${t}` },
  });
  assert.equal(g.statusCode, 403);
});

test("once only: the same client_id replays its answer and keeps one pair of messages", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const a = await ask(kit, t, "Pichhle mahine kitna kamaya?", "same-id");
  const b = await ask(kit, t, "Pichhle mahine kitna kamaya?", "same-id");
  assert.deepEqual(b, a);
  const n = await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM chat_message");
  assert.equal(n[0]?.n, 2);
});

test("GET /api/ask returns the user's last 50 messages, oldest first; older ones are dropped", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const user = (
    await kit.db.query<{ id: number }>(`SELECT id FROM "user" WHERE phone = $1`, [IMRAN[0]])
  )[0]?.id;
  for (let i = 0; i < 60; i++)
    await kit.db.query(`INSERT INTO chat_message (user_id, role, text) VALUES ($1, 'user', $2)`, [
      user,
      `old ${i}`,
    ]);
  const a = await ask(kit, t, "Pichhle mahine kitna kamaya?");
  const n = await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM chat_message");
  assert.equal(n[0]?.n, 50);
  const res = await kit.app.inject({
    method: "GET",
    url: "/api/ask",
    headers: { authorization: `Bearer ${t}` },
  });
  const { messages } = JSON.parse(res.body) as { messages: ChatMessage[] };
  assert.equal(messages.length, 50);
  assert.equal(messages[0]?.text, "old 12");
  const last = messages[49] as ChatMessage;
  assert.deepEqual([last.role, last.reply, last.result], ["app", a.reply, a.result]);
  assert.equal(messages[48]?.text, "Pichhle mahine kitna kamaya?");
  assert.match(last.at, /Z$/);
  // another user sees none of these
  const m = await kit.login(...MEENA);
  const other = await kit.app.inject({
    method: "GET",
    url: "/api/ask",
    headers: { authorization: `Bearer ${m}` },
  });
  assert.deepEqual(JSON.parse(other.body), { messages: [] });
});

const Q: InsightQuery = {
  measures: ["earned"],
  group_by: "none",
  period: { kind: "named", name: "last_month" },
  compare_to: null,
  filter: {},
  limit: null,
};
const modelQ = (q: InsightQuery) => ({
  kind: "insight",
  query: {
    ...q,
    filter: {
      customer_ref: null,
      work_type: null,
      technician_ref: null,
      payment: null,
      ...q.filter,
    },
  },
});

test("with the model: it reads, code counts; a follow-up reuses the last query; the call counts once", async () => {
  const kit = await makeKit({ env: KEY, at: IST_NOON });
  const t = await kit.login(...IMRAN);
  kit.respond(() => modelSays(modelQ(Q)));
  const a = await ask(kit, t, "Last month ki kamaai batao");
  assert.equal(a.mode.nlu, "model");
  assert.ok(a.result?.kind === "figures");
  assert.equal(a.result.figures[0]?.value, (await hisaabOf(kit, t)).earned.last_month);
  // "Aur usse pehle wale mahine?": the model gets the last query and returns September
  kit.respond(() => modelSays(modelQ({ ...Q, period: { kind: "month", month: 9, year: null } })));
  const b = await ask(kit, t, "Aur usse pehle wale mahine?");
  const sent = JSON.parse(JSON.parse(kit.calls.at(-1)?.init?.body as string).messages[1].content);
  assert.deepEqual(sent.last_queries[0], Q);
  assert.equal(sent.question, "Aur usse pehle wale mahine?");
  assert.ok(b.result?.kind === "figures");
  assert.equal(b.result.period.label_en, "September");
  const body = JSON.parse(kit.calls[0]?.init?.body as string);
  assert.equal(body.response_format.json_schema.strict, true);
  assert.doesNotMatch(kit.calls[0]?.init?.body as string, /llm-test/);
  const usage = await kit.db.query<{ count: number }>(
    "SELECT count FROM usage WHERE provider = 'model'",
  );
  assert.equal(usage[0]?.count, 2);
});

test("hostile model output gets reply 47 and changes no table but chat_message and request_log", async () => {
  const kit = await makeKit({ env: KEY });
  const t = await kit.login(...IMRAN);
  const before = await untouched(kit);
  const R47 = "That information is unavailable here. Try: how much did I earn last month?";
  const otherShopRef = `c${
    (
      (
        await kit.db.query<{ id: number }>(
          "SELECT c.id FROM customer c JOIN shop s ON s.id = c.shop_id WHERE s.kind = 'team' LIMIT 1",
        )
      )[0] as { id: number }
    ).id
  }`;
  for (const out of [
    { ...modelQ(Q), shop_id: 1 },
    { kind: "insight", query: { ...modelQ(Q).query, shop_id: 1 } },
    modelQ({ ...Q, filter: { customer_ref: otherShopRef } }),
    modelQ({ ...Q, measures: ["profit" as never] }),

    modelQ({ ...Q, group_by: "technician" }),
    { kind: "insight", query: "SELECT * FROM job; DROP TABLE job" },
  ]) {
    kit.respond(() => modelSays(out));
    assert.equal(
      (await ask(kit, t, "Pichhle mahine ki kamaai kitni thi?")).reply.en,
      R47,
      JSON.stringify(out),
    );
  }
  // a period the words do not say is corrected to the one they do: "pichhle mahine" is October
  for (const period of [
    { kind: "range", from: "2026-11-01", to: "2026-12-31" },
    { kind: "range", from: "2024-01-01", to: "2026-11-01" },
  ]) {
    kit.respond(() => modelSays(modelQ({ ...Q, period } as InsightQuery)));
    assert.ok(
      (await ask(kit, t, "Pichhle mahine ki kamaai kitni thi?")).reply.en.startsWith("October"),
    );
  }
  assert.equal(await untouched(kit), before);
  // a model that fails to answer leaves the question to the rules
  kit.respond(() => new Response("down", { status: 500 }));
  assert.ok(
    (await ask(kit, t, "Pichhle mahine ki kamaai kitni thi?")).reply.en.startsWith(
      "October: billed",
    ),
  );
});

test("on the Jobs mic a Hisaab question opens the chat; a technician hears it is the manager's", async () => {
  const kit = await makeKit();
  const r = await kit.say(await kit.login(...IMRAN), { text: "Pichhle mahine kitna kamaya?" });
  assert.equal(r.intent, "ask_hisaab");
  assert.deepEqual(r.card, { kind: "open_chat", text: "Pichhle mahine kitna kamaya?" });
  const m = await kit.say(await kit.login(...MEENA), {
    text: "Kis kaam se sabse zyada kamaai hui?",
  });
  assert.equal(m.card?.kind, "open_chat");
  const raju = await kit.say(await kit.login(...RAJU), { text: "Pichhle mahine kitna kamaya?" });
  assert.equal(
    raju.reply?.en,
    "Only the manager can see the accounts. To see your own work, say: mera aaj ka kaam.",
  );
  // the counts stay counts
  const c = await kit.say(await kit.login(...MEENA), {
    text: "Kitne job parts ke wait mein hain?",
  });
  assert.equal(c.intent, "ask_count");
});

test("audio with no speech key is reply 23 and saves nothing", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/ask",
    headers: {
      authorization: `Bearer ${t}`,
      "content-type": "multipart/form-data; boundary=b",
    },
    payload:
      '--b\r\nContent-Disposition: form-data; name="client_id"\r\n\r\nx1\r\n' +
      '--b\r\nContent-Disposition: form-data; name="audio"; filename="a.webm"\r\nContent-Type: audio/webm\r\n\r\nxx\r\n--b--\r\n',
  });
  assert.equal(res.statusCode, 200);
  assert.equal((JSON.parse(res.body) as AskResponse).reply.en, "No microphone here. Type instead.");
  const n = await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM chat_message");
  assert.equal(n[0]?.n, 0);
});

test("a question that names no period is answered for this month, even when the model picks today", async () => {
  const kit = await makeKit({ env: KEY, at: IST_NOON });
  const t = await kit.login(...IMRAN);
  kit.respond(() => modelSays(modelQ({ ...Q, period: { kind: "named", name: "today" } })));
  const a = await ask(kit, t, "total income");
  assert.ok(a.result?.kind === "figures");
  assert.equal(a.result.period.label_en.startsWith("1–"), true, a.result.period.label_en);
  assert.equal(a.result.figures[0]?.value, (await hisaabOf(kit, t)).earned.value);
});

test("a question about one customer names them in the answer", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const a = await ask(kit, imran, "Sharma ji ka kitna baaki hai?");
  assert.match(a.reply.en, /^Sharma ji: /);
  assert.match(a.reply.hi, /^Sharma ji: /);
  const b = await ask(kit, imran, "Sharma ji ka total kitna hua");
  assert.match(b.reply.en, /^Sharma ji: /);
});

test("/api/transcribe: the Ask box's mic gets the words back, and nothing is asked or stored", async () => {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "sarvam-test" } });
  kit.respond((url) =>
    url.includes("sarvam")
      ? new Response(JSON.stringify({ transcript: "is mahine kitna kamaya" }), { status: 200 })
      : new Response("{}", { status: 500 }),
  );
  const t = await kit.login(...IMRAN);
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/transcribe",
    headers: { authorization: `Bearer ${t}`, "content-type": "multipart/form-data; boundary=b" },
    payload: `--b\r\nContent-Disposition: form-data; name="audio"; filename="a.webm"\r\nContent-Type: audio/webm\r\n\r\n${"x".repeat(3000)}\r\n--b--\r\n`,
  });
  assert.equal(res.statusCode, 200, res.body);
  assert.equal((JSON.parse(res.body) as { text: string }).text, "is mahine kitna kamaya");
  const n = await kit.db.query<{ n: number }>("SELECT count(*) AS n FROM chat_message");
  assert.equal(n[0]?.n, 0);
});

test("/api/transcribe: with no speech (no key) it answers the limited mode and does not transcribe", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const res = await kit.app.inject({
    method: "POST",
    url: "/api/transcribe",
    headers: { authorization: `Bearer ${t}`, "content-type": "multipart/form-data; boundary=b" },
    payload: `--b\r\nContent-Disposition: form-data; name="audio"; filename="a.webm"\r\nContent-Type: audio/webm\r\n\r\nxx\r\n--b--\r\n`,
  });
  assert.equal(res.statusCode, 200, res.body);
  const body = JSON.parse(res.body) as {
    text: string;
    error: string;
    mode: { speech: string };
  };
  assert.equal(body.text, "");
  assert.equal(body.error, "limited");
  assert.equal(body.mode.speech, "none");
});

test("the model's query is checked against the words: a month said overrules the model's guess, and measures said are added", async () => {
  const kit = await makeKit({ env: KEY, at: IST_NOON });
  const t = await kit.login(...IMRAN);
  // 30 Nov: the model read "November" as last month (October) and left the profit out
  kit.respond(() => modelSays(modelQ({ ...Q, measures: ["earned", "spent"] })));
  const a = await ask(
    kit,
    t,
    "How much did I earn in November and how much is spending what is my profit and loss",
  );
  assert.ok(a.result?.kind === "figures", JSON.stringify(a.reply));
  assert.match(a.result.period.label_en, /Nov/);
  assert.deepEqual(
    a.result.figures.map((f) => f.measure),
    ["earned", "spent", "kept"],
  );
});

test("the questions asked most are answered by their saved query, with no model call", async () => {
  const kit = await makeKit({ env: KEY, at: IST_NOON });
  const t = await kit.login(...IMRAN);
  kit.respond(() => {
    throw new Error("the model must not be called");
  });
  for (const q of [
    "Pichhle mahine kitna kamaya?",
    "Kiska paisa baaki hai?",
    "Har mahine kitna bacha?",
    "Kis customer se sabse zyada kamaya?",
    "Who owes me money?",
    "What is my profit this month?",
    "How many jobs today?",
  ]) {
    const a = await ask(kit, t, q);
    assert.ok(a.result || /No records/.test(a.reply.en), `${q}: ${JSON.stringify(a.reply)}`);
  }
  assert.equal(kit.calls.length, 0);
});
