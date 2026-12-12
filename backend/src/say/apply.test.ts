import assert from "node:assert/strict";
import { after, test } from "node:test";
import { type ShopDb, shopDb } from "../shopdb.ts";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";
import {
  applyHistory,
  applyUndo,
  applyUpdate,
  dueDate,
  isPaymentNote,
  type LastChange,
} from "./apply.ts";
import { emptyUnderstood, type Found, type Note, type Req, type Understood } from "./types.ts";

after(closeTestDb);

type World = { kit: Kit; team: ShopDb; solo: ShopDb; users: Record<string, number> };
async function world(): Promise<World> {
  const kit = await makeKit();
  const shops = await kit.db.query<{ id: number; kind: string }>(
    "SELECT id, kind FROM shop ORDER BY id",
  );
  const now = () => new Date(kit.clock.get());
  const users: Record<string, number> = {};
  for (const r of await kit.db.query<{ id: number; name: string; shop_id: number }>(
    `SELECT id, name, shop_id FROM "user"`,
  )) {
    users[r.name] = r.id;
  }
  return {
    kit,
    users,
    team: shopDb(kit.db, shops.find((s) => s.kind === "team")?.id as number, now),
    solo: shopDb(kit.db, shops.find((s) => s.kind === "solo")?.id as number, now),
  };
}
const nowOf = (w: World) => new Date(w.kit.clock.get());
const req = (w: World, who: string, text: string, session = "s1"): Req => ({
  sessionId: session,
  userId: w.users[who] as number,
  clientId: "c",
  transcript: text,
  source: "typed",
});
const jobId = async (shop: ShopDb, n: number) => (await shop.jobByNumber(n)) as number;

function said(fields: Partial<Understood["fields"]>): Understood {
  const u = emptyUnderstood("update_job");
  u.fields = { ...u.fields, ...fields };
  return u;
}
const IMRAN_LINE = {
  diagnosis: "MCB baar baar trip ho raha tha",
  work_done: "naya MCB lagaya",
  amount: 450,
  amount_kind: "charged",
  payment: "received",
} as const;
const FINDING = {
  diagnosis: "aage ke brake pad ghis gaye hain",
  needs: "naye lagane padenge",
  amount: 1500,
  amount_kind: "estimate",
} as const;
const WORK = {
  work_done: "naye brake pad laga diye",
  amount: 1500,
  amount_kind: "charged",
  status: "completed",
} as const;

const counts = async (w: World) =>
  (
    await w.kit.db.query<{ j: number; u: number; c: number }>(
      "SELECT (SELECT count(*) FROM job) AS j, (SELECT count(*) FROM job_update) AS u, (SELECT count(*) FROM customer) AS c",
    )
  )[0];
const custId = async (shop: ShopDb, name: string): Promise<number> => {
  const e = (await shop.entries()).find((x) => x.customer === name);
  if (!e) throw new Error(`no customer ${name}`);
  return Number(e.ref.slice(1));
};
const sharmaId = (solo: ShopDb) => custId(solo, "Sharma ji");
const jobRow = async (w: World, id: number) =>
  (
    await w.kit.db.query<{
      status: string;
      total: number;
      payment: string | null;
      completed_at: string | null;
      customer_id: number | null;
      deleted_at: string | null;
    }>(
      "SELECT status, total, payment, completed_at, customer_id, deleted_at FROM job WHERE id = $1",
      [id],
    )
  )[0];

test("isPaymentNote: an amount and a payment and nothing else", () => {
  assert.equal(isPaymentNote(said({ amount: 1500, payment: "received" })), true);
  assert.equal(isPaymentNote(said({ amount: 1500, payment: "received", work_done: "x" })), false);
  assert.equal(isPaymentNote(said({ amount: 1500 })), false);
  assert.equal(isPaymentNote(said({ payment: "received" })), false);
});

