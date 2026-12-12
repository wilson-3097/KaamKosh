// What the web screens need beyond the phone's: the customer page, merge, export, neighbours, team today.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type {
  CustomerPage,
  Hisaab,
  JobDetail,
  JobSummary,
  ManagerSummary,
  MyWork,
} from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);
type Kit = Awaited<ReturnType<typeof makeKit>>;
const get = (kit: Kit, token: string, url: string) =>
  kit.app.inject({ method: "GET", url, headers: { authorization: `Bearer ${token}` } });
const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;
const IMRAN = ["9000000001", "111111"] as const;

test("the customer page lists every job here, the totals, and the newest job in full", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const list = JSON.parse((await get(kit, t, "/api/jobs")).body).jobs as JobSummary[];
  const sharma = list.find((j) => j.number === 141) as JobSummary;
  assert.ok(sharma.customer_id !== null);
  const res = await get(kit, t, `/api/customers/${sharma.customer_id}`);
  assert.equal(res.statusCode, 200);
  const p = JSON.parse(res.body) as CustomerPage;
  assert.equal(p.customer.name, "Sharma ji");
  assert.ok(p.jobs.length >= 2);
  assert.ok(p.jobs.every((j) => j.customer_id === sharma.customer_id));
  assert.equal(p.stats.jobs, p.jobs.length);
  assert.ok(p.latest);
  assert.equal((await get(kit, t, "/api/customers/99999")).statusCode, 404);
});

test("merge moves the jobs, removes the second customer, and is not for a technician", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const meena = await kit.login(...MEENA);
  const list = JSON.parse((await get(kit, meena, "/api/jobs")).body).jobs as JobSummary[];
  const a = list.find((j) => j.number === 141)?.customer_id as number;
  const b = list.find((j) => j.number === 139)?.customer_id as number;
  const post = (t: string, id: number, body: unknown) =>
    kit.app.inject({
      method: "POST",
      url: `/api/customers/${id}/merge`,
      headers: { authorization: `Bearer ${t}`, "content-type": "application/json" },
      payload: JSON.stringify(body),
    });
  assert.equal((await post(raju, b, { into: a })).statusCode, 403);
  assert.equal((await post(meena, b, { into: b })).statusCode, 404);
  assert.equal((await post(meena, b, { into: "x" })).statusCode, 400);
  assert.equal((await post(meena, b, { into: a })).statusCode, 200);
  assert.equal((await get(kit, meena, `/api/customers/${b}`)).statusCode, 404);
  const page = JSON.parse((await get(kit, meena, `/api/customers/${a}`)).body) as CustomerPage;
  assert.ok(page.jobs.some((j) => j.number === 139));
});

test("the jobs export is a CSV, and a formula in a name is made text", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  await kit.say(t, { text: "naya job =cmd, fan ki repair, 300 liye" });
  const res = await get(kit, t, "/api/jobs/export.csv");
  assert.equal(res.statusCode, 200);
  assert.match(res.headers["content-type"] as string, /^text\/csv/);
  const lines = res.body.trim().split("\n");
  assert.equal(lines[0], "Job,Date,Customer,Vehicle,Work,Status,Total,Paid,Due,Payment");
  assert.ok(lines.length > 5);
  assert.ok(!lines.some((l) => l.split(",")[2]?.startsWith("=")));
  assert.equal(
    (await kit.app.inject({ method: "GET", url: "/api/jobs/export.csv" })).statusCode,
    401,
  );
});

test("the jobs export is also a PDF with billed, cost and profit; a technician is refused", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const res = await kit.app.inject({
    method: "GET",
    url: "/api/jobs/export.pdf",
    headers: { authorization: `Bearer ${t}` },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["content-type"], "application/pdf");
  const text = res.rawPayload.toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
  assert.match(text, /\(Billed\)/);
  assert.match(text, /\(My cost\)/);
  assert.match(text, /\(Profit\)/);
  assert.equal(
    (await kit.app.inject({ method: "GET", url: "/api/jobs/export.pdf" })).statusCode,
    401,
  );
});

