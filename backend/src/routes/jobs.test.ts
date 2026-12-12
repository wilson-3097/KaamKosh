import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail, JobSummary } from "@kaamkosh/shared/types";
import { closeTestDb, IST_0001, type Kit, makeKit } from "../testkit.ts";
import { addDays } from "../time.ts";

after(closeTestDb);

const RAJU = ["9000000003", "333333"] as const;
const IMRAN = ["9000000001", "111111"] as const;
const MEENA = ["9000000002", "222222"] as const;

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

test("every job row carries its display strings, made by the backend", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  const j141 = (await jobs(kit, token)).find((j) => j.number === 141) as JobSummary;
  assert.equal(j141.labels.title.en, "141 Sharma ji · Swift");
  assert.equal(j141.labels.total, "");
  assert.equal(j141.labels.status.en, "New");
  assert.deepEqual(j141.labels.due?.en, "Tomorrow");
  assert.match(j141.labels.time, /^\d\d:\d\d$/);
  assert.ok(j141.labels.day.en.length > 0);
});

test("a manager sees the whole shop, open jobs first, and job 141 as seeded", async () => {
  const kit = await makeKit();
  const token = await kit.login(...MEENA);
  const list = await jobs(kit, token);
  assert.equal(list.length, 47);
  assert.ok(list.slice(0, 9).every((j) => j.status !== "completed"));
  assert.ok(list.slice(9).every((j) => j.status === "completed"));
  const j141 = list.find((j) => j.number === 141);
  assert.deepEqual(
    { ...j141, id: 0, customer_id: 0, labels: null },
    {
      id: 0,
      customer_id: 0,
      labels: null,
      number: 141,
      customer: "Sharma ji",
      customer_hi: "शर्मा जी",
      vehicle: "Swift",
      vehicle_hi: "स्विफ्ट",
      plate_last4: "1234",
      place: null,
      place_hi: null,
      status: "new",
      total: 0,
      payment: null,
      paid: 0,
      advance: 0,
      due_amount: 0,
      owed: false,
      cost: 0,
      profit: null,
      visit_time: null,
      due: "2026-11-29",
      is_repeat: true,
      assignee: "Raju",
      assignee_hi: "राजू",
      overdue: false,
      confirmed: false,
      confirmed_by: null,
      confirmed_by_hi: null,
      confirmed_at: null,
      completed_at: null,
      created_at: "2026-11-28T04:30:00.000Z",
      at: "2026-11-28T04:30:00.000Z", // created 2 hours before the seed, no update yet
      work: { hi: "ब्रेक से आवाज़ आ रही है", en: "Noise from the brakes" }, // no update: the complaint
    },
  );
});

test("created_at is when the job was logged: a later update moves `at`, never `created_at`", async () => {
  const kit = await makeKit({ seed: "all" });
  const list = await jobs(kit, await kit.login(...MEENA));
  assert.ok(list.every((j) => Date.parse(j.created_at) <= Date.parse(j.at)));
  assert.ok(list.some((j) => j.created_at !== j.at));
});

test("a row carries its latest work line, latest activity and who confirmed it (B1, J1, H3)", async () => {
  const kit = await makeKit({ seed: "all" });
  const list = await jobs(kit, await kit.login(...MEENA));
  const j139 = list.find((j) => j.number === 139);
  assert.deepEqual(j139?.work, { hi: "चेन सेट चाहिए", en: "Needs a chain set" });
  const j136 = list.find((j) => j.number === 136);
  assert.deepEqual(j136?.work, { hi: "गैस लीक मिली", en: "Found a gas leak" });
  const j135 = list.find((j) => j.number === 135);
  assert.deepEqual(j135?.work, { hi: "गाड़ी बंद हो जाती है", en: "The vehicle keeps stalling" });
  for (const j of list) assert.ok(j.at.endsWith("Z"), `job ${j.number}`);
  const j117 = list.find((j) => j.number === 117);
  assert.deepEqual([j117?.confirmed_by, j117?.confirmed_by_hi], ["Meena", "मीना"]);
  assert.ok(j117?.confirmed_at && j117.completed_at && j117.confirmed_at > j117.completed_at);
  assert.equal(j117?.at, j117?.completed_at);

  const imran = await jobs(kit, await kit.login(...IMRAN));
  assert.deepEqual(imran[0]?.work, { hi: "इन्वर्टर चाहिए", en: "Needs an inverter" }); // Patil ji, the newest
  assert.ok(imran.every((j) => j.work !== null && j.confirmed_by === null));
});