test("solo: Imran's work line makes a finished job under Sharma ji", async () => {
  const w = await world();
  const found: Found = { kind: "customer", customer_id: await sharmaId(w.solo), new_name: null };
  const out = await applyUpdate(
    said(IMRAN_LINE),
    found,
    req(w, "Imran", "line"),
    [],
    w.solo,
    nowOf(w),
  );
  assert.equal(out.reply.en, "Saved for Sharma ji: finding, work done, ₹450 charged, received.");
  assert.equal(out.card.kind, "saved");
  if (out.card.kind !== "saved") return;
  assert.equal(out.card.can_undo, true);
  assert.deepEqual(
    out.card.changes.map((c) => c.field),
    ["diagnosis", "work_done", "amount", "amount_kind", "payment"],
  );
  assert.deepEqual(
    [out.card.job.status, out.card.job.total, out.card.job.payment, out.card.job.number],
    ["completed", 450, "received", 8],
  );
  assert.equal(out.change?.made_job, true);
  assert.equal(out.change?.kind, "update");
  const up = (
    await w.kit.db.query<{ transcript: string; status: string }>(
      "SELECT transcript, status FROM job_update WHERE id = $1",
      [out.change?.update_id],
    )
  )[0];
  assert.deepEqual(
    up,
    { transcript: "line", status: "completed" },
    "the implied completed is written on the update",
  );
});

test("solo: a new customer is created, no customer is allowed, a said status wins", async () => {
  const w = await world();
  const before = await counts(w);
  const a = await applyUpdate(
    said({ work_done: "naya switch lagaya", amount: 200 }),
    { kind: "customer", customer_id: null, new_name: "Reddy ji" },
    req(w, "Imran", "x"),
    [],
    w.solo,
    nowOf(w),
  );
  assert.equal(a.reply.en, "Saved for Reddy ji: work done, ₹200 charged, received.");
  assert.equal(
    (
      await w.kit.db.query<{ n: number }>(
        "SELECT count(*) AS n FROM customer WHERE name = 'Reddy ji'",
      )
    )[0]?.n,
    1,
  );
  const b = await applyUpdate(
    said({ work_done: "pankha theek kiya" }),
    { kind: "customer", customer_id: null, new_name: null },
    req(w, "Imran", "y"),
    [],
    w.solo,
    nowOf(w),
  );
  assert.ok(b.reply.en.startsWith("Saved: "));
  if (b.card.kind === "saved") assert.equal((await jobRow(w, b.card.job.id))?.customer_id, null);
  const c = await applyUpdate(
    said({ work_done: "kaam chalu hai", status: "in_progress" }),
    { kind: "customer", customer_id: null, new_name: null },
    req(w, "Imran", "z"),
    [],
    w.solo,
    nowOf(w),
  );
  if (c.card.kind === "saved") {
    assert.equal(c.card.job.status, "in_progress");
    assert.equal(c.card.job.number, 10, "numbers follow: 8, 9, 10");
  }
  const after = await counts(w);
  assert.equal(Number(after?.j) - Number(before?.j), 3);
});

test("solo: a Devanagari name is stored in Latin letters with its spoken form", async () => {
  const w = await world();
  await applyUpdate(
    said({ work_done: "x" }),
    { kind: "customer", customer_id: null, new_name: "रेड्डी जी" },
    req(w, "Imran", "x"),
    [],
    w.solo,
    nowOf(w),
  );
  const row = (
    await w.kit.db.query<{ name: string; name_spoken: string }>(
      "SELECT name, name_spoken FROM customer ORDER BY id DESC LIMIT 1",
    )
  )[0];
  assert.equal(row?.name_spoken, "रेड्डी जी");
  assert.match(row?.name ?? "", /^[A-Z][a-z]+( [A-Z][a-z]+)*$/);
});

