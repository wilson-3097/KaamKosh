import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const json = <T>(res: { body: string }) => JSON.parse(res.body) as T;
const get = (kit: Kit, token: string, url: string) =>
  kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } });
const NEW = "9123456780";

async function newAccount(kit: Kit, mobile = NEW): Promise<string> {
  const res = await kit.app.inject({ method: "POST", url: "/api/login/otp", payload: { mobile } });
  assert.equal(res.statusCode, 200, res.body);
  const { otp, created } = json<{ otp: string; created?: boolean }>(res);
  assert.equal(created, true);
  return kit.login(mobile, otp);
}
const count = async (kit: Kit, table: string, where = "TRUE") =>
  Number(
    (await kit.db.query<{ n: string }>(`SELECT count(*) n FROM ${table} WHERE ${where}`))[0]?.n,
  );

const snapshot = async (kit: Kit) =>
  JSON.stringify([
    await kit.db.query(
      "SELECT number, total, paid, payment, status, complaint FROM job WHERE deleted_at IS NULL ORDER BY number",
    ),
    await kit.db.query("SELECT name FROM customer ORDER BY name"),
    await kit.db.query("SELECT amount, amount_kind FROM job_update ORDER BY job_id, id"),
  ]);

test("a new number gets the starter set once, however often it logs in", async () => {
  const kit = await makeKit({ seed: false });
  const token = await newAccount(kit);
  assert.equal(await count(kit, "customer"), 3);
  assert.equal(await count(kit, "job"), 4);
  const me = json<{ user: { name: string; trade: { id: string } }; shop: { kind: string } }>(
    await get(kit, token, "/api/me"),
  );
  assert.deepEqual(
    [me.user.name, me.user.trade.id, me.shop.kind],
    ["Rohit Yadav", "electrician", "solo"],
  );
  const first = await snapshot(kit);
  const otp = json<{ otp: string }>(
    await kit.app.inject({ method: "POST", url: "/api/login/otp", payload: { mobile: NEW } }),
  ).otp;
  await kit.login(NEW, otp);
  await kit.login(NEW, otp);
  assert.equal(await snapshot(kit), first);
  // another number gets a set of its own
  await newAccount(kit, "9123456781");
  assert.equal(await count(kit, "job"), 8);
});

test("a job the tester adds stays beside the starter jobs; a removed sample job stays removed", async () => {
  const kit = await makeKit({ seed: false });
  await newAccount(kit);
  const [me] = await kit.db.query<{ shop_id: number; id: number; otp: string }>(
    'SELECT shop_id, id, otp FROM "user"',
  );
  await kit.db.query("INSERT INTO job (shop_id, number, created_by) VALUES ($1, 9, $2)", [
    me?.shop_id,
    me?.id,
  ]);
  await kit.db.query("UPDATE job SET deleted_at = now() WHERE number = 1");
  await kit.db.query(`UPDATE "user" SET name = 'Ravi' WHERE id = $1`, [me?.id]);
  await kit.login(NEW, me?.otp as string);
  await kit.login(NEW, me?.otp as string);
  const live = await kit.db.query<{ number: number }>(
    "SELECT number FROM job WHERE deleted_at IS NULL ORDER BY number",
  );
  assert.deepEqual(
    live.map((j) => j.number),
    [2, 3, 4, 9],
  );
  assert.equal(await count(kit, "customer"), 3);
  assert.equal(await count(kit, '"user"', "name = 'Ravi'"), 1);
});

test("two first logins of one number at once make one starter set", async () => {
  const kit = await makeKit({ seed: false });
  const first = () =>
    kit.app.inject({ method: "POST", url: "/api/login/otp", payload: { mobile: NEW } });
  const res = await Promise.all([first(), first()]);
  assert.ok(
    res.every((r) => r.statusCode === 200),
    res.map((r) => r.body).join(),
  );
  assert.equal(await count(kit, '"user"'), 1);
  assert.equal(await count(kit, "job"), 4);
  assert.equal(await count(kit, "customer"), 3);
});

test("the starter money is sensible on Home, Pending and the jobs", async () => {
  const kit = await makeKit({ seed: false });
  const token = await newAccount(kit);
  const jobs = await kit.db.query<{ total: number; paid: number; payment: string; status: string }>(
    "SELECT total, paid, payment, status FROM job ORDER BY number",
  );
  assert.deepEqual(
    jobs.map((j) => [j.total, j.paid, j.payment, j.status]),
    [
      [800, 800, "received", "completed"],
      [2500, 1000, "partial", "completed"],
      [1800, 1800, "received", "completed"],
      [350, 350, "received", "completed"],
    ],
  );
  const summary = json<{ kind: string; pending: number; pending_jobs: unknown[] }>(
    await get(kit, token, "/api/summary"),
  );
  assert.deepEqual([summary.kind, summary.pending, summary.pending_jobs.length], ["solo", 1500, 1]);
  const hisaab = await get(kit, token, "/api/hisaab");
  assert.equal(hisaab.statusCode, 200, hisaab.body);
  const cost = await kit.db.query<{ amount: number }>(
    "SELECT amount FROM job_update WHERE amount_kind = 'cost'",
  );
  assert.deepEqual(
    cost.map((c) => c.amount),
    [600],
  );
});

test("a sample job removes with the normal remove flow", async () => {
  const kit = await makeKit({ seed: false });
  const token = await newAccount(kit);
  const [job] = await kit.db.query<{ id: number }>("SELECT id FROM job WHERE number = 2");
  const res = await kit.app.inject({
    method: "DELETE",
    url: `/api/jobs/${job?.id}?client_id=sample-remove-1`,
    headers: { authorization: `Bearer ${token}` },
  });
  assert.ok(res.statusCode < 300, res.body);
  assert.equal(await count(kit, "job", "deleted_at IS NULL"), 3);
  assert.equal(json<{ pending: number }>(await get(kit, token, "/api/summary")).pending, 0);
});

test("seeded logins have no starter data", async () => {
  const kit = await makeKit();
  assert.equal(await count(kit, "job_update", "source = 'starter'"), 0);
  assert.equal(await count(kit, "customer", "name LIKE 'Sample - %'"), 0);
  await newAccount(kit);
  assert.equal(await count(kit, "customer", "name LIKE 'Sample - %'"), 3);
  const before = await count(kit, "job");
  const imran = await kit.login("9000000001", "111111");
  await kit.login("9000000001", "111111");
  assert.equal(await count(kit, "job"), before);
  const jobs = json<{ jobs: unknown[] }>(await get(kit, imran, "/api/jobs"));
  assert.ok(jobs.jobs.length > 4);
});