test("overdue, confirmed, due and completed_at read as the design says", async () => {
  const kit = await makeKit();
  const list = await jobs(kit, await kit.login(...MEENA));
  assert.deepEqual(
    list
      .filter((j) => j.overdue)
      .map((j) => j.number)
      .sort(),
    [136, 139],
  );
  for (const j of list) {
    assert.equal(j.confirmed, j.number >= 97 && j.number <= 132, `job ${j.number}`);
    if (j.due) assert.match(j.due, /^\d{4}-\d\d-\d\d$/);
    assert.ok(j.completed_at === null || j.completed_at.endsWith("Z"));
  }
});

test("at the next India midnight, the jobs due today become overdue", async () => {
  const kit = await makeKit();
  const token = await kit.login(...MEENA);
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
  assert.equal(list.length, 41);
  assert.ok(list.every((j) => j.vehicle === null && j.assignee === null));
  const numbers = list.map((j) => j.number);
  assert.deepEqual(
    numbers,
    [...numbers].sort((a, b) => b - a),
  );
});

test("a job page carries the complaint and a newest-first timeline", async () => {
  const kit = await makeKit();
  const token = await kit.login(...MEENA);
  const res = await get(kit, token, `/api/jobs/${await idOf(kit, token, 139)}`);
  assert.equal(res.statusCode, 200);
  const d = JSON.parse(res.body) as JobDetail;
  assert.equal(d.job.complaint, "chain dheeli hai");
  const first = d.timeline[0];
  // the manager sees the figure Deepak said (technicianMoney.api.test.ts covers what a technician reads)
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
  const kitRaju = await kit.login("9000020001", "720001");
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
  const token = await kit.login(...MEENA);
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
  const token = await kit.login(...MEENA);
  const id = await idOf(kit, token, 141);
  await kit.db.query("UPDATE job SET deleted_at = now(), deleted_by = 1 WHERE id = $1", [id]);
  assert.equal((await jobs(kit, token)).length, 46);
  assert.equal((await get(kit, token, `/api/jobs/${id}`)).statusCode, 404);
});

test("a removed update stays in the timeline with who removed it", async () => {
  const kit = await makeKit();
  const token = await kit.login(...MEENA);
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
  const a = await jobs(kit, await kit.login(...MEENA));
  const b = await jobs(kit, await kit.login("9000030002", "730002"));
  assert.deepEqual(a.map((j) => j.number).sort(), b.map((j) => j.number).sort());
  assert.ok(a.every((j) => !b.some((x) => x.id === j.id)));
});