test("team: a finding, then the work, then a payment note on job 141", async () => {
  const w = await world();
  const id = await jobId(w.team, 141);
  const found: Found = { kind: "job", job_id: id, chosen_by: "named" };
  const a = await applyUpdate(
    said(FINDING),
    found,
    req(w, "Raju", "finding"),
    [],
    w.team,
    nowOf(w),
  );
  assert.equal(a.reply.en, "Saved on job 141 (Sharma ji, Swift): finding, need, ₹1,500 estimate.");
  assert.deepEqual(await jobRow(w, id), {
    status: "in_progress",
    total: 0,
    payment: null,
    completed_at: null,
    customer_id: (await jobRow(w, id))?.customer_id,
    deleted_at: null,
  });
  assert.equal(
    (
      await w.kit.db.query<{ c: string }>("SELECT chosen_by AS c FROM job_update WHERE id = $1", [
        a.change?.update_id,
      ])
    )[0]?.c,
    "named",
  );

  w.kit.clock.advance(60_000);
  const b = await applyUpdate(said(WORK), found, req(w, "Raju", "work"), [], w.team, nowOf(w));
  assert.equal(
    b.reply.en,
    "Saved on job 141 (Sharma ji, Swift): work done, ₹1,500 charged, received, completed.",
  );
  const row = await jobRow(w, id);
  assert.deepEqual([row?.status, row?.total], ["completed", 1500]);
  assert.ok(row?.completed_at);

  const c = await applyUpdate(
    said({ amount: 1500, payment: "received", amount_kind: "charged" }),
    found,
    req(w, "Raju", "pay"),
    [],
    w.team,
    nowOf(w),
  );
  assert.equal(c.reply.en, "Saved on job 141 (Sharma ji, Swift): payment note, ₹1,500 received.");
  const kind = (
    await w.kit.db.query<{ amount_kind: string }>(
      "SELECT amount_kind FROM job_update WHERE id = $1",
      [c.change?.update_id],
    )
  )[0]?.amount_kind;
  assert.equal(kind, "payment");
  const after = await jobRow(w, id);
  assert.deepEqual([after?.total, after?.payment], [1500, "received"]);
  if (c.card.kind === "saved")
    assert.deepEqual(c.card.changes.slice(-3), [
      { field: "amount", value: 1500 },
      { field: "amount_kind", value: "payment" },
      { field: "payment", value: "received" },
    ]);
});

test("money: paid first, then charged, the total is 1500", async () => {
  const w = await world();
  const found: Found = { kind: "job", job_id: await jobId(w.team, 141), chosen_by: "page" };
  await applyUpdate(
    said({ amount: 1500, payment: "received", amount_kind: "charged" }),
    found,
    req(w, "Raju", "a"),
    [],
    w.team,
    nowOf(w),
  );
  const out = await applyUpdate(
    said({ amount: 1500, amount_kind: "charged", status: "completed" }),
    found,
    req(w, "Raju", "b"),
    [],
    w.team,
    nowOf(w),
  );
  if (out.card.kind === "saved") assert.equal(out.card.job.total, 1500);
  assert.doesNotMatch(out.reply.en, /job total/i);
});

test("a second charged amount adds reply 3", async () => {
  const w = await world();
  const found: Found = { kind: "job", job_id: await jobId(w.team, 141), chosen_by: "page" };
  const a = await applyUpdate(
    said({ work_done: "a", amount: 500, amount_kind: "charged" }),
    found,
    req(w, "Raju", "a"),
    [],
    w.team,
    nowOf(w),
  );
  assert.doesNotMatch(a.reply.en, /Job total/);
  const b = await applyUpdate(
    said({ work_done: "b", amount: 500, amount_kind: "charged" }),
    found,
    req(w, "Raju", "b"),
    [],
    w.team,
    nowOf(w),
  );
  assert.ok(b.reply.en.endsWith("Job total ₹1,000."), b.reply.en);
});

test("a dropped amount and two amounts add replies 4 and 5", async () => {
  const w = await world();
  const found: Found = { kind: "job", job_id: await jobId(w.team, 141), chosen_by: "page" };
  const notes: Note[] = ["amount_dropped"];
  const a = await applyUpdate(
    said({ work_done: "kaam kiya" }),
    found,
    req(w, "Raju", "a"),
    notes,
    w.team,
    nowOf(w),
  );
  assert.ok(a.reply.en.endsWith("Amount not understood. Say it again."));
  assert.equal(
    (
      await w.kit.db.query<{ amount: number | null }>(
        "SELECT amount FROM job_update WHERE id = $1",
        [a.change?.update_id],
      )
    )[0]?.amount,
    null,
  );
  const b = await applyUpdate(
    said({ work_done: "kaam kiya", amount: 500, amount_kind: "charged", payment: "received" }),
    found,
    req(w, "Raju", "b"),
    ["two_amounts"],
    w.team,
    nowOf(w),
  );
  assert.ok(b.reply.en.endsWith("Two amounts heard. Kept ₹500."));
});

