// The web Home routes: the day of the solo owner and the manager, a technician's Home and requests.
// Roles, tenancy (no other shop's rows), and a technician never reading money.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type {
  HomeDay,
  JobList,
  ManagerSummary,
  SayResponse,
  TechHome,
  TechRequests,
} from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const; // solo
const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician
const SALIM = ["9000000004", "444444"] as const; // technician
const DEEPAK = ["9000000005", "555555"] as const; // technician
const KIT1_MEENA = ["9000030001", "730001"] as const; // another shop's manager (seed "all")

const get = (kit: Kit, token: string | null, url: string) =>
  kit.app.inject({
    method: "GET",
    url,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
const json = async <T>(kit: Kit, token: string, url: string) => {
  const r = await get(kit, token, url);
  assert.equal(r.statusCode, 200, `${url}: ${r.body}`);
  return JSON.parse(r.body) as T;
};
const userId = async (kit: Kit, phone: string) =>
  (await kit.db.query<{ id: number }>(`SELECT id FROM "user" WHERE phone = $1`, [phone]))[0]
    ?.id as number;

/** Meena makes a job and says a bill, a cost and a payment, all of which a technician must never read. */
async function moneyJob(kit: Kit, manager: string): Promise<number> {
  const made = await kit.say(manager, { text: "naya job Gupta ji ki scooter, chain loose" });
  const jobId = made.card?.kind === "saved" ? made.card.job.id : 0;
  const page = { screen: "job", job_id: String(jobId) };
  await kit.say(manager, { ...page, text: "chain badli, 7771 liye" });
  await kit.say(manager, { ...page, text: "saaman 3331 ka aaya" });
  await kit.say(manager, { ...page, text: "1119 mile" });
  return jobId;
}

test("home/day: the feed, the totals, who owes, jobs with no bill", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  // the seeded world already has money in and out today: the new job adds to it
  const before = (await json<HomeDay>(kit, meena, "/api/home/day")).totals;
  const jobId = await moneyJob(kit, meena);
  // the bill said "paid"; make it owed, so it shows under who owes
  await kit.db.query(`UPDATE job SET payment = 'pending', paid = 0 WHERE id = $1`, [jobId]);
  const d = await json<HomeDay>(kit, meena, "/api/home/day");
  assert.equal(d.day, "2026-11-28");
  const mine = d.feed.filter((f) => f.job_id === jobId);
  const kinds = new Set(mine.map((f) => f.kind));
  for (const k of ["job_new", "bill", "cost", "payment"] as const)
    assert.ok(kinds.has(k), `feed has ${k}: ${[...kinds]}`);
  assert.equal(mine.find((f) => f.kind === "bill")?.amount, 7771);
  assert.equal(d.totals.money_in, before.money_in + 1119);
  assert.equal(d.totals.money_out, before.money_out + 3331);
  assert.ok(d.totals.jobs_new >= 1);
  assert.deepEqual(
    d.feed.map((f) => f.at),
    d.feed.map((f) => f.at).sort(),
    "oldest first",
  );
  const owed = d.owed.find((o) => o.job_id === jobId);
  assert.equal(owed?.total, 7771);
  assert.equal(owed?.oldest_days, 0);
  assert.ok(d.owed.every((o, i) => i === 0 || (d.owed[i - 1]?.oldest_days ?? 0) >= o.oldest_days));
  assert.ok(d.no_bill.every((j) => j.status === "completed" && j.total === 0));
  assert.ok(d.upcoming.every((j) => j.status !== "completed"));
  // the same data over ETag: a second identical call is a 304
  const first = await get(kit, meena, "/api/home/day");
  const again = await kit.app.inject({
    method: "GET",
    url: "/api/home/day",
    headers: { authorization: `Bearer ${meena}`, "if-none-match": String(first.headers.etag) },
  });
  assert.equal(again.statusCode, 304);
});

test("home/day: solo reads it, a technician is 403, no token is 401", async () => {
  const kit = await makeKit();
  const imran = await kit.login(...IMRAN);
  const raju = await kit.login(...RAJU);
  await json<HomeDay>(kit, imran, "/api/home/day");
  assert.equal((await get(kit, raju, "/api/home/day")).statusCode, 403);
  assert.equal((await get(kit, null, "/api/home/day")).statusCode, 401);
});

test("home/day: another shop's rows never show", async () => {
  const kit = await makeKit({ seed: "all" });
  const meena = await kit.login(...KIT1_MEENA);
  await moneyJob(kit, meena);
  const shopId = (
    await kit.db.query<{ shop_id: number }>(`SELECT shop_id FROM "user" WHERE phone = $1`, [
      KIT1_MEENA[0],
    ])
  )[0]?.shop_id;
  const d = await json<HomeDay>(kit, meena, "/api/home/day");
  const ids = [
    ...d.feed.map((f) => f.job_id),
    ...d.owed.map((o) => o.job_id),
    ...d.no_bill.map((j) => j.id),
    ...d.upcoming.map((j) => j.id),
  ];
  assert.ok(ids.length > 0);
  const foreign = await kit.db.query(`SELECT id FROM job WHERE id = ANY($1) AND shop_id <> $2`, [
    ids,
    shopId,
  ]);
  assert.equal(foreign.length, 0);
  const s = await json<ManagerSummary>(kit, meena, "/api/summary");
  const techs = await kit.db.query<{ id: number }>(`SELECT id FROM "user" WHERE shop_id <> $1`, [
    shopId,
  ]);
  assert.ok(s.by_technician.every((t) => !techs.some((x) => x.id === t.id)));
});

test("summary: shop profit, and each technician's current job or idle time", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const jobId = await moneyJob(kit, meena);
  const raju = await userId(kit, RAJU[0]);
  const salim = await userId(kit, SALIM[0]);
  // Raju is mid-job; Salim finished one at noon and has nothing since
  await kit.db.query(`UPDATE job SET assigned_to = $1, status = 'in_progress' WHERE id = $2`, [
    raju,
    jobId,
  ]);
  await kit.db.query(`UPDATE job SET status = 'new' WHERE assigned_to IN ($1, $2) AND id <> $3`, [
    raju,
    salim,
    jobId,
  ]);
  await kit.db.query(`UPDATE job SET assigned_to = NULL WHERE assigned_to = $1`, [salim]);
  const { id: done } = (
    await kit.db.query<{ id: number }>(
      `INSERT INTO job (shop_id, number, assigned_to, status, completed_at, total)
       SELECT shop_id, 9001, id, 'completed', $2, 500 FROM "user" WHERE id = $1 RETURNING id`,
      [salim, kit.clock.get()],
    )
  )[0] as { id: number };
  assert.ok(done > 0);
  const s = await json<ManagerSummary>(kit, meena, "/api/summary");
  assert.equal(s.profit?.month, "2026-11");
  assert.equal(typeof s.profit?.amount, "number");
  const r = s.by_technician.find((t) => t.id === raju);
  assert.ok(r?.current_job, "Raju has a current job");
  assert.equal(r.current_job.job_id, jobId);
  assert.equal(r.idle_since, null);
  const sl = s.by_technician.find((t) => t.id === salim);
  assert.equal(sl?.current_job, null);
  assert.ok(sl?.idle_since);
  const dp = s.by_technician.find((t) => t.id !== raju && t.id !== salim);
  assert.equal(dp?.idle_since === null || typeof dp?.idle_since === "string", true);
});

