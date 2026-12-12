// Voice inside a job (screen "job" + job_id): the open job is told to the model, a sentence that says its own customer
// (any script, honorific or ending, as the speech service heard it) or no name is for that job, and never "Which job?".
// A sentence that says another customer saves nothing. English, Hinglish, Hindi, Kannada, Bengali and Tamil, in a
// team shop and a solo one, by the rules and by a model that answers badly.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { SayResponse } from "@kaamkosh/shared/types";
import { MODEL_COOL_MS } from "../config.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
const SHOPS = [
  ["team", "9000000002", "222222"],
  ["solo", "9000000001", "111111"],
] as const;

/** The sentences as the speech service hands them over, naming the open job's customer, Harish ji. */
const HEARD: [string, string][] = [
  ["english", "Harish's geyser, bill 2000, received 1000."],
  ["hinglish", "Harish ji ka geyser, bill 2000, 1000 mile."],
  ["hindi", "हरीश जी का गीजर, बिल 2000, 1000 मिले।"],
  ["kannada", "Harish ಅವರ geyser bill ₹2000, ₹1000 ಸಿಕ್ಕಿತು."],
  ["bengali (bn06 as heard)", "Harish বাবুর geyser bill ₹2000, বইকো হাজার পেয়েছি।"],
  ["bengali (Latin + suffix)", "Harish Babu-র geyser-এর bill ₹2000, ₹1000 পেয়েছি।"],
  ["bengali (glued)", "হরিশবাবুর গিজার, বিল ₹2000, ₹1000 পেয়েছি।"],
  ["tamil", "Harish வீட்டு geyser bill ₹2000, ₹1000 வாங்கினேன்."],
];
/** The same work said with no name at all. */
const NAMELESS: [string, string][] = [
  ["kannada", "geyser bill ₹2000, ₹1000 ಸಿಕ್ಕಿತು."],
  ["bengali", "geyser-এর bill ₹2000, ₹1000 পেয়েছি।"],
  ["tamil", "geyser bill ₹2000, ₹1000 வாங்கினேன்."],
];

async function rig(shop: (typeof SHOPS)[number], model: boolean) {
  const kit: Kit = await makeKit({ env: model ? { LLM_API_KEY: "l" } : {} });
  const token = await kit.login(shop[1], shop[2]);
  const idOf = (r: SayResponse) => (r.card?.kind === "saved" ? r.card.job.id : 0);
  const open = idOf(await kit.say(token, { text: "Harish ji ka naya job, geyser kharab" }));
  const other = idOf(await kit.say(token, { text: "Bhatia ji ka naya job, fan kharab" }));
  assert.ok(open > 0 && other > 0 && open !== other);
  // the setup sentences found no model answering: a failed provider is skipped for a while, so wait it out
  kit.clock.advance(MODEL_COOL_MS + 1_000);
  const figs = async (id: number) =>
    (
      await kit.db.query<{ total: number; paid: number }>(
        "SELECT total, paid FROM job WHERE id = $1",
        [id],
      )
    )[0];
  const world = async () => ({
    jobs: await kit.db.query("SELECT id, total, paid, status FROM job ORDER BY id"),
    customers: await kit.db.query("SELECT id, name FROM customer ORDER BY id"),
    updates: await kit.db.query(
      "SELECT count(*)::int AS n FROM job_update WHERE deleted_at IS NULL",
    ),
  });
  const say = (text: string, jobId = open, extra: Record<string, string> = {}) =>
    kit.say(token, { screen: "job", job_id: String(jobId), text, lang: "bn", ...extra });
  return { kit, token, open, other, figs, world, say };
}