test("several fit: nothing is written, the matches are listed", async () => {
  const w = await world();
  const before = await counts(w);
  const found: Found = {
    kind: "several",
    job_ids: [await jobId(w.team, 141), await jobId(w.team, 140)],
  };
  const out = await applyUpdate(
    said({ work_done: "x" }),
    found,
    req(w, "Raju", "x"),
    [],
    w.team,
    nowOf(w),
  );
  assert.equal(out.reply.en, "2 jobs match. Open one and say it again.");
  assert.equal(out.change, null);
  assert.equal(out.card.kind, "answer");
  if (out.card.kind === "answer") {
    assert.equal(out.card.about, null);
    assert.equal(out.card.list[0]?.title, "141 · Sharma ji · Swift 1234");
    assert.equal(out.card.list.length, 2);
  }
  assert.deepEqual(await counts(w), before);
});

test("no job found: replies 13 and 14, nothing written", async () => {
  const w = await world();
  const before = await counts(w);
  for (const [found, line] of [
    [{ kind: "no_active", ref: "v1" }, "No open job by that name."],
    [{ kind: "none_fit" }, "No open job by that name."],
    [{ kind: "none_named" }, "Which job? Open one, or say the customer's name."],
  ] as [Found, string][]) {
    const out = await applyUpdate(
      said({ work_done: "x" }),
      found,
      req(w, "Raju", "x"),
      [],
      w.team,
      nowOf(w),
    );
    assert.equal(out.reply.en, line);
    assert.deepEqual(out.card, { kind: "error", retry: false, doubt: true });
  }
  assert.deepEqual(await counts(w), before);
});

test("a job of another shop cannot be written to", async () => {
  const w = await world();
  const imranJob = await jobId(w.solo, 1);
  await assert.rejects(
    applyUpdate(
      said({ work_done: "x" }),
      { kind: "job", job_id: imranJob, chosen_by: "page" },
      req(w, "Raju", "x"),
      [],
      w.team,
      nowOf(w),
    ),
  );
});

// ------------------------------------------------------------------ history

test("history: a vehicle's earlier visits, read from the newest", async () => {
  const w = await world();
  const out = await applyHistory(
    emptyUnderstood("ask_history"),
    { kind: "job", job_id: await jobId(w.team, 141), chosen_by: "named" },
    w.team,
  );
  assert.equal(out.reply.en, "2 earlier visits. The last one is read out.");
  // {work} takes the Hindi pair (D1)
  assert.ok(out.reply.hi.endsWith("क्लच प्लेट बदली।"), out.reply.hi);
  assert.equal(out.card.kind, "answer");
  if (out.card.kind === "answer") {
    assert.deepEqual(out.card.about, {
      customer: "Sharma ji",
      customer_hi: "शर्मा जी",
      vehicle: "Swift",
      vehicle_hi: "स्विफ्ट",
      place: null,
      count: 2,
      kind: "history",
      total: null,
    });
    assert.equal(out.card.list[0]?.title, "clutch plate badli");
    assert.deepEqual(out.card.list[0]?.text, {
      hi: "क्लच प्लेट बदली",
      en: "Replaced the clutch plate",
    });
    assert.equal(out.card.list.length, 2);
    for (const row of out.card.list) assert.ok("amount" in row && "payment" in row);
  }
});

test("history: after Raju's finding, Salim hears the handover line", async () => {
  const w = await world();
  const id = await jobId(w.team, 141);
  await applyUpdate(
    said(FINDING),
    { kind: "job", job_id: id, chosen_by: "named" },
    req(w, "Raju", "f"),
    [],
    w.team,
    nowOf(w),
  );
  const out = await applyHistory(
    emptyUnderstood("ask_history"),
    { kind: "job", job_id: id, chosen_by: "page" },
    w.team,
  );
  assert.equal(out.reply.en, "Raju reported this. Status: in progress. 2 earlier visits.");
  assert.match(out.reply.hi, /aage ke brake pad ghis gaye hain, naye lagane padenge/);
});

