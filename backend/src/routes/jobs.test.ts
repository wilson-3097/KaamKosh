import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, JobSummary } from "@kaamkosh/shared/types";
import { closeTestDb, IST_0001, type Kit, makeKit } from "../testkit.ts";
import { addDays } from "../time.ts";

after(closeTestDb);

const RAJU = ["9000000003", "3333"] as const;
const IMRAN = ["9000000001", "1111"] as const;

async function jobs(kit: Kit, token: string): Promise<JobSummary[]> {
  const res = await kit.app.inject({
    method: "GET",
    url: "/api/jobs",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(res.statusCode, 200);
  return (JSON.parse(res.body) as { jobs: JobSummary[] }).jobs;
}
const get = (kit: Kit, token: string | null, url: string) =>
  kit.app.inject({
    method: "GET",
    url,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
async function idOf(kit: Kit, token: string, number: number): Promise<number> {
  const j = (await jobs(kit, token)).find((x) => x.number === number);
  assert.ok(j, `job ${number}`);
  return j.id;
}

test("a technician sees the whole shop, open jobs first, and job 141 as seeded", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  const list = await jobs(kit, token);
  assert.equal(list.length, 25);
  assert.ok(list.slice(0, 7).every((j) => j.status !== "completed"));
  assert.ok(list.slice(7).every((j) => j.status === "completed"));
  const j141 = list.find((j) => j.number === 141);
  assert.deepEqual(
    { ...j141, id: 0 },
    {
      id: 0,
      number: 141,
      customer: "Sharma ji",
      customer_hi: "शर्मा जी",
      vehicle: "Swift",
      vehicle_hi: "स्विफ्ट",
      plate_last4: "1234",
      status: "new",
      total: 0,
      payment: null,
      due: "2026-11-29",
      is_repeat: true,
      assignee: "Raju",
      assignee_hi: "राजू",
      overdue: false,
      confirmed: false,
      completed_at: null,
    },
  );
});

test("overdue, confirmed, due and completed_at read as the design says", async () => {
  const kit = await makeKit();
  const list = await jobs(kit, await kit.login(...RAJU));
  assert.deepEqual(
    list
      .filter((j) => j.overdue)
      .map((j) => j.number)
      .sort(),
    [136, 139],
  );
  for (const j of list) {
    assert.equal(j.confirmed, j.number >= 117 && j.number <= 132, `job ${j.number}`);
    if (j.due) assert.match(j.due, /^\d{4}-\d\d-\d\d$/);
    assert.ok(j.completed_at === null || j.completed_at.endsWith("Z"));
  }
});

test("at the next India midnight, the jobs due today become overdue", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  kit.clock.set(IST_0001);
  const overdue = (await jobs(kit, token))
    .filter((j) => j.overdue)
    .map((j) => j.number)
    .sort();
  assert.deepEqual(overdue, [135, 136, 139, 140]);
});

test("the day Imran's jobs are listed newest first with no vehicle or assignee", async () => {
  const kit = await makeKit();
  const list = await jobs(kit, await kit.login(...IMRAN));
  assert.equal(list.length, 12);
  assert.ok(list.every((j) => j.vehicle === null && j.assignee === null));
  const numbers = list.map((j) => j.number);
  assert.deepEqual(
    numbers,
    [...numbers].sort((a, b) => b - a),
  );
});

test("a job page carries the complaint and a newest-first timeline", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  const res = await get(kit, token, `/api/jobs/${await idOf(kit, token, 139)}`);
  assert.equal(res.statusCode, 200);
  const d = JSON.parse(res.body) as JobDetail;
  assert.equal(d.job.complaint, "chain dheeli hai");
  const first = d.timeline[0];
  assert.deepEqual(
    [first?.needs, first?.amount, first?.amount_kind, first?.author],
    ["chain set", 1800, "estimate", "Deepak"],
  );
});

test("an id from another shop, another kit or nowhere is the same 404", async () => {
  const kit = await makeKit({ seed: "all" });
  const raju = await kit.login(...RAJU);
  const imran = await kit.login(...IMRAN);
  const imranJob = await idOf(kit, imran, 1);
  const kitRaju = await kit.login("9000020001", "7201");
  const kitJob = await idOf(kit, kitRaju, 141);
  const bodies = new Set<string>();
  for (const id of [imranJob, kitJob, 999999, 2_147_483_648]) {
    const res = await get(kit, raju, `/api/jobs/${id}`);
    assert.equal(res.statusCode, 404, `id ${id}`);
    bodies.add(res.body);
  }
  assert.deepEqual([...bodies], ['{"error":"not_found"}']);
});

test("a malformed id is a 400", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  for (const id of ["abc", "1.5", "-1"])
    assert.equal((await get(kit, token, `/api/jobs/${id}`)).statusCode, 400, id);
});