/** What a model that cannot place the name says: another customer, two customers, or a name nobody has. */
const badModel = (kit: Kit, said: string | null, refs: string[]) =>
  kit.respond(() =>
    json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              intent: "update_job",
              target: {
                named: true,
                job_number: null,
                ref: refs.length === 1 ? (refs[0] as string) : null,
                alternatives: refs.length > 1 ? refs : [],
                customer_said: said,
                place_said: null,
                vehicle_said: "geyser",
                plate_last4: null,
              },
              fields: {
                complaint: null,
                diagnosis: null,
                work_done: "geyser",
                parts: [],
                needs: null,
                amount: 2000,
                amount_kind: "total",
                payment: "received",
                status: null,
                due: null,
                assignee_said: null,
              },
              correct: null,
              count_type: null,
            }),
          },
        },
      ],
    }),
  );

const refsOf = async (kit: Kit, names: string[]) =>
  (
    await kit.db.query<{ ref: string }>(
      "SELECT 'c' || id AS ref FROM customer WHERE name = ANY($1) ORDER BY name",
      [names],
    )
  ).map((r) => r.ref);

for (const shop of SHOPS)
  for (const model of [false, true])
    for (const [lang, said] of HEARD)
      test(`${shop[0]} ${model ? "model" : "rules"}, ${lang}: the open job's customer is the open job, never "Which job?"`, async () => {
        const r = await rig(shop, model);
        if (model) {
          // a model that read the name as other customers, or as nobody
          for (const [name, refs] of [
            [said.split(" ")[0] ?? null, await refsOf(r.kit, ["Sharma ji", "Gupta ji"])],
            [said.split(" ")[0] ?? null, []],
            [null, await refsOf(r.kit, ["Bhatia ji"])],
          ] as const) {
            const w = await r.world();
            badModel(r.kit, name, [...refs]);
            const out = await r.say(said);
            assert.equal(out.card?.kind, "saved", `${JSON.stringify(out.reply)} ${name}`);
            assert.ok(!/Which job/.test(out.reply?.en ?? ""));
            assert.deepEqual((await r.world()).customers, w.customers, "no customer made");
            assert.deepEqual(
              await r.figs(r.other),
              { total: 0, paid: 0 },
              "Bhatia ji's job untouched",
            );
            await r.kit.db.query("UPDATE job SET total = 0, paid = 0 WHERE id = $1", [r.open]);
          }
        } else {
          const out = await r.say(said);
          assert.equal(out.card?.kind, "saved", JSON.stringify(out.reply));
          assert.ok(!/Which job/.test(out.reply?.en ?? ""));
          assert.equal((await r.figs(r.open))?.total, 2000);
          assert.deepEqual(await r.figs(r.other), { total: 0, paid: 0 });
        }
      });

for (const shop of SHOPS)
  for (const [lang, said] of NAMELESS)
    test(`${shop[0]}, ${lang}: no name said on an open job is that job, by the rules and by a model that names nobody`, async () => {
      const r = await rig(shop, true);
      for (const refs of [[], await refsOf(r.kit, ["Bhatia ji"])]) {
        badModel(r.kit, null, refs);
        const out = await r.say(said);
        assert.equal(out.card?.kind, "saved", JSON.stringify(out.reply));
        assert.equal((await r.figs(r.open))?.total, 2000);
        assert.deepEqual(await r.figs(r.other), { total: 0, paid: 0 });
        await r.kit.db.query("UPDATE job SET total = 0, paid = 0 WHERE id = $1", [r.open]);
      }
    });

for (const shop of SHOPS)
  for (const model of [false, true])
    test(`${shop[0]} ${model ? "model" : "rules"}: naming another customer on an open job saves nothing and makes no job`, async () => {
      const r = await rig(shop, model);
      const before = await r.world();
      for (const said of [
        "Bhatia ji ka bill 500",
        "Bhatia ji ka bill 500, 200 mile",
        "भाटिया जी का बिल 500",
        "Bhatia ಅವರ bill ₹500",
        "Bhatia বাবুর bill ₹500",
        "Bhatia வீட்டு bill ₹500",
      ]) {
        if (model) badModel(r.kit, "Bhatia ji", await refsOf(r.kit, ["Bhatia ji"]));
        const out = await r.say(said);
        assert.notEqual(out.card?.kind, "saved", said);
        assert.deepEqual(await r.world(), before, `${said}: nothing moved`);
      }
    });