test("jobs?bill=none: managers filter to jobs with no bill, a technician's money-blind list is unchanged", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  await moneyJob(kit, meena);
  const all = await json<JobList>(kit, meena, "/api/jobs");
  const none = await json<JobList>(kit, meena, "/api/jobs?bill=none");
  assert.ok(none.jobs.length < all.jobs.length);
  assert.ok(none.jobs.every((j) => j.total === 0));
  assert.equal((await get(kit, meena, "/api/jobs?bill=some")).statusCode, 400);
  const t = await json<JobList>(kit, raju, "/api/jobs");
  const tn = await json<JobList>(kit, raju, "/api/jobs?bill=none");
  assert.deepEqual(
    tn.jobs.map((j) => j.id),
    t.jobs.map((j) => j.id),
  );
});

/** A cost request from Raju on a job: an estimate with a need, which a team shop asks Meena to answer. */
async function request(kit: Kit, jobId: number, by: string): Promise<number> {
  const rows = await kit.db.query<{ id: number }>(
    `INSERT INTO job_update (job_id, user_id, transcript, needs, amount, amount_kind, created_at)
     VALUES ($1, $2, 'naya tyre chahiye, 8000', 'naya tyre', 8000, 'estimate', $3) RETURNING id`,
    [jobId, await userId(kit, by), kit.clock.get()],
  );
  return (rows[0] as { id: number }).id;
}