test("a due date is plain calendar text", async () => {
  const kit = await makeKit();
  const j141 = (await jobs(kit, await kit.login(...MEENA))).find((j) => j.number === 141);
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

  const raju = await kit.login(...MEENA);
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

test("a cost request's answer reads on its timeline item (I1, I2)", async () => {
  const kit = await makeKit();
  const token = await kit.login(...MEENA);
  const id = await idOf(kit, token, 139);
  const page = async () =>
    (JSON.parse((await get(kit, token, `/api/jobs/${id}`)).body) as JobDetail).timeline[0];
  const t = await page();
  assert.deepEqual(
    [t?.decision, t?.reason, t?.decided_by, t?.decided_by_hi, t?.decided_at],
    ["pending", null, null, null, null],
  );
  await kit.db.query(
    `UPDATE job_update SET decision = 'sent_back', reason = 'wrong_amount', decided_at = now(),
            decided_by = (SELECT id FROM "user" WHERE name = 'Meena' LIMIT 1) WHERE job_id = $1`,
    [id],
  );
  const d = await page();
  assert.deepEqual(
    [d?.decision, d?.reason, d?.decided_by, d?.decided_by_hi],
    ["sent_back", "wrong_amount", "Meena", "मीना"],
  );
});

test("GET /api/jobs is the session check and ONE list statement, for a shop and a solo worker (P1 item 4)", async () => {
  const kit = await makeKit();
  for (const [mobile, otp, calls] of [
    [...RAJU, 3], // a technician's list adds the one "which jobs are mine" statement
    [...IMRAN, 2],
  ] as const) {
    const token = await kit.login(mobile, otp);
    const seen: string[] = [];
    const query = kit.db.query;
    kit.db.query = ((text: string, params?: unknown[]) => {
      seen.push(text);
      return query.call(kit.db, text, params);
    }) as typeof query;
    try {
      await jobs(kit, token);
    } finally {
      kit.db.query = query;
    }
    assert.equal(seen.length, calls, seen.join("\n---\n"));
    assert.match(seen[0] ?? "", /FROM session s/);
  }
});

test("a job page lists the customer's earlier jobs, newest first, never itself", async () => {
  const kit = await makeKit();
  const token = await kit.login(...RAJU);
  const list = await jobs(kit, token);
  const j141 = list.find((j) => j.number === 141) as JobSummary;
  const res = await kit.app.inject({
    method: "GET",
    url: `/api/jobs/${j141.id}`,
    headers: { authorization: `Bearer ${token}` },
  });
  const d = JSON.parse(res.body) as JobDetail;
  assert.ok(d.earlier.length >= 1);
  assert.ok(d.earlier.every((e) => e.id !== j141.id));
  const times = d.earlier.map((e) => e.at);
  assert.deepEqual(times, [...times].sort().reverse());
});

test("the awaiting_ok tab is the manager's finished, unconfirmed jobs, and nobody else's", async () => {
  const kit = await makeKit({ seed: "all" });
  const meena = await kit.login(...MEENA);
  const res = await get(kit, meena, "/api/jobs?tab=awaiting_ok");
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body) as { jobs: JobSummary[]; counts: Record<string, number> };
  assert.ok(body.jobs.length > 0);
  assert.ok(body.jobs.every((j) => j.status === "completed" && !j.confirmed));
  assert.equal(body.counts.awaiting_ok, body.jobs.length);
  const raju = await kit.login(...RAJU);
  const theirs = JSON.parse((await get(kit, raju, "/api/jobs?tab=awaiting_ok")).body) as {
    jobs: JobSummary[];
  };
  assert.equal(theirs.jobs.length, 0);
});

test("the pending tab is the owed jobs, the same flag every pending figure uses", async () => {
  const kit = await makeKit({ seed: "all" });
  const meena = await kit.login(...MEENA);
  const body = JSON.parse((await get(kit, meena, "/api/jobs?tab=pending")).body) as {
    jobs: JobSummary[];
  };
  assert.ok(body.jobs.length > 0);
  assert.ok(body.jobs.every((j) => j.owed));
});

test("a technician is never told the shop's money: no totals, costs, profit or labels", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  const sum = (list: JobSummary[]) => list.reduce((n, j) => n + j.total + j.cost + j.paid, 0);
  assert.ok(sum(await jobs(kit, meena)) > 0, "the manager sees money");
  const mine = await jobs(kit, raju);
  assert.equal(sum(mine), 0);
  assert.ok(mine.every((j) => j.profit === null && !j.owed && j.labels.total === ""));
  const page = JSON.parse((await get(kit, raju, `/api/jobs/${mine[0]?.id}`)).body) as JobDetail;
  assert.equal(page.job.total, 0);
  assert.deepEqual(page.cost_items, []);
  assert.ok(page.items.every((i) => i.amount === 0));
});

test("a technician's summary tiles carry no job money", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const res = await get(kit, raju, "/api/summary");
  const rows = JSON.stringify(res.body).match(/"(total|paid|due_amount|cost)\\":[1-9]/g);
  assert.equal(rows, null);
});

test("a technician's summary covers only their involved jobs and no technician board", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const mine = new Set((await jobs(kit, raju)).map((j) => j.id));
  const s = JSON.parse((await get(kit, raju, "/api/summary")).body) as {
    tiles: Record<string, JobSummary[]>;
    by_technician: unknown[];
    cost_requests: { job: JobSummary }[];
  };
  const ids = Object.values(s.tiles)
    .flat()
    .map((j) => j.id);
  assert.ok(ids.length > 0 && ids.every((id) => mine.has(id)));
  assert.deepEqual(s.by_technician, []);
  assert.ok(s.cost_requests.every((r) => mine.has(r.job.id)));
});

