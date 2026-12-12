// The jobs list's filters: status, payment, assignee, customer, dates, amount, repeat, confirmed, sort.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobList } from "@kaamkosh/shared/types";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);
type Kit = Awaited<ReturnType<typeof makeKit>>;
const list = async (kit: Kit, t: string, qs: string) => {
  const r = await kit.app.inject({
    method: "GET",
    url: `/api/jobs${qs}`,
    headers: { authorization: `Bearer ${t}` },
  });
  return {
    code: r.statusCode,
    body: r.statusCode === 200 ? (JSON.parse(r.body) as JobList) : null,
  };
};

test("job filters: each narrows the rows, they combine, counts stay the whole shop's", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const all = (await list(kit, t, "")).body as JobList;
  assert.ok(all.jobs.length > 3);

  const done = (await list(kit, t, "?status=completed")).body as JobList;
  assert.ok(done.jobs.length > 0 && done.jobs.every((j) => j.status === "completed"));
  assert.equal(done.counts.all, all.counts.all);
  const two = (await list(kit, t, "?status=new,in_progress")).body as JobList;
  assert.ok(two.jobs.every((j) => j.status === "new" || j.status === "in_progress"));

  const due = (await list(kit, t, "?payment=due")).body as JobList;
  assert.ok(due.jobs.every((j) => j.due_amount > 0));
  const paid = (await list(kit, t, "?payment=paid")).body as JobList;
  assert.ok(paid.jobs.every((j) => j.total > 0 && j.paid >= j.total));
  const unpaid = (await list(kit, t, "?payment=unpaid")).body as JobList;
  assert.ok(unpaid.jobs.every((j) => j.paid === 0 && j.total > 0));

  const named = all.jobs.find((j) => j.assignee);
  assert.ok(named?.assignee);
  const who = (await list(kit, t, `?assignee=${encodeURIComponent(named.assignee)}`))
    .body as JobList;
  assert.ok(who.jobs.length > 0 && who.jobs.every((j) => j.assignee === named.assignee));
  const nobody = (await list(kit, t, "?assignee=none")).body as JobList;
  assert.ok(nobody.jobs.every((j) => j.assignee === null));

  const cust = all.jobs.find((j) => j.customer_id !== null);
  assert.ok(cust);
  const one = (await list(kit, t, `?customer_id=${cust.customer_id}`)).body as JobList;
  assert.ok(one.jobs.length > 0 && one.jobs.every((j) => j.customer_id === cust.customer_id));

  const big = (await list(kit, t, "?min_amount=1000&max_amount=5000")).body as JobList;
  assert.ok(big.jobs.every((j) => j.total >= 1000 && j.total <= 5000));
  const combo = (await list(kit, t, "?status=completed&payment=due&min_amount=1")).body as JobList;
  assert.ok(combo.jobs.every((j) => j.status === "completed" && j.due_amount > 0));
  const rep = (await list(kit, t, "?repeat=1")).body as JobList;
  assert.ok(rep.jobs.every((j) => j.is_repeat));
  const unconf = (await list(kit, t, "?confirmed=0")).body as JobList;
  assert.ok(unconf.jobs.every((j) => !j.confirmed));
});

test("job filters: dates, periods and sorts", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const all = (await list(kit, t, "")).body as JobList;
  const day = all.jobs[0]?.at.slice(0, 10) ?? "";
  const one = (await list(kit, t, `?from=${day}&to=${day}`)).body as JobList;
  assert.ok(one.jobs.length > 0);
  assert.equal((await list(kit, t, "?from=2000-01-01&to=2000-01-02")).body?.jobs.length, 0);
  const month = (await list(kit, t, "?period=month")).body as JobList;
  assert.ok(month.jobs.length <= all.jobs.length);

  const high = (await list(kit, t, "?sort=amount_high")).body as JobList;
  const totals = high.jobs.map((j) => j.total);
  assert.deepEqual(
    totals,
    [...totals].sort((a, b) => b - a),
  );
  assert.equal(high.groups.length, 1);
  assert.equal(high.groups[0]?.ids.length, high.jobs.length);
  const low = (await list(kit, t, "?sort=amount_low")).body as JobList;
  const lows = low.jobs.map((j) => j.total);
  assert.deepEqual(
    lows,
    [...lows].sort((a, b) => a - b),
  );
  const old = (await list(kit, t, "?sort=oldest")).body as JobList;
  const ats = old.jobs.map((j) => j.at);
  assert.deepEqual(ats, [...ats].sort());
});

test("job filters: a bad value is 400", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  for (const qs of [
    "?status=nope",
    "?payment=maybe",
    "?from=yesterday",
    "?from=2026-12-01&to=2026-11-01",
    "?min_amount=-5",
    "?min_amount=500&max_amount=100",
    "?period=decade",
    "?sort=random",
    "?customer_id=abc",
    "?repeat=maybe",
  ]) {
    assert.equal((await list(kit, t, qs)).code, 400, qs);
  }
});

test("job filters: the CSV export takes the same filters", async () => {
  const kit = await makeKit();
  const t = await kit.login("9000000002", "222222");
  const get = (qs: string) =>
    kit.app.inject({
      method: "GET",
      url: `/api/jobs/export.csv${qs}`,
      headers: { authorization: `Bearer ${t}` },
    });
  const full = (await get("")).body.trim().split("\n").length;
  const part = await get("?status=completed");
  assert.equal(part.statusCode, 200);
  assert.ok(part.body.trim().split("\n").length < full);
  assert.equal((await get("?status=nope")).statusCode, 400);
});
