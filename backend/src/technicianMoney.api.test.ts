// Hard rule: a technician is never shown the shop's money. Every route a technician login can reach, driven for
// real, with a job carrying amounts the technician must never see (7771 billed, 3331 cost, 1119 received).
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { JobDetail, SayResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "./testkit.ts";

after(closeTestDb);

const MEENA = ["9000000002", "222222"] as const; // manager
const RAJU = ["9000000003", "333333"] as const; // technician

const WORDS = /₹|\brs\b|rupee|rupaye|रुपये|रुपए|profit|मुनाफ़ा/i;
const MONEY_KEYS =
  /^(amount|total|cost|paid|advance|due_amount|profit|old_amount|parts_cost|earned|pending|money)$/;
// what the manager said, which a technician must never read anywhere in an answer
const SECRET = /\b(7771|3331|1119|3000|8000|4441|5552)\b/;

/** Fails on the first money found anywhere in `body`; `own` keys hold the speaker's own words, which stay. */
function assertNoMoney(label: string, body: unknown, own: string[] = []): void {
  const walk = (x: unknown, path: string): void => {
    if (typeof x === "string") {
      assert.doesNotMatch(x, WORDS, `${label}: money words at ${path}: ${x}`);
      assert.doesNotMatch(x, SECRET, `${label}: a figure at ${path}: ${x}`);
    } else if (typeof x === "number") {
      const key = path.split(".").pop() ?? "";
      if (MONEY_KEYS.test(key) && !path.includes(".ms."))
        assert.equal(x, 0, `${label}: ${path} = ${x}`);
    } else if (Array.isArray(x)) for (const [i, v] of x.entries()) walk(v, `${path}[${i}]`);
    else if (x && typeof x === "object")
      for (const [k, v] of Object.entries(x)) {
        if (own.includes(k)) continue;
        if (k === "profit") assert.equal(v, null, `${label}: ${path}.profit`);
        else walk(v, `${path}.${k}`);
      }
  };
  walk(body, "$");
}

type Rig = { kit: Kit; manager: string; raju: string; jobId: number };

async function rig(): Promise<Rig> {
  const kit = await makeKit();
  const manager = await kit.login(...MEENA);
  const raju = await kit.login(...RAJU);
  const made = await kit.say(manager, { text: "naya job Gupta ji ki scooter, chain loose" });
  const jobId = made.card?.kind === "saved" ? made.card.job.id : 0;
  // the technician reads only jobs they are involved in
  await kit.db.query(
    `UPDATE job SET assigned_to = (SELECT id FROM "user" WHERE phone = $1) WHERE id = $2`,
    [RAJU[0], jobId],
  );
  const page = { screen: "job", job_id: String(jobId) };
  await kit.say(manager, { ...page, text: "chain badli, 7771 liye" });
  await kit.say(manager, { ...page, text: "saaman 3331 ka aaya" });
  await kit.say(manager, { ...page, text: "1119 mile" });
  const seen = await get(kit, manager, `/api/jobs/${jobId}`);
  assert.equal((seen as JobDetail).job.total, 7771, "the manager does see the bill");
  return { kit, manager, raju, jobId };
}

async function get(kit: Kit, token: string, url: string, status = 200): Promise<unknown> {
  const r = await kit.app.inject({
    method: "GET",
    url,
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(r.statusCode, status, `${url}: ${r.body}`);
  return status === 200 ? r.json() : null;
}

async function send(kit: Kit, token: string, method: "POST" | "PATCH", url: string, body: object) {
  const r = await kit.app.inject({
    method,
    url,
    headers: { authorization: `Bearer ${token}` },
    payload: body,
  });
  return r.json() as SayResponse;
}

test("job list and job page: no figure, no money words, not even in the timeline text", async () => {
  const { kit, raju, jobId } = await rig();
  for (const url of ["/api/jobs", "/api/jobs?tab=pending", "/api/jobs?tab=all&q=gupta"])
    assertNoMoney(url, await get(kit, raju, url));
  const page = (await get(kit, raju, `/api/jobs/${jobId}`)) as JobDetail;
  assertNoMoney("job page", page);
  assert.ok(page.timeline.length >= 3, "the history is still there");
  assert.ok(
    page.timeline.every(
      (t) =>
        t.amount === null && t.amount_kind === null && t.old_amount === null && t.payment === null,
    ),
  );
  assert.ok(page.changes.every((c) => !/amount|payment|cost/.test(c.field)));
  assertNoMoney("summary", await get(kit, raju, "/api/summary"));
  assertNoMoney("today", await get(kit, raju, "/api/today"));
  assertNoMoney("brief", await get(kit, raju, "/api/brief"));
});

test("money filters and orders on the job list tell a technician nothing", async () => {
  const { kit, raju, manager } = await rig();
  const ids = async (token: string, q: string) =>
    ((await get(kit, token, `/api/jobs${q}`)) as { jobs: { id: number }[] }).jobs.map((j) => j.id);
  const plain = await ids(raju, "");
  for (const q of [
    "?min_amount=9000",
    "?max_amount=1",
    "?payment=paid",
    "?payment=due",
    "?sort=amount_high",
    "?sort=profit_low",
  ])
    assert.deepEqual(await ids(raju, q), plain, q);
  assert.notDeepEqual(await ids(manager, "?min_amount=9000"), plain, "the manager's filter works");
});

test("customer page, accounts, chat, bill and exports are the manager's: a technician gets 403", async () => {
  const { kit, raju } = await rig();
  const job = (await get(kit, raju, "/api/jobs")) as { jobs: { customer_id: number }[] };
  const customerId = job.jobs.find((j) => j.customer_id)?.customer_id;
  for (const url of [
    `/api/customers/${customerId}`,
    "/api/hisaab",
    "/api/ask",
    "/api/jobs/export.csv",
    "/api/jobs/export.pdf",
  ])
    await get(kit, raju, url, 403);
  await get(kit, raju, `/api/jobs/${job.jobs[0] ? 1 : 1}/bill`, 403);
  const ask = await kit.app.inject({
    method: "POST",
    url: "/api/ask",
    headers: { authorization: `Bearer ${raju}` },
    payload: { text: "is mahine kitna kamaya" },
  });
  assert.equal(ask.statusCode, 403);
});

const SENTENCES: [string, boolean][] = [
  // [what a technician says, said on the job's page]
  ["chain tight ki, 4441 liye", true],
  ["fan ke 700 lage, TV ke 900 lage, 5552 lunga", true],
  ["1500 estimate hai, brake pad badalna padega", true],
  ["4441 mile", true],
  ["200 advance liya", true],
  ["nahi, 5552", true],
  ["kaam ho gaya", true],
  ["Gupta ji ka history", false],
  ["Gupta ji ki scooter ka pichla kaam", false],
  ["pending kitna hai", false],
  ["mera aaj ka kaam", false],
  ["Gupta ji ka kitna baaki hai", false],
  ["naya job Rathi ji ki Activa, chain loose, 800 lagenge", false],
];

test("what a technician says is answered without a figure: reply, card, receipt, read-back, commit, undo", async () => {
  const { kit, raju, jobId } = await rig();
  const page = { screen: "job", job_id: String(jobId) };
  const own = ["transcript", "heard", "text"];
  for (const [text, onPage] of SENTENCES) {
    for (const hold of [false, true]) {
      kit.clock.advance(61_000); // the say limit is per minute
      const r = await kit.say(raju, {
        ...(onPage ? page : {}),
        text,
        ...(hold ? { hold: "true" } : {}),
      });
      assertNoMoney(`say${hold ? " held" : ""} "${text}" (${r.intent})`, r, own);
      if (r.held) {
        const c = await send(kit, raju, "POST", `/api/held/${r.held.id}/commit`, {});
        assertNoMoney(`commit "${text}"`, c, own);
      }
    }
  }
  kit.clock.advance(61_000);
  const held = await kit.say(raju, { ...page, text: "chain tight ki, 4441 liye", hold: "true" });
  if (held.held) {
    const c = await send(kit, raju, "POST", `/api/held/${held.held.id}/cancel`, {});
    assertNoMoney("cancel", c, own);
  }
  assertNoMoney(
    "undo",
    await send(kit, raju, "POST", "/api/undo", { client_id: randomUUID() }),
    own,
  );
});

test("the tap routes answer a technician without a figure", async () => {
  const { kit, raju, jobId } = await rig();
  const id = () => randomUUID();
  assertNoMoney(
    "payment tap",
    await send(kit, raju, "POST", `/api/jobs/${jobId}/payment`, { client_id: id() }),
  );
  assertNoMoney(
    "confirm tap",
    await send(kit, raju, "POST", `/api/jobs/${jobId}/confirm`, { client_id: id() }),
  );
  assertNoMoney(
    "edit amount",
    await send(kit, raju, "PATCH", `/api/jobs/${jobId}`, {
      client_id: id(),
      field: "amount",
      value: 5552,
    }),
    ["transcript"],
  );
  assertNoMoney(
    "edit customer",
    await send(kit, raju, "PATCH", `/api/jobs/${jobId}`, {
      client_id: id(),
      field: "customer",
      value: "Ravi",
    }),
  );
});

test("the manager still hears and sees every figure", async () => {
  const { kit, manager, jobId } = await rig();
  const said = await kit.say(manager, { screen: "job", job_id: String(jobId), text: "200 liye" });
  assert.match(said.reply?.en ?? "", /₹/);
  const page = (await get(kit, manager, `/api/jobs/${jobId}`)) as JobDetail;
  assert.ok(page.timeline.some((t) => t.amount === 7771));
});