test("neither route works without a token", async () => {
  const kit = await makeKit();
  assert.equal((await get(kit, null, "/api/jobs")).statusCode, 401);
  assert.equal((await get(kit, null, "/api/jobs/1")).statusCode, 401);
});

test("a deleted job leaves the list and its page is a 404", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  const id = await idOf(kit, token, 141);
  await kit.db.query("UPDATE job SET deleted_at = now(), deleted_by = 1 WHERE id = $1", [id]);
  assert.equal((await jobs(kit, token)).length, 24);
  assert.equal((await get(kit, token, `/api/jobs/${id}`)).statusCode, 404);
});

test("a removed update stays in the timeline with who removed it", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  const id = await idOf(kit, token, 139);
  await kit.db.query(
    `UPDATE job_update SET deleted_at = now(), deleted_by = (SELECT id FROM "user" WHERE name = 'Raju' LIMIT 1) WHERE job_id = $1`,
    [id],
  );
  const d = JSON.parse((await get(kit, token, `/api/jobs/${id}`)).body) as JobDetail;
  assert.equal(d.timeline[0]?.deleted_by, "Raju");
  assert.equal(d.timeline[0]?.deleted_by_hi, "राजू");
  assert.ok(d.timeline[0]?.deleted_at?.endsWith("Z"));
});

test("two shops with the same job numbers have different ids", async () => {
  const kit = await makeKit({ seed: "all" });
  const a = await jobs(kit, await kit.login(...RAJU));
  const b = await jobs(kit, await kit.login("9000020002", "7202"));
  assert.deepEqual(a.map((j) => j.number).sort(), b.map((j) => j.number).sort());
  assert.ok(a.every((j) => !b.some((x) => x.id === j.id)));
});

test("a due date is plain calendar text", async () => {
  const kit = await makeKit();
  const j141 = (await jobs(kit, await kit.login(...RAJU))).find((j) => j.number === 141);
  assert.equal(j141?.due, addDays("2026-11-28", 1));
});

test("names and the place come in both scripts; a name with no Devanagari form is itself in both (D4)", async () => {
  const kit = await makeKit({ seed: "all" });
  const imran = await kit.login(...IMRAN);
  const sharma = (await jobs(kit, imran)).find((j) => j.customer === "Sharma ji");
  assert.ok(sharma);
  const d = JSON.parse((await get(kit, imran, `/api/jobs/${sharma.id}`)).body) as JobDetail;
  assert.deepEqual(
    [
      d.job.customer_hi,
      d.job.place,
      d.job.place_hi,
      d.timeline[0]?.author,
      d.timeline[0]?.author_hi,
    ],
    ["शर्मा जी", "Sector 12", "सेक्टर 12", "Imran", "इमरान"],
  );

  const raju = await kit.login(...RAJU);
  const id = await idOf(kit, raju, 139);
  await kit.db.query(
    "UPDATE customer SET name = 'Ronald', name_spoken = NULL WHERE id = (SELECT customer_id FROM job WHERE id = $1)",
    [id],
  );
  await kit.db.query(
    "UPDATE machine SET label_spoken = NULL WHERE id = (SELECT machine_id FROM job WHERE id = $1)",
    [id],
  );
  const j = (await jobs(kit, raju)).find((x) => x.id === id);
  assert.deepEqual([j?.customer_hi, j?.vehicle_hi], ["Ronald", "Splendor"]);
  const page = JSON.parse((await get(kit, raju, `/api/jobs/${id}`)).body) as JobDetail;
  assert.deepEqual([page.job.place, page.job.place_hi], [null, null]);
});