test("history: a solo customer, before and after a save", async () => {
  const w = await world();
  const found: Found = { kind: "customer", customer_id: await sharmaId(w.solo), new_name: null };
  const a = await applyHistory(emptyUnderstood("ask_history"), found, w.solo);
  assert.equal(a.reply.en, "2 earlier jobs. The last one is read out.");
  assert.ok(a.reply.hi.endsWith("स्विचबोर्ड की वायरिंग ठीक की।"), a.reply.hi);
  await applyUpdate(said(IMRAN_LINE), found, req(w, "Imran", "x"), [], w.solo, nowOf(w));
  assert.equal(
    (await applyHistory(emptyUnderstood("ask_history"), found, w.solo)).reply.en,
    "3 earlier jobs. The last one is read out.",
  );
});

test("history: first visit, nothing fits, nothing named", async () => {
  const w = await world();
  const nobody = await w.kit.db.query<{ id: number }>(
    "INSERT INTO customer (shop_id, name) SELECT id, 'Newcomer' FROM shop WHERE kind = 'team' LIMIT 1 RETURNING id",
  );
  const newcomerMachine = await w.kit.db.query<{ id: number }>(
    "INSERT INTO machine (shop_id, customer_id, label) SELECT shop_id, id, 'Ape' FROM customer WHERE id = $1 RETURNING id",
    [nobody[0]?.id],
  );
  const h = (f: Found) => applyHistory(emptyUnderstood("ask_history"), f, w.team);
  const first = await h({ kind: "no_active", ref: `v${newcomerMachine[0]?.id}` });
  assert.equal(first.reply.en, "First visit. No earlier work found.");
  assert.deepEqual(first.card.kind === "answer" && first.card.list, []);
  assert.equal((await h({ kind: "none_fit" })).reply.en, "No work found under that name.");
  const unnamed = await h({ kind: "none_named" });
  assert.equal(unnamed.reply.en, "Whose? Say the name.");
  assert.deepEqual(unnamed.card, { kind: "error", retry: false, doubt: true });
});

test("history: solo customers with no id", async () => {
  const w = await world();
  const h = (f: Found) => applyHistory(emptyUnderstood("ask_history"), f, w.solo);
  assert.equal(
    (await h({ kind: "customer", customer_id: null, new_name: null })).reply.en,
    "Whose? Say the name.",
  );
  assert.equal(
    (await h({ kind: "customer", customer_id: null, new_name: "Reddy ji" })).reply.en,
    "No work found under that name.",
  );
});

test("history: a vehicle with one earlier job and none active", async () => {
  const w = await world();
  const activa = (await w.team.entries()).find((e) => e.vehicle === "Activa")?.ref as string;
  const out = await applyHistory(
    emptyUnderstood("ask_history"),
    { kind: "no_active", ref: activa },
    w.team,
  );
  assert.equal(out.reply.en, "1 earlier visit. The last one is read out.");
});

test("history: several fit lists the jobs", async () => {
  const w = await world();
  const out = await applyHistory(
    emptyUnderstood("ask_history"),
    { kind: "several", job_ids: [await jobId(w.team, 141), await jobId(w.team, 140)] },
    w.team,
  );
  assert.equal(out.reply.en, "2 jobs match. Open one and say it again.");
  assert.equal(out.card.kind === "answer" && out.card.list.length, 2);
});

