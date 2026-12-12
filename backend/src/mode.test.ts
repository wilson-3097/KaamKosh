import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Me, SayResponse } from "@kaamkosh/shared/types";
import { PROVIDER_DAILY_CAP, VOICE_CAP_PER_USER } from "./config.ts";
import { countProvider, countSpeech } from "./mode.ts";
import { closeTestDb, IST_0001, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const KEYS = { SARVAM_API_KEY: "s", LLM_API_KEY: "l" };
const AUDIO = { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" };
const ok = () =>
  new Response(JSON.stringify({ transcript: "Sharma ji ke yahan pehle kya kiya tha?" }));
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
const userId = async (kit: Kit, name: string) =>
  (
    await kit.db.query<{ id: number }>(
      `SELECT id FROM "user" WHERE name = $1 ORDER BY id LIMIT 1`,
      [name],
    )
  )[0]?.id as number;

test("the 100th spoken sentence is accepted and the 101st is reply 23 with limited", async () => {
  const kit = await makeKit({ env: KEYS });
  const token = await kit.login("9000000001", "111111");
  kit.respond(ok);
  await kit.db.query(
    `UPDATE "user" SET voice_day = '2026-11-28', voice_count = $1 WHERE name = 'Imran'`,
    [VOICE_CAP_PER_USER - 1],
  );
  const hundredth = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal(
    (hundredth.body as SayResponse).reply?.en,
    "2 earlier jobs. The last one is read out.",
  );
  const next = await kit.sayRaw(token, { source: "voice" }, AUDIO);
  assert.equal((next.body as SayResponse).reply?.en, "No microphone here. Type instead.");
  assert.deepEqual((next.body as SayResponse).mode, {
    speech: "none",
    nlu: "model",
    limited: true,
  });
  const typed = await kit.sayRaw(token, { text: "Sharma ji ke yahan pehle kya kiya tha?" });
  assert.equal((typed.body as SayResponse).reply?.en, "2 earlier jobs. The last one is read out.");
});

test("another user keeps the mic, and the next India day gives it back", async () => {
  const kit = await makeKit({ env: KEYS });
  const imran = await kit.login("9000000001", "111111");
  const raju = await kit.login("9000000003", "333333");
  await kit.db.query(
    `UPDATE "user" SET voice_day = '2026-11-28', voice_count = $1 WHERE name = 'Imran'`,
    [VOICE_CAP_PER_USER],
  );
  assert.equal((await mode(kit, imran)).speech, "none");
  assert.equal((await mode(kit, raju)).speech, "sarvam");
  kit.clock.set(IST_0001);
  assert.equal((await mode(kit, imran)).speech, "sarvam");
});

test("a judge-kit user has no tester cap (only the generous exempt and global ceilings)", async () => {
  const kit = await makeKit({ env: KEYS, seed: "all" });
  const judge = await kit.login("9000010001", "710001");
  await kit.db.query(
    `UPDATE "user" SET voice_day = '2026-11-28', voice_count = 50 WHERE phone = '9000010001'`,
  );
  await kit.db.query(
    "INSERT INTO usage (day, provider, count) VALUES ('2026-11-28', 'sarvam', 99999), ('2026-11-28', 'model', 99999)",
  );
  assert.deepEqual(await mode(kit, judge), { speech: "sarvam", nlu: "model", limited: false });
  kit.respond(ok);
  assert.equal((await kit.sayRaw(judge, { source: "voice" }, AUDIO)).status, 200);
  const count = (
    await kit.db.query<{ c: number }>(
      `SELECT voice_count AS c FROM "user" WHERE phone = '9000010001'`,
    )
  )[0]?.c;
  assert.equal(count, 51, "a judge's recordings count only toward the exempt ceiling");
});

test("the provider caps hide the mic or send everyone to the rules parser", async () => {
  const kit = await makeKit({ env: KEYS });
  const raju = await kit.login("9000000003", "333333");
  await kit.db.query(
    "INSERT INTO usage (day, provider, count) VALUES ('2026-11-28', 'sarvam', $1)",
    [PROVIDER_DAILY_CAP.sarvam],
  );
  assert.deepEqual(await mode(kit, raju), { speech: "none", nlu: "model", limited: true });
  await kit.db.query(
    "INSERT INTO usage (day, provider, count) VALUES ('2026-11-28', 'model', $1)",
    [PROVIDER_DAILY_CAP.model],
  );
  assert.deepEqual(await mode(kit, raju), { speech: "none", nlu: "rules", limited: true });
  kit.clock.set(IST_0001);
  assert.deepEqual(await mode(kit, raju), { speech: "sarvam", nlu: "model", limited: false });
});

test("two spoken sentences at once add two, and a typed one adds none", async () => {
  const kit = await makeKit({ env: KEYS });
  const id = await userId(kit, "Imran");
  await Promise.all([
    countSpeech(kit.db, id, new Date(kit.clock.get())),
    countSpeech(kit.db, id, new Date(kit.clock.get())),
  ]);
  assert.equal(
    (
      await kit.db.query<{ c: number }>(`SELECT voice_count AS c FROM "user" WHERE id = $1`, [id])
    )[0]?.c,
    2,
  );
  assert.equal(
    (await kit.db.query<{ c: number }>("SELECT count AS c FROM usage WHERE provider = 'sarvam'"))[0]
      ?.c ?? 0,
    2,
  );
  const token = await kit.login("9000000001", "111111");
  await kit.sayRaw(token, { text: "Sharma ji ke yahan pehle kya kiya tha?" });
  assert.equal(
    (
      await kit.db.query<{ c: number }>(`SELECT voice_count AS c FROM "user" WHERE id = $1`, [id])
    )[0]?.c,
    2,
  );
});

test("countProvider survives in the database, so a restart keeps it", async () => {
  const kit = await makeKit({ env: KEYS });
  await countProvider(kit.db, "model", new Date(kit.clock.get()));
  await countProvider(kit.db, "model", new Date(kit.clock.get()));
  assert.equal(
    (await kit.db.query<{ c: number }>("SELECT count AS c FROM usage WHERE provider = 'model'"))[0]
      ?.c,
    2,
  );
});
