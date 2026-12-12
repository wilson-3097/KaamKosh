import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Me } from "@kaamkosh/shared/types";
import { dailyCaps } from "./config.ts";
import { countModel, countSpeech } from "./mode.ts";
import { closeTestDb, IST_0001, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const KEYS = { SARVAM_API_KEY: "s", LLM_API_KEY: "l" };
const mode = async (kit: Kit, token: string) =>
  (
    JSON.parse(
      (
        await kit.app.inject({
          method: "GET",
          url: "/api/me",
          headers: { authorization: `Bearer ${token}` },
        })
      ).body,
    ) as Me
  ).mode;
const health = async (kit: Kit) =>
  JSON.parse((await kit.app.inject({ method: "GET", url: "/api/health" })).body).mode;
const put = (kit: Kit, provider: string, n: number) =>
  kit.db.query("INSERT INTO usage (day, provider, count) VALUES ('2026-11-28', $1, $2)", [
    provider,
    n,
  ]);

test("a tester's day (300 sentences, 60 recordings) trips no limit, judge or signed-up", async () => {
  const kit = await makeKit({ env: KEYS, seed: "all" });
  const judge = await kit.login("9000010001", "710001");
  const raju = await kit.login("9000000003", "333333");
  const now = new Date(kit.clock.get());
  const [j, r] = await Promise.all(
    ["9000010001", "9000000003"].map(
      async (p) =>
        (await kit.db.query<{ id: number }>('SELECT id FROM "user" WHERE phone = $1', [p]))[0]
          ?.id as number,
    ),
  );
  for (const id of [j, r]) {
    for (let i = 0; i < 60; i++) await countSpeech(kit.db, id as number, now);
    for (let i = 0; i < 300; i++) await countModel(kit.db, id as number, now);
  }
  for (const t of [judge, raju])
    assert.deepEqual(await mode(kit, t), { speech: "sarvam", nlu: "model", limited: false });
});

test("global ceiling: past it everyone, judges included, falls back to typing and rules with limited", async () => {
  const kit = await makeKit({ env: KEYS, seed: "all" });
  const judge = await kit.login("9000010001", "710001");
  const c = dailyCaps({});
  await put(kit, "sarvam_all", c.speechAll);
  assert.deepEqual(await mode(kit, judge), { speech: "none", nlu: "model", limited: true });
  assert.deepEqual(await health(kit), { speech: "none", nlu: "model", limited: true });
  await put(kit, "model_all", c.modelAll);
  assert.deepEqual(await health(kit), { speech: "none", nlu: "rules", limited: true });
  // typed sentence still works on the rules parser: no error
  assert.equal((await kit.sayRaw(judge, { text: "Sharma ji ka kaam ho gaya" })).status, 200);
  kit.clock.set(IST_0001);
  assert.equal((await health(kit)).limited, false);
});

test("the ceilings come from the environment", async () => {
  const kit = await makeKit({
    env: { ...KEYS, SPEECH_DAILY_CEILING: "5", MODEL_DAILY_CEILING: "7" },
  });
  await put(kit, "sarvam_all", 5);
  assert.deepEqual(await health(kit), { speech: "none", nlu: "model", limited: true });
  await put(kit, "model_all", 6);
  assert.equal((await health(kit)).nlu, "model");
});

test("one judge-kit login cannot burn the global budget: its own day ends first", async () => {
  const kit = await makeKit({ env: KEYS, seed: "all" });
  const judge = await kit.login("9000010001", "710001");
  const c = dailyCaps({});
  const id = (
    await kit.db.query<{ id: number }>("SELECT id FROM \"user\" WHERE phone = '9000010001'")
  )[0]?.id as number;
  await put(kit, `model:u${id}`, c.exemptModel);
  await kit.db.query(
    "UPDATE \"user\" SET voice_day = '2026-11-28', voice_count = $1 WHERE id = $2",
    [c.exemptVoice, id],
  );
  assert.deepEqual(await mode(kit, judge), { speech: "none", nlu: "rules", limited: true });
  const other = await kit.login("9000020001", "720001");
  assert.equal((await mode(kit, other)).limited, false, "another judge is unaffected");
});

test("sign-up per address per day holds even with LOGIN_LIMITS=off; a judge's 2 numbers and another address pass", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off", SIGNUP_PER_IP_DAY: "5" } });
  const su = (i: number, ip: string) =>
    kit.app.inject({
      method: "POST",
      url: "/api/signup",
      payload: { name: "T", mobile: `98765432${10 + i}` } as never,
      remoteAddress: ip,
    });
  for (let i = 0; i < 5; i++) assert.equal((await su(i, "10.0.0.1")).statusCode, 200);
  const refused = await su(5, "10.0.0.1");
  assert.equal(refused.statusCode, 429);
  assert.equal((await su(6, "10.0.0.2")).statusCode, 200, "another address is untouched");
  kit.clock.set("2026-11-29T12:00:00+05:30");
  assert.equal((await su(7, "10.0.0.1")).statusCode, 200, "a day later it opens again");
});

test("sign-up in all per day is a ceiling over every address", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off", SIGNUP_PER_DAY: "3" } });
  const su = (i: number) =>
    kit.app.inject({
      method: "POST",
      url: "/api/signup",
      payload: { name: "T", mobile: `98765433${10 + i}` } as never,
      remoteAddress: `10.0.1.${i}`,
    });
  for (let i = 0; i < 3; i++) assert.equal((await su(i)).statusCode, 200);
  assert.equal((await su(3)).statusCode, 429);
});