test("Hisaab totals are lifetime; the months chart is six months by default, or the days asked for", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const h = async (qs = "") => ({
    res: await get(kit, t, `/api/hisaab${qs}`),
  });
  const def = JSON.parse((await h()).res.body) as Hisaab;
  const totals = def.totals as NonNullable<Hisaab["totals"]>;
  assert.equal(totals.months_from, "2026-06-01");
  assert.equal(totals.billed - totals.cost, totals.profit);
  assert.ok(totals.billed >= totals.months.reduce((n, x) => n + x.billed, 0));
  assert.ok(totals.months.length <= 6);
  const one = JSON.parse((await h("?from=2026-10-01&to=2026-10-31")).res.body) as Hisaab;
  assert.equal(one.totals?.months.length, 1);
  assert.equal(one.totals?.months[0]?.billed, 4150);
  // the totals above do not move with the days asked for, nor do the work types and the people
  assert.equal(one.totals?.billed, totals.billed);
  assert.deepEqual(one.work_types, def.work_types);
  assert.deepEqual(one.people, def.people);
  // days to come are cut at today
  const future = JSON.parse((await h("?from=2026-11-01&to=2099-01-01")).res.body) as Hisaab;
  assert.equal(future.totals?.months_to, "2026-11-28");
  for (const bad of [
    "?from=2026-10-01",
    "?from=2026-11-05&to=2026-11-01",
    "?from=2020-01-01&to=2026-11-01",
    "?from=x&to=y",
  ])
    assert.equal((await h(bad)).res.statusCode, 400, bad);
});

test("a job page has its neighbours and visit number, and the manager's team has done_today", async () => {
  const kit = await makeKit();
  const t = await kit.login(...MEENA);
  const list = JSON.parse((await get(kit, t, "/api/jobs")).body).jobs as JobSummary[];
  const j = list.find((x) => x.number === 141) as JobSummary;
  const d = JSON.parse((await get(kit, t, `/api/jobs/${j.id}`)).body) as JobDetail;
  assert.ok(d.neighbors.prev_id !== null);
  assert.ok((d.job.visit_number ?? 0) >= 1);
  const s = JSON.parse((await get(kit, t, "/api/summary")).body) as ManagerSummary;
  assert.ok(s.by_technician.every((x) => typeof x.done_today === "number"));
});

test("my work counts the stamps, and Ask can be cleared", async () => {
  const kit = await makeKit();
  const raju = await kit.login(...RAJU);
  const w = JSON.parse((await get(kit, raju, "/api/me/work")).body) as MyWork;
  assert.equal(w.counts.employer + w.counts.self, w.count);
  const imran = await kit.login(...IMRAN);
  await kit.app.inject({
    method: "POST",
    url: "/api/ask",
    headers: { authorization: `Bearer ${imran}`, "content-type": "application/json" },
    payload: JSON.stringify({
      client_id: crypto.randomUUID(),
      text: "pichhle mahine kitna kamaya",
    }),
  });
  const before = JSON.parse((await get(kit, imran, "/api/ask")).body).messages.length;
  assert.ok(before > 0);
  assert.equal(
    (
      await kit.app.inject({
        method: "DELETE",
        url: "/api/ask",
        headers: { authorization: `Bearer ${imran}` },
      })
    ).statusCode,
    204,
  );
  assert.equal(JSON.parse((await get(kit, imran, "/api/ask")).body).messages.length, 0);
  assert.equal(
    (
      await kit.app.inject({
        method: "DELETE",
        url: "/api/ask",
        headers: { authorization: `Bearer ${raju}` },
      })
    ).statusCode,
    403,
  );
});

test("Hisaab takes a month, and refuses a later or malformed one", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const now = await get(kit, t, "/api/hisaab");
  const cur = JSON.parse(now.body).month as string;
  const [y, m] = cur.split("-").map(Number) as [number, number];
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const r = await get(kit, t, `/api/hisaab?month=${prev}`);
  assert.equal(r.statusCode, 200);
  assert.equal(JSON.parse(r.body).month, prev);
  assert.equal((await get(kit, t, `/api/hisaab?month=${y + 1}-01`)).statusCode, 400);
  assert.equal((await get(kit, t, "/api/hisaab?month=nope")).statusCode, 400);
});