test("a name that is neither the open job's nor any customer's is asked about, never saved on another job", async () => {
  const r = await rig(SHOPS[0], false);
  const before = await r.world();
  const out = await r.say("Zorawar ji ka bill 500");
  assert.notEqual(out.card?.kind, "saved");
  assert.deepEqual(await r.world(), before);
});

test("cross-job isolation: the same sentence on the other job's page lands there only", async () => {
  const r = await rig(SHOPS[0], false);
  const out = await r.say("Bhatia ji ka bill 700", r.other);
  assert.equal(out.card?.kind, "saved", JSON.stringify(out.reply));
  assert.equal((await r.figs(r.other))?.total, 700);
  assert.deepEqual(await r.figs(r.open), { total: 0, paid: 0 });
});

test("the model is told the open job: its facts and that every edit applies to it", async () => {
  const r = await rig(SHOPS[0], true);
  badModel(r.kit, null, []);
  await r.say("geyser ka element 300 cost");
  await r.say("bill 2000, 500 mile");
  r.kit.calls.length = 0;
  badModel(r.kit, "Harish Babu-র", []);
  await r.say("Harish বাবুর thermostat badla, ₹100 baaki hai");
  const sent = r.kit.calls.map((c) => String(c.init?.body)).find((b) => b.includes("open_job"));
  assert.ok(sent, "the model was asked with the open job");
  const body = JSON.parse(sent) as {
    messages: { role: string; content: string }[];
  };
  const system = body.messages.find((m) => m.role === "system")?.content ?? "";
  const user = JSON.parse(body.messages.find((m) => m.role === "user")?.content ?? "{}") as {
    open_job: Record<string, unknown> | null;
    open_page_entry: string | null;
  };
  assert.match(system, /The user is on that job: every edit applies to it/);
  assert.match(system, /never create or choose another job/);
  assert.match(system, /names a different customer/);
  const job = user.open_job;
  assert.ok(job);
  assert.equal(job.customer, "Harish ji");
  assert.equal(
    job.job_number,
    (await r.kit.db.query<{ number: number }>("SELECT number FROM job WHERE id = $1", [r.open]))[0]
      ?.number,
  );
  assert.equal(job.bill, 2000);
  assert.equal(job.received, 500);
  assert.equal(job.parts_cost, 300);
  assert.deepEqual(job.cost_lines, [{ what: "geyser element", amount: 300 }]);
  assert.ok(Array.isArray(job.recent_updates) && job.recent_updates.length >= 2);
  assert.ok(user.open_page_entry);
});

test("off a job page the model is told no open job", async () => {
  const r = await rig(SHOPS[0], true);
  r.kit.calls.length = 0;
  badModel(r.kit, "Harish ji", []);
  await r.kit.say(r.token, { text: "Harish ji ka geyser, thermostat badla", screen: "home" });
  const sent = r.kit.calls.map((c) => String(c.init?.body)).find((b) => b.includes("transcript"));
  assert.ok(sent);
  assert.ok(sent.includes('open_job\\":null'));
});

test("tap-recorded audio carries the job context like typed text", async () => {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "s" } });
  const token = await kit.login("9000000002", "222222");
  const id = (await kit.say(token, { text: "Harish ji ka naya job, geyser kharab" })).card;
  const open = id?.kind === "saved" ? id.job.id : 0;
  kit.respond(() => json({ transcript: "Harish বাবুর geyser bill ₹2000, ₹1000 পেয়েছি।" }));
  const r = await kit.sayRaw(
    token,
    { source: "voice", screen: "job", job_id: String(open) },
    { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" },
  );
  const out = r.body as SayResponse;
  assert.equal(out.card?.kind, "saved", JSON.stringify(out.reply));
  assert.equal(
    (await kit.db.query<{ total: number }>("SELECT total FROM job WHERE id = $1", [open]))[0]
      ?.total,
    2000,
  );
});
