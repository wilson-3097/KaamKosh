import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { BillMessage, Brief, Hints, TodayStrip } from "@kaamkosh/shared/types";
import { closeTestDb, IST_NOON, makeKit } from "../testkit.ts";
import { istDay } from "../time.ts";

after(closeTestDb);
type Kit = Awaited<ReturnType<typeof makeKit>>;
const get = (kit: Kit, token: string, url: string) =>
  kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } });
const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;

test("hints: per screen, both scripts, a bad screen is 400, a technician gets no assign hint", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const m = JSON.parse((await get(kit, meena, "/api/hints?screen=job")).body) as Hints;
  assert.ok(m.hints.length >= 3 && m.hints.every((x) => x.say.hi && x.say.en && x.why.en));
  assert.ok(m.hints.some((x) => /Raju/.test(x.say.en)));
  const r = JSON.parse((await get(kit, raju, "/api/hints?screen=job")).body) as Hints;
  assert.ok(!r.hints.some((x) => /Raju/.test(x.say.en)));
  assert.equal((await get(kit, meena, "/api/hints?screen=nope")).statusCode, 400);
  assert.equal((await get(kit, meena, "/api/hints?screen=first_run")).statusCode, 200);
});

test("brief: a line with counts, money for a manager, none for a technician", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const b = JSON.parse((await get(kit, meena, "/api/brief")).body) as Brief;
  assert.ok(b.pending_total !== null && b.say.length > 0);
  if (b.pending_total) assert.match(b.line?.en ?? "", /₹/);
  const r = JSON.parse((await get(kit, raju, "/api/brief")).body) as Brief;
  assert.equal(r.pending_total, null);
  assert.deepEqual(r.pending_jobs, []);
});

test("brief: a technician's counts leave out jobs they are not involved in", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const briefOf = async (t: string) => JSON.parse((await get(kit, t, "/api/brief")).body) as Brief;
  const [m0, r0] = [await briefOf(meena), await briefOf(raju)];
  const mine = JSON.parse((await get(kit, raju, "/api/jobs")).body).jobs as { id: number }[];
  const all = JSON.parse((await get(kit, meena, "/api/jobs")).body).jobs as {
    id: number;
    status: string;
  }[];
  const other = all.find((j) => j.status !== "completed" && !mine.some((m) => m.id === j.id));
  assert.ok(other);
  await kit.db.query("UPDATE job SET due_date = $2::date WHERE id = $1", [
    other.id,
    istDay(new Date(IST_NOON)),
  ]);
  assert.equal((await briefOf(raju)).due_today, r0.due_today);
  assert.equal((await briefOf(meena)).due_today, m0.due_today + 1);
});

test("today: counts a saved sentence, taps saved is four a sentence, no money for a technician", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const before = JSON.parse((await get(kit, meena, "/api/today")).body) as TodayStrip;
  assert.equal(before.taps_saved, before.sentences * 4);
  assert.ok(before.line.en.length > 0 && before.month.line.hi.length > 0);
  assert.equal((JSON.parse((await get(kit, raju, "/api/today")).body) as TodayStrip).money, null);
});

test("today: a technician counts only jobs they are involved in; a manager the shop; another shop none", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const todayOf = async (t: string) =>
    JSON.parse((await get(kit, t, "/api/today")).body) as TodayStrip;
  const [m0, r0] = [await todayOf(meena), await todayOf(raju)];
  const shopId = (
    await kit.db.query<{ shop_id: number }>(`SELECT shop_id FROM "user" WHERE phone = '9000000002'`)
  )[0]?.shop_id;
  const other = (
    await kit.db.query<{ id: number }>(
      "INSERT INTO shop (name, kind) VALUES ('Other', 'team') RETURNING id",
    )
  )[0]?.id;
  assert.ok(shopId && other);
  const add = (shop: number, number: number) =>
    kit.db.query("INSERT INTO job (shop_id, number, created_at) VALUES ($1, $2, $3)", [
      shop,
      number,
      new Date(kit.clock.get()),
    ]);
  await add(shopId, 99001); // in the shop, nobody's: a technician does not see it
  await add(other, 1); // another shop: nobody here sees it
  const [m1, r1] = [await todayOf(meena), await todayOf(raju)];
  assert.equal(m1.jobs_saved, m0.jobs_saved + 1);
  assert.equal(m1.month.jobs, m0.month.jobs + 1);
  assert.equal(r1.jobs_saved, r0.jobs_saved);
  assert.equal(r1.month.jobs, r0.month.jobs);
  assert.equal(r1.money, null);
});

test("bill: items and due in both scripts; not for a technician; 404 for an unknown job", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const jobs = JSON.parse((await get(kit, meena, "/api/jobs")).body).jobs as { id: number }[];
  const id = jobs[0]?.id;
  const b = JSON.parse(
    (await get(kit, meena, `/api/jobs/${id}/bill?kind=remind`)).body,
  ) as BillMessage;
  assert.equal(b.kind, "remind");
  assert.match(b.text.en, /Due: ₹/);
  assert.match(b.text.hi, /बाकी: ₹/);
  // wa_url needs a customer phone and a due amount, so use a job that has both
  const dueJobs = JSON.parse((await get(kit, meena, "/api/jobs")).body).jobs as {
    id: number;
    due_amount: number;
  }[];
  const dueId = dueJobs.find((j) => j.due_amount > 0)?.id;
  assert.ok(dueId);
  await kit.db.query(
    "UPDATE customer SET phone = '9876543210' WHERE id = (SELECT customer_id FROM job WHERE id = $1)",
    [dueId],
  );
  for (const [lang, re] of [
    ["kn", /ಬಾಕಿ: ₹/],
    ["bn", /বাকি: ₹/],
    ["ta", /பாக்கி: ₹/],
  ] as const) {
    const l = JSON.parse(
      (await get(kit, meena, `/api/jobs/${dueId}/bill?kind=remind&lang=${lang}`)).body,
    ) as BillMessage;
    const t = l.text[lang] as string;
    assert.match(t, re);
    assert.ok(l.wa_url);
    assert.ok(decodeURIComponent(l.wa_url).endsWith(t));
  }
  assert.equal(b.upi_url, null); // no UPI_ID in the test environment
  assert.equal((await get(kit, raju, `/api/jobs/${id}/bill`)).statusCode, 403);
  assert.equal((await get(kit, meena, "/api/jobs/99999/bill")).statusCode, 404);
});

test("today: money counts only payments received, not a pending note or a deleted job", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const money = async () =>
    (JSON.parse((await get(kit, meena, "/api/today")).body) as TodayStrip).money as number;
  const before = await money();
  const at = new Date(kit.clock.get()).toISOString();
  const rows = await kit.db.query<{ job: number; user: number }>(
    `SELECT j.id AS job, u.id AS user FROM job j JOIN "user" u ON u.shop_id = j.shop_id
      WHERE u.phone = '9000000002' AND j.deleted_at IS NULL ORDER BY j.id LIMIT 2`,
  );
  const [a, b] = rows;
  assert.ok(a && b);
  const add = (job: number, payment: string) =>
    kit.db.query(
      `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, payment, created_at)
       VALUES ($1, $2, 't', 700, 'payment', $3, $4)`,
      [job, a.user, payment, at],
    );
  await add(a.job, "pending");
  assert.equal(await money(), before, "a pending note is not money received");
  await add(b.job, "received");
  assert.equal(await money(), before + 700);
  await kit.db.query("UPDATE job SET deleted_at = $2 WHERE id = $1", [b.job, at]);
  assert.equal(await money(), before, "a deleted job's payment is not counted");
});
