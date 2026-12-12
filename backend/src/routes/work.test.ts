// P1 item 8 through HTTP: Mera kaam (J1, W17) and the public passport (J2).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { SAMPLES } from "@kaamkosh/shared/samples";
import type { LoginResponse, Me, MyWork, Passport } from "@kaamkosh/shared/types";
import { FEATURES } from "../config.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;
const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;
const SALIM = ["9000000004", "444444"] as const;

const get = (kit: Kit, url: string, token?: string, remoteAddress = "10.0.0.1") =>
  kit.app.inject({
    method: "GET",
    url,
    remoteAddress,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
async function myWork(kit: Kit, token: string): Promise<MyWork> {
  const res = await get(kit, "/api/me/work", token);
  assert.equal(res.statusCode, 200, res.body);
  return JSON.parse(res.body) as MyWork;
}
const tokenOf = (w: MyWork) => w.passport_url.split("/p/")[1] as string;

/** The rule, said in SQL a second way: completed, live, assigned to the user or finished by the user. */
async function expectedIds(kit: Kit, phone: string): Promise<number[]> {
  const rows = await kit.db.query<{ id: number }>(
    `SELECT j.id FROM job j JOIN "user" me ON me.phone = $1 AND me.shop_id = j.shop_id
      WHERE j.status = 'completed' AND j.deleted_at IS NULL
        AND (j.assigned_to = me.id OR (j.assigned_to IS NULL AND (
             SELECT u.user_id FROM job_update u WHERE u.job_id = j.id AND u.deleted_at IS NULL
                AND u.status = 'completed' ORDER BY u.id DESC LIMIT 1) = me.id))
      ORDER BY j.completed_at DESC, j.id DESC`,
    [phone],
  );
  return rows.map((r) => r.id);
}

test("my_work is on, for a technician too", async () => {
  assert.ok(FEATURES.includes("my_work"));
  const kit = await makeKit();
  const me = JSON.parse((await get(kit, "/api/me", await kit.login(...RAJU))).body) as Me;
  assert.ok(me.features.includes("my_work"));
});

test("Mera kaam: own completed jobs only, both stamps, both scripts, a relative passport link", async () => {
  const kit = await makeKit();
  const raju = await myWork(kit, await kit.login(...RAJU));
  const salim = await myWork(kit, await kit.login(...SALIM));
  assert.ok(raju.rows.length > 0, "the seed gives Raju finished jobs");
  assert.deepEqual(
    raju.rows.map((r) => r.job_id),
    await expectedIds(kit, RAJU[0]),
  );
  assert.deepEqual(
    salim.rows.map((r) => r.job_id),
    await expectedIds(kit, SALIM[0]),
  );
  assert.equal(raju.count, raju.rows.length);
  const salimIds = new Set(salim.rows.map((r) => r.job_id));
  assert.ok(
    raju.rows.every((r) => !salimIds.has(r.job_id)),
    "Raju never sees Salim's rows",
  );

  const confirmed = new Set(
    (await kit.db.query<{ id: number }>("SELECT id FROM job WHERE confirmed_at IS NOT NULL")).map(
      (r) => r.id,
    ),
  );
  for (const r of raju.rows) {
    assert.equal(r.stamp, confirmed.has(r.job_id) ? "employer" : "self");
    assert.ok(r.work && r.work.hi !== "" && r.work.en !== "", `job ${r.job_id} has a work pair`);
    assert.match(r.at, /Z$/);
  }
  assert.ok(raju.rows.some((r) => r.stamp === "employer"));
  assert.match(raju.passport_url, /^\/p\/[A-Za-z0-9_-]{24}$/);
  assert.equal(raju.passport_token, tokenOf(raju));
  // The token is made once and kept.
  assert.equal((await myWork(kit, await kit.login(...RAJU))).passport_url, raju.passport_url);
  assert.notEqual(salim.passport_url, raju.passport_url);
});

test("shop isolation: the solo shop and the team shop see only their own jobs", async () => {
  const kit = await makeKit();
  const imran = await myWork(kit, await kit.login(...IMRAN));
  assert.ok(imran.count > 0);
  assert.deepEqual(
    imran.rows.map((r) => r.job_id),
    await expectedIds(kit, IMRAN[0]),
  );
  assert.ok(
    imran.rows.every((r) => r.stamp === "self"),
    "a solo worker has no employer",
  );
  const raju = await myWork(kit, await kit.login(...RAJU));
  const imranIds = new Set(imran.rows.map((r) => r.job_id));
  assert.ok(raju.rows.every((r) => !imranIds.has(r.job_id)));
});

test("a job Raju finishes by voice lands on Raju as self, then employer after Meena's OK", async () => {
  const kit = await makeKit();
  const t = await kit.login(...RAJU);
  const before = (await myWork(kit, t)).count;
  for (const n of [3, 4, 5])
    await kit.say(t, { text: (SAMPLES[n - 1] as { latin: string }).latin });
  const after = await myWork(kit, t);
  assert.equal(after.count, before + 1);
  const row = after.rows[0];
  assert.ok(row);
  assert.deepEqual([row.customer, row.vehicle, row.stamp], ["Sharma ji", "Swift", "self"]);
  const meena = await kit.login(...MEENA);
  const ok = await kit.app.inject({
    method: "POST",
    url: `/api/jobs/${row.job_id}/confirm`,
    headers: { authorization: `Bearer ${meena}` },
    payload: { client_id: "ok-1" },
  });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal((await myWork(kit, t)).rows[0]?.stamp, "employer");
  // Meena did not do the work, so it is not on her list.
  assert.ok((await myWork(kit, meena)).rows.every((r) => r.job_id !== row.job_id));
});

test("passport_url uses LIVE_URL when it is set", async () => {
  const kit = await makeKit({ env: { LIVE_URL: "https://kaamkosh.example/" } });
  const w = await myWork(kit, await kit.login(...RAJU));
  assert.match(w.passport_url, /^https:\/\/kaamkosh\.example\/p\/[A-Za-z0-9_-]{24}$/);
});

test("the passport needs no session and leaks nothing private", async () => {
  const kit = await makeKit();
  const raju = await myWork(kit, await kit.login(...RAJU));
  const res = await get(kit, `/api/passport/${tokenOf(raju)}`);
  assert.equal(res.statusCode, 200, res.body);
  const p = JSON.parse(res.body) as Passport;
  assert.deepEqual(Object.keys(p).sort(), [
    "count",
    "counts",
    "name",
    "name_hi",
    "rows",
    "since_label",
    "trade",
  ]);
  assert.deepEqual([p.name, p.name_hi, p.count], ["Raju", "राजू", raju.count]);
  assert.deepEqual(
    { hi: p.trade.hi, en: p.trade.en },
    { hi: "गाड़ी मैकेनिक", en: "Vehicle technician" },
  );
  for (const r of p.rows)
    assert.deepEqual(Object.keys(r).sort(), ["at", "date_label", "stamp", "work"]);
  assert.deepEqual(
    p.rows.map((r) => [r.at, r.work, r.stamp]),
    raju.rows.map((r) => [r.at, r.work, r.stamp]),
  );

  // No customer, vehicle, plate or phone of the shop, nor any phone of a user, anywhere in the text. Places are
  // left out: a place can be a plain word ("दुकान") that a work line says too.
  const secrets = await kit.db.query<{ v: string }>(
    `SELECT v FROM (
       SELECT name AS v FROM customer UNION SELECT name_spoken FROM customer UNION SELECT phone FROM customer
       UNION SELECT label FROM machine UNION SELECT label_spoken FROM machine UNION SELECT plate FROM machine
       UNION SELECT phone FROM "user" UNION SELECT name FROM shop) x WHERE v IS NOT NULL AND length(v) > 2`,
  );
  assert.ok(secrets.length > 10);
  const amounts = (
    await kit.db.query<{ v: string }>(
      `SELECT total::text AS v FROM job WHERE total >= 100
       UNION SELECT amount::text FROM job_update WHERE amount >= 100`,
    )
  ).map((r) => r.v);
  assert.ok(amounts.length > 10);

  // Every seeded worker's passport, not only Raju's.
  for (const login of [IMRAN, MEENA, RAJU, SALIM, ["9000000005", "555555"] as const]) {
    const w = await myWork(kit, await kit.login(login[0], login[1]));
    const body = (await get(kit, `/api/passport/${tokenOf(w)}`)).body;
    for (const { v } of secrets)
      assert.ok(!body.includes(v), `${login[0]}'s passport shows "${v}"`);
    assert.ok(!/₹|rupay|रुपय/i.test(body), "no price");
    // Amounts are looked for in the words only: a timestamp or the count could hold the same digits.
    const q = JSON.parse(body) as Passport;
    const words = JSON.stringify([q.name, q.name_hi, q.trade, q.rows.map((r) => r.work)]);
    for (const a of amounts) assert.ok(!words.includes(a), `${login[0]}'s passport shows ${a}`);
  }
});

test("an unknown token and a revoked one get the same 404", async () => {
  const kit = await makeKit();
  const token = tokenOf(await myWork(kit, await kit.login(...RAJU)));
  const unknown = await get(kit, `/api/passport/${"A".repeat(24)}`);
  await kit.db.query(`UPDATE "user" SET passport_token = NULL WHERE passport_token = $1`, [token]);
  const revoked = await get(kit, `/api/passport/${token}`);
  const odd = await get(kit, "/api/passport/x'%20OR%201=1");
  const nul = await get(kit, `/api/passport/${"A".repeat(23)}%00`); // right length, a NUL: no 500
  for (const r of [unknown, revoked, odd, nul]) {
    assert.equal(r.statusCode, 404);
    assert.equal(r.body, unknown.body);
  }
  assert.deepEqual(JSON.parse(unknown.body), { error: "not_found" });
});

test("the sixth unknown token in a minute from one address gets 429; another address is still served", async () => {
  const kit = await makeKit();
  const token = tokenOf(await myWork(kit, await kit.login(...RAJU)));
  // Hits do not count.
  for (let i = 0; i < 8; i++)
    assert.equal((await get(kit, `/api/passport/${token}`, undefined, "10.0.0.9")).statusCode, 200);
  for (let i = 0; i < 5; i++)
    assert.equal(
      (await get(kit, `/api/passport/${"B".repeat(20)}${i}`, undefined, "10.0.0.9")).statusCode,
      404,
    );
  const sixth = await get(kit, `/api/passport/${"B".repeat(24)}`, undefined, "10.0.0.9");
  assert.equal(sixth.statusCode, 429);
  assert.deepEqual(JSON.parse(sixth.body), { error: "slow_down" });
  assert.equal((await get(kit, `/api/passport/${token}`, undefined, "10.0.0.8")).statusCode, 200);
  kit.clock.advance(61_000);
  assert.equal((await get(kit, `/api/passport/${token}`, undefined, "10.0.0.9")).statusCode, 200);
});

test("a new sign-up with no work gets an empty list and a valid, empty passport", async () => {
  const kit = await makeKit();
  const start = await kit.app.inject({
    method: "POST",
    url: "/api/signup",
    payload: { name: "Javed", mobile: "9876543210" },
  });
  const { otp } = JSON.parse(start.body) as { otp: string };
  const verify = await kit.app.inject({
    method: "POST",
    url: "/api/signup/verify",
    payload: { mobile: "9876543210", otp, kind: "solo" },
  });
  const { token } = JSON.parse(verify.body) as LoginResponse;
  const w = await myWork(kit, token);
  assert.deepEqual([w.count, w.rows], [0, []]);
  const p = JSON.parse((await get(kit, `/api/passport/${tokenOf(w)}`)).body) as Passport;
  assert.deepEqual(
    { ...p, trade: { hi: p.trade.hi, en: p.trade.en } },
    {
      name: "Javed",
      name_hi: "Javed",
      trade: { hi: "दूसरा काम", en: "Other work" },
      count: 0,
      counts: { employer: 0, self: 0 },
      since_label: null,
      rows: [],
    },
  );
});

test("/api/me/work needs a session", async () => {
  const kit = await makeKit({ seed: false });
  assert.equal((await get(kit, "/api/me/work")).statusCode, 401);
});
