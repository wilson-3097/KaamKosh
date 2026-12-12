import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Hisaab } from "@kaamkosh/shared/types";
import type { Db } from "../db.ts";
import { recomputeJob, workTypeOf } from "../recompute.ts";
import {
  giveTo,
  IMRAN_OLD_CUSTOMERS,
  imranOldJobs,
  type OldJob,
  shopOldJobs,
} from "../seedHistory.ts";
import { closeTestDb, IST_NOON, type Kit, makeKit } from "../testkit.ts";
import { addDays, istDay, istDayStartUtc } from "../time.ts";
import { addMonths, hisaab, metrics, monthDays } from "./metrics.ts";

after(closeTestDb);

const IMRAN = ["9000000001", "111111"] as const;
const MEENA = ["9000000002", "222222"] as const;
const RAJU = ["9000000003", "333333"] as const;
const NOW = new Date(IST_NOON); // 28 Nov 2026, 12:00 India time

const get = (kit: Kit, token: string | null, url = "/api/hisaab") =>
  kit.app.inject({
    method: "GET",
    url,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

// ---------------------------------------------------------------- work types

test("work types follow Appendix B: the first type in list order, either script, else other", () => {
  assert.equal(workTypeOf("electrician", ["switch board ki wiring theek ki"]), "wiring");
  assert.equal(workTypeOf("electrician", ["पंखा ठीक किया"]), "fan");
  assert.equal(workTypeOf("electrician", ["MCB badla"]), "mcb_fuse");
  assert.equal(workTypeOf("electrician", [null, "doorbell lagayi"]), "other");
  assert.equal(workTypeOf("vehicle", ["brake oil badla"]), "brakes");
  assert.equal(workTypeOf("vehicle", ["start nahi hoti"]), "battery_electrical");
  assert.equal(workTypeOf("vehicle", ["टायर बदला"]), "chain_tyres");
  assert.equal(workTypeOf("general", ["MCB badla"]), "other");
  // whole words only: "headlight" is not "light"
  assert.equal(workTypeOf("vehicle", ["headlight badli"]), "other");
});

// ---------------------------------------------------------------- a small fixture, counted by hand

const ist = (day: string, hh: number, mm = 0) =>
  new Date(istDayStartUtc(day).getTime() + (hh * 60 + mm) * 60_000).toISOString();

async function insert(q: Db, sql: string, params: unknown[]): Promise<number> {
  return ((await q.query<{ id: number }>(`${sql} RETURNING id`, params))[0] as { id: number }).id;
}

type Up = {
  at: string;
  work?: string;
  amount?: number;
  kind?: string;
  payment?: string;
  status?: string;
  deleted?: boolean;
};

/** A solo electrician with five jobs (and one job in another shop), counted by hand in the tests below. */
async function fixture(db: Db) {
  const shop = await insert(
    db,
    "INSERT INTO shop (name, kind, trade) VALUES ('F', 'solo', 'electrician')",
    [],
  );
  const other = await insert(
    db,
    "INSERT INTO shop (name, kind, trade) VALUES ('G', 'solo', 'electrician')",
    [],
  );
  const user = await insert(
    db,
    `INSERT INTO "user" (shop_id, name, role) VALUES ($1, 'U', 'solo')`,
    [shop],
  );
  const otherUser = await insert(
    db,
    `INSERT INTO "user" (shop_id, name, role) VALUES ($1, 'V', 'solo')`,
    [other],
  );
  const x = await insert(db, "INSERT INTO customer (shop_id, name) VALUES ($1, 'X ji')", [shop]);
  const y = await insert(db, "INSERT INTO customer (shop_id, name) VALUES ($1, 'Y ji')", [shop]);
  let n = 0;
  const job = async (
    s: number,
    u: number,
    c: number | null,
    created: string,
    ups: Up[],
    del = false,
  ) => {
    const id = await insert(
      db,
      "INSERT INTO job (shop_id, number, customer_id, created_by, created_at, deleted_at) VALUES ($1, $2, $3, $4, $5, $6)",
      [s, ++n, c, u, created, del ? created : null],
    );
    for (const up of ups)
      await db.query(
        `INSERT INTO job_update (job_id, user_id, transcript, work_done, amount, amount_kind, payment, status, created_at, deleted_at)
         VALUES ($1, $2, 't', $3, $4, $5, $6, $7, $8, $9)`,
        [
          id,
          u,
          up.work ?? null,
          up.amount ?? null,
          up.kind ?? null,
          up.payment ?? null,
          up.status ?? null,
          up.at,
          up.deleted ? up.at : null,
        ],
      );
    await recomputeJob(db, id);
    return id;
  };
  // A: 00:01 India time on 1 Nov, so it is November's even though it is still 31 Oct in UTC.
  const a = await job(shop, user, x, ist("2026-11-01", 0), [
    { at: ist("2026-11-01", 0, 1), kind: "cost", amount: 200 },
    {
      at: ist("2026-11-01", 0, 1),
      work: "MCB badla",
      amount: 1000,
      kind: "charged",
      payment: "received",
      status: "completed",
    },
  ]);
  // B: 23:59 India time on 31 Oct: October's. Pending.
  await job(shop, user, y, ist("2026-10-30", 10), [
    {
      at: ist("2026-10-31", 23, 59),
      work: "pankha theek kiya",
      amount: 500,
      kind: "charged",
      payment: "pending",
      status: "completed",
    },
  ]);
  // C: two charged amounts (500), a cost of 100, and a removed cost of 999.
  await job(shop, user, x, ist("2026-11-20", 9), [
    { at: ist("2026-11-20", 10), work: "socket badla", amount: 300, kind: "charged" },
    { at: ist("2026-11-20", 11), kind: "cost", amount: 100 },
    { at: ist("2026-11-20", 11, 30), kind: "cost", amount: 999, deleted: true },
    {
      at: ist("2026-11-20", 12),
      amount: 200,
      kind: "charged",
      payment: "received",
      status: "completed",
    },
  ]);
  // D: a removed job: never counted.
  await job(
    shop,
    user,
    x,
    ist("2026-11-10", 9),
    [
      {
        at: ist("2026-11-10", 10),
        work: "fan lagaya",
        amount: 700,
        kind: "charged",
        status: "completed",
      },
    ],
    true,
  );
  // E: still open, payment pending: pending counts it, earned does not.
  await job(shop, user, y, ist("2026-11-25", 9), [
    {
      at: ist("2026-11-25", 10),
      work: "wiring",
      amount: 400,
      kind: "charged",
      payment: "pending",
      status: "in_progress",
    },
  ]);
  // Another shop's November job: never counted here.
  await job(other, otherUser, null, ist("2026-11-15", 9), [
    { at: ist("2026-11-15", 10), work: "MCB", amount: 5000, kind: "charged", status: "completed" },
    { at: ist("2026-11-15", 10), kind: "cost", amount: 900 },
  ]);
  return { shop, other, user, x, y, a };
}

/** The figures of a Hisaab without the labels the server adds for display: what the hand counts below equal. */
type RawHisaab = {
  month: string;
  earned: Pick<Hisaab["earned"], "value" | "jobs" | "average" | "last_month">;
  spent: Pick<Hisaab["spent"], "value" | "kept">;
  pending: Pick<Hisaab["pending"], "value" | "jobs">;
  months: Pick<Hisaab["months"][number], "month" | "earned" | "spent">[];
  work_types: Pick<Hisaab["work_types"][number], "type" | "jobs" | "value">[];
  people: {
    kind: Hisaab["people"]["kind"];
    rows: Pick<Hisaab["people"]["rows"][number], "id" | "name" | "jobs" | "value">[];
  };
};
const raw = (h: Hisaab): RawHisaab => ({
  month: h.month,
  earned: {
    value: h.earned.value,
    jobs: h.earned.jobs,
    average: h.earned.average,
    last_month: h.earned.last_month,
  },
  spent: { value: h.spent.value, kept: h.spent.kept },
  pending: { value: h.pending.value, jobs: h.pending.jobs },
  months: h.months.map((m) => ({ month: m.month, earned: m.earned, spent: m.spent })),
  work_types: h.work_types.map((w) => ({ type: w.type, jobs: w.jobs, value: w.value })),
  people: {
    kind: h.people.kind,
    rows: h.people.rows.map((r) => ({ id: r.id, name: r.name, jobs: r.jobs, value: r.value })),
  },
});

test("Hisaab on a small fixture equals the hand count", async () => {
  const kit = await makeKit({ seed: false });
  const f = await fixture(kit.db);
  const h = raw(await hisaab(kit.db, f.shop, NOW));
  const expected: RawHisaab = {
    month: "2026-11",
    // A 1000 + C 500; B is October's; D is removed; E is open
    earned: { value: 1500, jobs: 2, average: 750, last_month: 0 },
    // A's 200 + C's 100; the removed 999 and the other shop's 900 never count
    spent: { value: 300, kept: 1200 },
    // B 500 and E 400, of any date, and the 300 still due on a part-paid finished job (money due, whatever the payment word)
    pending: { value: 1200, jobs: 3 },
    // the first record is 30 Oct, so June to September are left out, never ₹0
    months: [
      { month: "2026-10", earned: 500, spent: 0 },
      { month: "2026-11", earned: 1500, spent: 300 },
    ],
    work_types: [
      { type: "mcb_fuse", jobs: 1, value: 1000 },
      { type: "switch_socket", jobs: 1, value: 500 },
    ],
    people: {
      kind: "customers",
      rows: [
        { id: f.x, name: "X ji", jobs: 2, value: 1500 },
        { id: f.y, name: "Y ji", jobs: 1, value: 500 },
      ],
    },
  };
  assert.deepEqual(h, expected);
  // the other shop sees only its own
  const g = await hisaab(kit.db, f.other, NOW);
  assert.deepEqual([g.earned.value, g.spent.value], [5000, 900]);
});

test("a parts cost never changes a total and never counts as earned; the W17 sentence adds 450 and 180", async () => {
  const kit = await makeKit({ seed: false });
  const f = await fixture(kit.db);
  const totals = await kit.db.query<{ total: number }>(
    "SELECT total FROM job WHERE shop_id = $1 ORDER BY number",
    [f.shop],
  );
  assert.deepEqual(
    totals.map((t) => t.total),
    [1000, 500, 500, 700, 400],
  );
  const before = await hisaab(kit.db, f.shop, NOW);
  // "Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye", as the two rows the parser will save (P1 item 10,
  // parser part left for later): a charged 450, received, and a cost of 180.
  const id = await insert(
    kit.db,
    "INSERT INTO job (shop_id, number, customer_id, created_by, created_at) VALUES ($1, 99, $2, $3, $4)",
    [f.shop, f.x, f.user, ist("2026-11-28", 11)],
  );
  const t = "Naya MCB lagaya, MCB 180 ka aaya, saadhe char sau liye";
  await kit.db.query(
    `INSERT INTO job_update (job_id, user_id, transcript, work_done, amount, amount_kind, payment, status, created_at)
     VALUES ($1, $2, $3, 'Naya MCB lagaya', 450, 'charged', 'received', 'completed', $4),
            ($1, $2, $3, NULL, 180, 'cost', NULL, NULL, $4)`,
    [id, f.user, t, ist("2026-11-28", 11)],
  );
  await recomputeJob(kit.db, id);
  const after = await hisaab(kit.db, f.shop, NOW);
  assert.equal(after.earned.value - before.earned.value, 450);
  assert.equal(after.spent.value - before.spent.value, 180);
  assert.equal(after.spent.kept - before.spent.kept, 270);
  const job = (
    await kit.db.query<{ total: number; work_type: string }>(
      "SELECT total, work_type FROM job WHERE id = $1",
      [id],
    )
  )[0];
  assert.deepEqual(job, { total: 450, work_type: "mcb_fuse" });
});

test("measures, tables and filters on the fixture", async () => {
  const kit = await makeKit({ seed: false });
  const f = await fixture(kit.db);
  const m = metrics(kit.db, f.shop);
  const nov = monthDays("2026-11", "2026-11-28");
  assert.deepEqual(await m.figure("kept", nov), { value: 1200, jobs: 2 });
  assert.deepEqual(await m.figure("average", { from: "2026-09-01", to: "2026-09-30" }), {
    value: null,
    jobs: 0,
  });
  assert.deepEqual(await m.figure("jobs", nov), { value: 2, jobs: 2 });
  assert.deepEqual(await m.figure("earned", nov, { customer_id: f.y }), { value: 0, jobs: 0 });
  assert.deepEqual(
    await m.figure("pending", nov),
    { value: 300, jobs: 1 },
    "E is not completed, B is October's; the 300 is a finished job paid in part",
  );
  assert.deepEqual(await m.figure("earned", nov, { work_type: "mcb_fuse" }), {
    value: 1000,
    jobs: 1,
  });
  // the shop filter: the other shop's customer id matches nothing here
  assert.deepEqual(await m.figure("earned", nov, { customer_id: 999 }), { value: 0, jobs: 0 });
  assert.deepEqual(
    (await m.table("pending", null, "customer")).map((r) => [r.label, r.jobs, r.value]),
    [
      ["Y ji", 2, 900],
      ["X ji", 1, 300],
    ],
  );
  assert.deepEqual(
    (await m.table("earned", nov, "payment")).map((r) => [r.key, r.value]),
    [
      ["received", 1000],
      ["partial", 500],
    ],
    // job C took 200 of its 500: a part payment
  );
  assert.equal(await m.firstDay(), "2026-10-30");
});

// ---------------------------------------------------------------- the seeded world (W17), counted from the seed lists

type Rec = {
  done: string; // the completion instant
  amount: number;
  payment: "received" | "pending";
  type: string;
  who: string; // customer (solo) or technician (team)
  costs: { at: string; amount: number }[];
  paid?: number; // money already received on a job still owing
  open?: boolean; // not completed: counts only in Pending money
};

const atDay = (daysAgo: number, hour: number, minus = 0) =>
  new Date(
    istDayStartUtc(addDays(istDay(NOW), -daysAgo)).getTime() + hour * 3_600_000 - minus * 60_000,
  ).toISOString();

function fromOld(jobs: OldJob[], who: (j: OldJob) => string, trade: string): Rec[] {
  return jobs.map((j) => ({
    done: atDay(j.daysAgo, j.hour),
    amount: j.amount,
    payment: "received",
    type: workTypeOf(trade, [j.work]),
    who: who(j),
    costs: j.cost === null ? [] : [{ at: atDay(j.daysAgo, j.hour, 30), amount: j.cost }],
  }));
}

/** A recent seeded job (seed.ts): days ago at 11:00 India time, with its parts cost from seedHistory.ts. */
const recent = (
  daysAgo: number,
  amount: number,
  type: string,
  who: string,
  cost: number | null = null,
  payment: "received" | "pending" = "received",
): Rec => ({
  done: atDay(daysAgo, 11),
  amount,
  payment,
  type,
  who,
  costs: cost === null ? [] : [{ at: atDay(daysAgo, 11, 30), amount: cost }],
});

// seed.ts, IMRAN_JOBS, by hand: days ago, amount, work type, customer, cost (seedHistory.ts), payment
const IMRAN_RECENT: Rec[] = [
  recent(53, 850, "appliance", "Mehta ji", 300),
  recent(48, 1200, "switch_socket", "Yadav ji", 350),
  recent(42, 900, "wiring", "Sharma ji"),
  recent(37, 600, "inverter_battery", "Bose ji", 5200),
  recent(31, 250, "fan", "Nair ji"),
  recent(26, 450, "mcb_fuse", "Rao ji", 180),
  recent(21, 2400, "wiring", "Mehta ji", 2900, "pending"),
  recent(16, 150, "lights", "Yadav ji"),
  recent(12, 1800, "switch_socket", "Gupta ji"),
  recent(9, 1400, "fan", "Bose ji", 500, "pending"),
  recent(8, 7800, "inverter_battery", "Kapadia ji", 5400),
  recent(6, 300, "fan", "Sharma ji", 450),
  recent(5, 1750, "fan", "Dalal ji", 2260), // three tasks, each with its cost; the geyser ran at a loss
  { ...recent(4, 3500, "wiring", "Joglekar ji", 1600, "pending"), paid: 2000 }, // part paid
  { ...recent(5, 7500, "wiring", "Rane ji", null, "pending"), paid: 2000, open: true }, // advance on a job still going
  recent(3, 200, "switch_socket", "Nair ji"),
  recent(2, 1100, "wiring", "Mehra ji"),
];
// seed.ts, jobs 117 to 134, by hand: days ago, amount, work type, technician, cost (seedHistory.ts)
const SHOP_RECENT: Rec[] = [
  recent(54, 900, "engine_oil", "Raju"),
  recent(50, 1400, "brakes", "Salim", 600),
  recent(47, 3200, "battery_electrical", "Deepak", 9500),
  recent(44, 1100, "engine_oil", "Raju"),
  recent(40, 650, "chain_tyres", "Salim"),
  recent(37, 400, "clutch_gears", "Deepak"),
  recent(34, 2400, "chain_tyres", "Raju", 1500),
  recent(30, 750, "battery_electrical", "Salim"),
  recent(27, 1800, "other", "Deepak", 700),
  recent(24, 500, "other", "Raju"),
  recent(20, 350, "other", "Salim", 120),
  recent(17, 3600, "clutch_gears", "Deepak"),
  recent(14, 1200, "engine_oil", "Raju", 300),
  recent(10, 700, "other", "Salim", 1400),
  recent(7, 600, "other", "Deepak", 250),
  recent(4, 1100, "engine_oil", "Raju"),
  { ...recent(0, 1500, "engine_oil", "Salim"), done: NOW.toISOString() }, // 133, completed at the seed's now
  { ...recent(0, 600, "brakes", "Deepak"), done: NOW.toISOString() }, // 134
];

/** Hisaab computed in plain JS from the records: the hand count the endpoint must equal. */
function handCount(all: Rec[], kind: "solo" | "team", ids: Map<string, number>): RawHisaab {
  const recs = all.filter((r) => !r.open);
  const today = istDay(NOW);
  const month = today.slice(0, 7);
  const inDays = (at: string, d: { from: string; to: string }) => {
    const day = istDay(new Date(at));
    return day >= d.from && day <= d.to;
  };
  const earned = (d: { from: string; to: string }) => recs.filter((r) => inDays(r.done, d));
  const sum = (rs: Rec[]) => rs.reduce((n, r) => n + r.amount, 0);
  const spent = (d: { from: string; to: string }) =>
    recs
      .flatMap((r) => r.costs)
      .filter((c) => inDays(c.at, d))
      .reduce((n, c) => n + c.amount, 0);
  const thisMonth = monthDays(month, today);
  const now = earned(thisMonth);
  const first = recs.map((r) => istDay(new Date(r.done))).sort()[0] as string;
  const months = [5, 4, 3, 2, 1, 0]
    .map((k) => addMonths(month, -k))
    .filter((mm) => monthDays(mm, today).to >= first)
    .map((mm) => ({
      month: mm,
      earned: sum(earned(monthDays(mm, today))),
      spent: spent(monthDays(mm, today)),
    }));
  const group = (rs: Rec[], key: (r: Rec) => string) => {
    const g = new Map<string, { jobs: number; value: number }>();
    for (const r of rs) {
      const x = g.get(key(r)) ?? { jobs: 0, value: 0 };
      g.set(key(r), { jobs: x.jobs + 1, value: x.value + r.amount });
    }
    return [...g.entries()];
  };
  const types = group(now, (r) => r.type)
    .filter(([t]) => t !== "other")
    .sort((a, b) => b[1].value - a[1].value || b[1].jobs - a[1].jobs);
  const top = types.slice(0, 4);
  const restRecs = now.filter((r) => !top.some(([t]) => t === r.type));
  const work_types = top.map(([type, x]) => ({ type, ...x }));
  if (restRecs.length > 0)
    work_types.push({ type: "other", jobs: restRecs.length, value: sum(restRecs) });
  const peopleFrom =
    kind === "solo" ? earned({ from: `${addMonths(month, -5)}-01`, to: today }) : now;
  const people = group(peopleFrom, (r) => r.who)
    .sort((a, b) => b[1].jobs - a[1].jobs || b[1].value - a[1].value)
    .slice(0, kind === "solo" ? 10 : undefined)
    .map(([name, x]) => ({ id: ids.get(name) as number, name, ...x }));
  const e = sum(now);
  const s = spent(thisMonth);
  const pending = all.filter((r) => r.payment === "pending");
  return {
    month,
    earned: {
      value: e,
      jobs: now.length,
      average: now.length ? Math.round(e / now.length) : null,
      // the same days of last month: a month still running is not set against all of the last one
      last_month: sum(
        earned({
          from: `${addMonths(month, -1)}-01`,
          to: `${addMonths(month, -1)}-${thisMonth.to.slice(8)}`,
        }),
      ),
    },
    spent: { value: s, kept: e - s },
    pending: {
      value: sum(pending) - pending.reduce((n, r) => n + (r.paid ?? 0), 0),
      jobs: pending.length,
    },
    months,
    work_types,
    people: { kind: kind === "solo" ? "customers" : "technicians", rows: people },
  };
}

async function idsOf(kit: Kit, sql: string): Promise<Map<string, number>> {
  const rows = await kit.db.query<{ id: number; name: string }>(sql);
  return new Map(rows.map((r) => [r.name, r.id]));
}

test("W17: Imran's Hisaab on the seeded world equals the count from the seed lists, and is pinned", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const res = await get(kit, await kit.login(...IMRAN));
  assert.equal(res.statusCode, 200);
  const full = JSON.parse(res.body) as Hisaab;
  const h = raw(full);
  const old = giveTo(imranOldJobs(), -1); // four of them are Mehta ji's (-1)
  const recs = [
    ...IMRAN_RECENT,
    ...fromOld(
      old,
      (j) =>
        j.customer < 0 ? "Mehta ji" : (IMRAN_OLD_CUSTOMERS[j.customer] as { name: string }).name,
      "electrician",
    ),
  ];
  const ids = await idsOf(
    kit,
    `SELECT c.id, c.name FROM customer c JOIN shop s ON s.id = c.shop_id WHERE s.kind = 'solo'`,
  );
  assert.deepEqual(h, handCount(recs, "solo", ids));
  // Pinned from seed.ts: November is the eleven newest finished jobs (the open Rane ji job is not among them).
  assert.deepEqual(h.earned, { value: 20850, jobs: 11, average: 1895, last_month: 4150 });
  assert.deepEqual(h.spent, { value: 13290, kept: 7560 });
  // Mehta ji 2,400 and Bose ji 1,400 unpaid, Joglekar ji 1,500 and Rane ji 5,500 still due
  assert.deepEqual(h.pending, { value: 10800, jobs: 4 });
  assert.deepEqual(h.work_types, [
    { type: "inverter_battery", jobs: 1, value: 7800 },
    { type: "wiring", jobs: 3, value: 7000 },
    { type: "fan", jobs: 3, value: 3450 },
    { type: "switch_socket", jobs: 2, value: 2000 },
    { type: "other", jobs: 2, value: 600 },
  ]);
  // The older months come from seedHistory.ts's fixed generator; pinned so a change to it shows here.
  // October is the loss month: 4,150 billed against 5,970 of parts.
  assert.deepEqual(
    h.months.map((m) => [m.month, m.earned, m.spent]),
    [
      ["2026-06", 3900, 900],
      ["2026-07", 2550, 1320],
      ["2026-08", 9600, 3190],
      ["2026-09", 2050, 1330],
      ["2026-10", 4150, 5970],
      ["2026-11", 20850, 13290],
    ],
  );
  assert.deepEqual(
    h.people.rows.map((r) => [r.name, r.jobs, r.value]),
    [
      ["Mehta ji", 6, 6350],
      ["Chauhan ji", 3, 3050],
      ["Saxena ji", 3, 2300],
      ["Pandey ji", 3, 1700],
      ["Tiwari ji", 3, 1000],
      ["Malhotra ji", 2, 3150],
      ["Bose ji", 2, 2000],
      ["Yadav ji", 2, 1350],
      ["Sharma ji", 2, 1200],
      ["Nair ji", 2, 450],
    ],
  );
});

test("W17: Meena's Hisaab on the seeded world equals the count from the seed lists, and is pinned", async () => {
  const kit = await makeKit({ at: IST_NOON });
  const res = await get(kit, await kit.login(...MEENA));
  assert.equal(res.statusCode, 200);
  const full = JSON.parse(res.body) as Hisaab;
  const h = raw(full);
  const recs = [...SHOP_RECENT, ...fromOld(shopOldJobs(), (j) => j.tech as string, "vehicle")];
  const ids = await idsOf(
    kit,
    `SELECT u.id, u.name FROM "user" u JOIN shop s ON s.id = u.shop_id WHERE s.kind = 'team'`,
  );
  const hand = handCount(recs, "team", ids);
  // the hand count knows only the lists' payment words; pending is pinned below (two finished jobs, 133 and 134, with no payment word, and 130)
  assert.deepEqual({ ...h, pending: hand.pending }, hand);
  assert.deepEqual(h.earned, { value: 11950, jobs: 10, average: 1195, last_month: 10050 });
  assert.deepEqual(
    h.months.map((m) => [m.month, m.earned, m.spent]),
    [
      ["2026-06", 9000, 3910],
      ["2026-07", 7600, 3520],
      ["2026-08", 7100, 4840],
      ["2026-09", 8250, 940],
      ["2026-10", 10800, 11600],
      ["2026-11", 11950, 2770],
    ],
  );
  assert.deepEqual(h.spent, { value: 2770, kept: 9180 });
  // Naik ji 700 (marked pending), Menon ji 500 (part paid) and two finished jobs with money still due that no payment word marks (the Pending money list counts them too)
  assert.deepEqual(h.pending, { value: 3300, jobs: 4 });
  assert.deepEqual(h.work_types, [
    { type: "engine_oil", jobs: 3, value: 3800 },
    { type: "clutch_gears", jobs: 1, value: 3600 },
    { type: "brakes", jobs: 1, value: 600 },
    { type: "other", jobs: 5, value: 3950 },
  ]);
  assert.deepEqual(
    h.people.rows.map((r) => [r.name, r.jobs, r.value]),
    [
      ["Deepak", 4, 6600],
      ["Raju", 3, 2800],
      ["Salim", 3, 2550],
    ],
  );
});

test("a correction of the amount changes the price, never the job's parts cost", async () => {
  const kit = await makeKit();
  const t = await kit.login(...IMRAN);
  const job = (
    await kit.db.query<{ id: number }>(
      "SELECT job_id AS id FROM job_update WHERE work_done = 'kitchen ki wiring badli'",
    )
  )[0]?.id as number;
  const r = await kit.say(t, { text: "nahi, amount 2500 hai", screen: "job", job_id: String(job) });
  assert.match(r.reply?.en ?? "", /from ₹2,400 to ₹2,500/);
  const rows = await kit.db.query<{ amount: number; amount_kind: string }>(
    "SELECT amount, amount_kind FROM job_update WHERE job_id = $1 ORDER BY id",
    [job],
  );
  assert.deepEqual(rows, [
    { amount: 2500, amount_kind: "charged" },
    { amount: 2900, amount_kind: "cost" },
  ]);
});

test("Hisaab: a technician gets 403 not_allowed, no token gets 401", async () => {
  const kit = await makeKit();
  const res = await get(kit, await kit.login(...RAJU));
  assert.equal(res.statusCode, 403);
  assert.deepEqual(JSON.parse(res.body), { error: "not_allowed" });
  assert.equal((await get(kit, null)).statusCode, 401);
});

test("Hisaab counts only the caller's shop: a judge kit's sale leaves the team's Imran unchanged", async () => {
  const kit = await makeKit({ seed: "all" });
  const team = JSON.parse((await get(kit, await kit.login(...IMRAN))).body) as Hisaab;
  const judge = await kit.login("9000010001", "710001");
  await kit.say(judge, { text: "Mehta ji ka switch badla, 999 rupaye liye" });
  const judgeH = JSON.parse((await get(kit, judge)).body) as Hisaab;
  const again = JSON.parse((await get(kit, await kit.login(...IMRAN))).body) as Hisaab;
  assert.equal(judgeH.earned.value, team.earned.value + 999);
  assert.deepEqual(again, team);
});