test("history: {work} is the last two work lines, else the finding; a removed update is not counted", async () => {
  const w = await world();
  const id = await jobId(w.team, 140);
  const found: Found = { kind: "job", job_id: id, chosen_by: "page" };
  for (const text of ["pehla", "doosra", "teesra"]) {
    await applyUpdate(
      said({ work_done: text }),
      found,
      req(w, "Salim", text),
      [],
      w.team,
      nowOf(w),
    );
  }
  // Ask about Sharma ji's WagonR from a new job on the same vehicle, so job 140 is an earlier visit.
  const machine = (
    await w.kit.db.query<{ machine_id: number }>("SELECT machine_id FROM job WHERE id = $1", [id])
  )[0]?.machine_id;
  await w.kit.db.query("UPDATE job SET status = 'completed' WHERE id = $1", [id]);
  const out = await applyHistory(
    emptyUnderstood("ask_history"),
    { kind: "no_active", ref: `v${machine}` },
    w.team,
  );
  assert.ok(out.reply.hi.endsWith("doosra, teesra।"), out.reply.hi);

  const gupta = await custId(w.solo, "Gupta ji");
  const only = (await w.solo.historyJobs({ customerId: gupta }))[0];
  await w.kit.db.query(
    "UPDATE job_update SET deleted_at = now(), deleted_by = $2 WHERE job_id = $1",
    [only?.id, w.users.Imran],
  );
  assert.equal(
    (
      await applyHistory(
        emptyUnderstood("ask_history"),
        { kind: "customer", customer_id: gupta, new_name: null },
        w.solo,
      )
    ).reply.en,
    "1 earlier job. The last one is read out.",
  );
  const noWork = (await w.solo.historyJobs({ customerId: gupta }))[0];
  assert.equal(noWork?.updates.length, 0);
});

// ------------------------------------------------------------------ undo

async function saved(
  w: World,
  who: string,
  shop: ShopDb,
  found: Found,
  fields: Partial<Understood["fields"]>,
  session = "s1",
): Promise<LastChange> {
  const out = await applyUpdate(said(fields), found, req(w, who, "t", session), [], shop, nowOf(w));
  return out.change as LastChange;
}

test("undo: the update is marked removed, the job goes back, the timeline shows who", async () => {
  const w = await world();
  const id = await jobId(w.team, 141);
  const found: Found = { kind: "job", job_id: id, chosen_by: "named" };
  const last = await saved(w, "Raju", w.team, found, WORK);
  const out = await applyUndo(last, req(w, "Raju", "hata do"), w.team, nowOf(w));
  assert.equal(out.reply.en, "Removed the last change on Sharma ji.");
  assert.deepEqual(out.card, { kind: "done", can_undo: false });
  assert.equal(out.cleared, true);
  const row = await jobRow(w, id);
  assert.deepEqual([row?.status, row?.total], ["new", 0]);
  const detail = await w.team.getJob(id);
  assert.equal(detail?.timeline[0]?.deleted_by, "Raju");
  const again = await applyUndo(null, req(w, "Raju", "hata do"), w.team, nowOf(w));
  assert.equal(again.reply.en, "Nothing to remove.");
  assert.deepEqual(again.card, { kind: "error", retry: false, doubt: false });
});

test("undo: a solo save removes its job, the customer stays, the history count drops", async () => {
  const w = await world();
  const sharma = await sharmaId(w.solo);
  const last = await saved(
    w,
    "Imran",
    w.solo,
    { kind: "customer", customer_id: sharma, new_name: null },
    IMRAN_LINE,
  );
  const out = await applyUndo(last, req(w, "Imran", "hata do"), w.solo, nowOf(w));
  assert.equal(out.reply.en, "Removed the last change on Sharma ji.");
  assert.equal((await w.solo.listJobs()).length, 7);
  assert.equal(
    (
      await applyHistory(
        emptyUnderstood("ask_history"),
        { kind: "customer", customer_id: sharma, new_name: null },
        w.solo,
      )
    ).reply.en,
    "2 earlier jobs. The last one is read out.",
  );

  const reddy = await saved(
    w,
    "Imran",
    w.solo,
    { kind: "customer", customer_id: null, new_name: "Reddy ji" },
    { work_done: "x" },
  );
  await applyUndo(reddy, req(w, "Imran", "hata do"), w.solo, nowOf(w));
  assert.equal(
    (
      await w.kit.db.query<{ n: number }>(
        "SELECT count(*) AS n FROM customer WHERE name = 'Reddy ji'",
      )
    )[0]?.n,
    1,
  );
});