test("me/home: a technician's jobs, with no money anywhere, and other roles are 403", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const salim = await kit.login(...SALIM);
  const imran = await kit.login(...IMRAN);
  const jobId = await moneyJob(kit, meena);
  await kit.db.query(
    `UPDATE job SET assigned_to = $1, status = 'in_progress', visit_time = '16:30' WHERE id = $2`,
    [await userId(kit, RAJU[0]), jobId],
  );
  await request(kit, jobId, RAJU[0]);
  const body = (await get(kit, raju, "/api/me/home")).body;
  assert.doesNotMatch(body, /\b(7771|3331|1119|8000)\b|₹|rupee|rupaye|profit/i);
  assert.doesNotMatch(
    body,
    /"(amount|total|cost|paid|advance|due_amount|profit|payment|owed)":/,
    "no money key",
  );
  const h = JSON.parse(body) as TechHome;
  const mine = h.jobs.find((j) => j.job_id === jobId);
  assert.ok(mine, "my job is on my Home");
  assert.equal(mine.status, "in_progress");
  assert.equal(mine.address, null);
  assert.equal(mine.visit_time, "16:30");
  assert.equal(h.current?.status, "in_progress");
  assert.ok(mine.needs_update);
  assert.ok(h.counts.requests_open >= 1);
  assert.equal(h.counts.today, h.jobs.length);
  assert.equal(h.week.length, 7);
  assert.equal(h.week[6]?.day, h.day);
  // another technician sees none of it; manager and solo are not technicians
  const other = await json<TechHome>(kit, salim, "/api/me/home");
  assert.ok(!other.jobs.some((j) => j.job_id === jobId));
  const sum = await json<ManagerSummary>(kit, raju, "/api/summary");
  assert.equal(sum.profit, null, "a technician's summary has no profit");
  assert.equal((await get(kit, meena, "/api/me/home")).statusCode, 403);
  assert.equal((await get(kit, imran, "/api/me/home")).statusCode, 403);
  assert.equal((await get(kit, null, "/api/me/home")).statusCode, 401);
});

test("me/home: needs_update clears once the technician says a finding today; minutes add up", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const jobId = await moneyJob(kit, meena);
  const rid = await userId(kit, RAJU[0]);
  await kit.db.query(`UPDATE job SET assigned_to = $1, status = 'in_progress' WHERE id = $2`, [
    rid,
    jobId,
  ]);
  const up = await kit.db.query<{ id: number }>(
    `INSERT INTO job_update (job_id, user_id, transcript, work_done, amount, amount_kind, created_at)
     VALUES ($1, $2, 'brake pad lagaye', 'brake pad lagaye', 900, 'charged', $3) RETURNING id`,
    [jobId, rid, kit.clock.get()],
  );
  await kit.db.query(
    `INSERT INTO job_item (job_id, update_id, description, amount, minutes) VALUES ($1, $2, 'pads', 900, 120)`,
    [jobId, (up[0] as { id: number }).id],
  );
  const h = await json<TechHome>(kit, raju, "/api/me/home");
  const mine = h.jobs.find((j) => j.job_id === jobId);
  assert.equal(mine?.needs_update, false);
  assert.equal(mine?.minutes_spent, 120);
  assert.ok(mine?.last_update?.text?.en);
});

test("me/requests: my requests and their answers, no amount; others' requests and other roles stay out", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const deepak = await kit.login(...DEEPAK);
  const jobId = await moneyJob(kit, meena);
  const base = (await json<TechRequests>(kit, raju, "/api/me/requests")).requests.length;
  const baseDeepak = (await json<TechRequests>(kit, deepak, "/api/me/requests")).requests.length;
  const mineId = await request(kit, jobId, RAJU[0]);
  await request(kit, jobId, DEEPAK[0]);
  const before = await json<TechRequests>(kit, raju, "/api/me/requests");
  assert.equal(before.requests.length, base + 1);
  assert.equal(before.requests[0]?.decision, "pending");
  assert.equal(before.requests[0]?.update_id, mineId);
  const decided: SayResponse = (
    await kit.app.inject({
      method: "POST",
      url: `/api/updates/${mineId}/decision`,
      headers: { authorization: `Bearer ${meena}` },
      payload: { client_id: randomUUID(), decision: "sent_back", reason: "wrong_amount" },
    })
  ).json();
  assert.ok(decided);
  const res = await get(kit, raju, "/api/me/requests");
  assert.doesNotMatch(res.body, /8000|"amount"|₹/);
  const after = (JSON.parse(res.body) as TechRequests).requests;
  assert.equal(after.length, base + 1);
  assert.equal(after[0]?.decision, "sent_back");
  assert.equal(after[0]?.reason, "wrong_amount");
  assert.equal(after[0]?.decided_by, "Meena");
  assert.equal(
    (await json<TechRequests>(kit, deepak, "/api/me/requests")).requests.length,
    baseDeepak + 1,
  );
  assert.equal((await get(kit, meena, "/api/me/requests")).statusCode, 403);
  assert.equal((await get(kit, null, "/api/me/requests")).statusCode, 401);
});