test("a technician sees only the jobs they are involved in; a manager sees all; search and counts follow", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  // a job Raju created, with no assignee and no update of his, is his too
  const made = await kit.db.query<{ id: number }>(
    `INSERT INTO job (shop_id, number, created_by)
     SELECT shop_id, 9001, id FROM "user" WHERE phone = $1 RETURNING id`,
    [RAJU[0]],
  );
  const madeId = (made[0] as { id: number }).id;
  const mine = await jobs(kit, raju);
  const all = await jobs(kit, meena);
  assert.ok(mine.some((j) => j.id === madeId));
  assert.equal(all.length, 48);
  // seeded: given to Raju, or with an update of his, plus the one he created
  assert.equal(mine.length, 20);
  assert.ok(mine.every((j) => all.some((a) => a.id === j.id)));
  const rows = await kit.db.query<{ id: number }>(
    `SELECT j.id FROM job j WHERE j.shop_id = (SELECT shop_id FROM "user" WHERE phone = $1)
        AND (j.assigned_to = (SELECT id FROM "user" WHERE phone = $1)
          OR j.created_by = (SELECT id FROM "user" WHERE phone = $1)
          OR EXISTS (SELECT 1 FROM job_update u WHERE u.job_id = j.id AND u.deleted_at IS NULL
                      AND u.user_id = (SELECT id FROM "user" WHERE phone = $1)))`,
    [RAJU[0]],
  );
  assert.deepEqual(mine.map((j) => j.id).sort(), rows.map((r) => r.id).sort());
  const res = await get(kit, raju, "/api/jobs");
  const counts = (JSON.parse(res.body) as { counts: { all: number; mine: number } }).counts;
  assert.equal(counts.all, 20);
  // search never reaches a job that is not theirs
  const outsider = all.find((j) => !mine.some((m) => m.id === j.id)) as JobSummary;
  const found = (await get(kit, raju, `/api/jobs?q=${outsider.number}`)).body;
  assert.equal((JSON.parse(found) as { jobs: unknown[] }).jobs.length, 0);
  const asManager = (await get(kit, meena, `/api/jobs?q=${outsider.number}`)).body;
  assert.equal((JSON.parse(asManager) as { jobs: unknown[] }).jobs.length, 1);
  // a job page of a job they are not in is a 404, their own is a 200
  assert.equal((await get(kit, raju, `/api/jobs/${outsider.id}`)).statusCode, 404);
  assert.equal((await get(kit, raju, `/api/jobs/${(mine[0] as JobSummary).id}`)).statusCode, 200);
});

test("saying something on a job makes a technician involved in it", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  const outsider = (await jobs(kit, meena)).find(
    (j) => j.assignee !== "Raju" && j.status !== "completed",
  ) as JobSummary;
  const before = (await jobs(kit, raju)).length;
  assert.equal((await get(kit, raju, `/api/jobs/${outsider.id}`)).statusCode, 404);
  const r = await kit.say(raju, {
    text: "chain set order kar diya",
    screen: "job",
    job_id: String(outsider.id),
  });
  assert.equal(r.card?.kind, "saved");
  assert.equal((await jobs(kit, raju)).length, before + 1);
  assert.equal((await get(kit, raju, `/api/jobs/${outsider.id}`)).statusCode, 200);
});

test("another shop's technician sees none of this shop's jobs", async () => {
  const kit = await makeKit({ seed: "all" });
  const here = await jobs(kit, await kit.login(...RAJU));
  const there = await jobs(kit, await kit.login("9000020001", "720001"));
  assert.ok(!there.some((j) => here.some((h) => h.id === j.id)));
});

test("the finished tab lists completed jobs, and every summary carries a place (null when none)", async () => {
  const kit = await makeKit();
  const meena = await kit.login(...MEENA);
  const body = JSON.parse((await get(kit, meena, "/api/jobs?tab=finished")).body) as {
    jobs: JobSummary[];
    counts: Record<string, number>;
  };
  assert.ok(body.jobs.length > 0);
  assert.ok(body.jobs.every((j) => j.status === "completed"));
  assert.equal(body.counts.finished, body.jobs.length);
  const all = await jobs(kit, meena);
  assert.ok(all.every((j) => "place" in j && "place_hi" in j));
});