test("undo refuses when anyone has added to the job since", async () => {
  const w = await world();
  const found: Found = { kind: "job", job_id: await jobId(w.team, 141), chosen_by: "named" };
  const raju = await saved(w, "Raju", w.team, found, { work_done: "a" });
  await saved(w, "Salim", w.team, found, { work_done: "b" }, "s2");
  const out = await applyUndo(raju, req(w, "Raju", "hata do"), w.team, nowOf(w));
  assert.equal(out.reply.en, "That job changed since. Say a new update.");
  assert.deepEqual(out.card, { kind: "error", retry: false, doubt: false });
  assert.equal(out.cleared, false);
  assert.equal(
    (
      await w.kit.db.query<{ n: number }>(
        "SELECT count(*) AS n FROM job_update WHERE deleted_at IS NOT NULL",
      )
    )[0]?.n,
    0,
  );
});

test("undo: two sessions of one user, the first is refused", async () => {
  const w = await world();
  const found: Found = { kind: "job", job_id: await jobId(w.team, 141), chosen_by: "named" };
  const a = await saved(w, "Raju", w.team, found, { work_done: "a" }, "A");
  await saved(w, "Raju", w.team, found, { work_done: "b" }, "B");
  assert.equal(
    (await applyUndo(a, req(w, "Raju", "x", "A"), w.team, nowOf(w))).reply.en,
    "That job changed since. Say a new update.",
  );
});

test("undo: a change on another job does not block", async () => {
  const w = await world();
  const raju = await saved(
    w,
    "Raju",
    w.team,
    { kind: "job", job_id: await jobId(w.team, 141), chosen_by: "named" },
    { work_done: "a" },
  );
  await saved(
    w,
    "Salim",
    w.team,
    { kind: "job", job_id: await jobId(w.team, 140), chosen_by: "named" },
    { work_done: "b" },
    "s2",
  );
  assert.equal(
    (await applyUndo(raju, req(w, "Raju", "x"), w.team, nowOf(w))).reply.en,
    "Removed the last change on Sharma ji.",
  );
});

test("undo: the remembered job was removed some other way", async () => {
  const w = await world();
  const last = await saved(
    w,
    "Imran",
    w.solo,
    { kind: "customer", customer_id: null, new_name: null },
    { work_done: "x" },
  );
  await applyUndo(last, req(w, "Imran", "x"), w.solo, nowOf(w));
  const out = await applyUndo(last, req(w, "Imran", "x"), w.solo, nowOf(w));
  assert.equal(out.reply.en, "Nothing to remove.");
  assert.equal(out.cleared, true);
});

test("a due day from the model is a known word or a real date, else none", () => {
  const now = new Date("2026-11-28T18:29:00.000Z"); // 23:59 India time
  assert.equal(dueDate("today", now), "2026-11-28");
  assert.equal(dueDate("tomorrow", now), "2026-11-29");
  assert.equal(dueDate("day_after", now), "2026-11-30");
  assert.equal(dueDate("2026-12-05", now), "2026-12-05");
  for (const bad of ["2026-02-31", "kal", "2026-12-5", "'; DROP TABLE job; --", null])
    assert.equal(dueDate(bad, now), null, String(bad));
});

test("setField writes only listed columns, and only this shop's rows", async () => {
  const w = await world();
  const id = await jobId(w.team, 141);
  const by = w.users.Raju as number;
  await assert.rejects(w.team.setField("job", id, "total", 5, by, nowOf(w)));
  await assert.rejects(w.team.setField("job", id, "complaint; DROP TABLE job", "x", by, nowOf(w)));
  await assert.rejects(w.solo.setField("job", id, "complaint", "x", by, nowOf(w)));
  const rows = await w.kit.db.query("SELECT 1 FROM change_log");
  assert.equal(rows.length, 0);
});

test("a remaining payment that names a customer, with a job open, is refused here and inserts nothing", async () => {
  const w = await world();
  const id = await jobId(w.team, 141);
  const before = await counts(w);
  const u = said({});
  u.paid_now = 500;
  u.target.named = true;
  const out = await applyUpdate(
    u,
    { kind: "customer", customer_id: null, new_name: "Verma ji" },
    req(w, "Meena", "Verma ji ne bache 500 de diye"),
    [],
    w.team,
    nowOf(w),
    { asks: true, create: false, page: id },
  );
  assert.equal(out.card.kind, "error");
  assert.match(out.reply.en, /named another job/);
  assert.deepEqual(await counts(w), before);
});
