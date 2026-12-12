// The older rows of the demo world (design section 10), kept small: Imran has no history of his own (his seven jobs are
// all in seed.ts), and Meena's shop has three older jobs, all Dutta ji's, spread over three months (so a customer page
// has a month chart), paid, with a parts cost each. A parts cost is also added to a few of the recent seeded jobs, so
// this month's spending is not empty on the day of the seed. docs/video/DEMO-VIDEO-PLAYBOOK.md lists the jobs the demo
// video uses and the numbers they give.
import type { Db } from "./db.ts";
import { recomputeJob } from "./recompute.ts";
import { addDays, iso, istDay, istDayStartUtc } from "./time.ts";

// The shop's older customers: Dutta ji has the three older jobs, Banerjee ji has none (the empty state).
const SHOP_OLD_CUSTOMERS: {
  name: string;
  spoken: string;
  vehicle: string;
  vehicleSpoken: string;
  last4: string;
}[] = [
  { name: "Dutta ji", spoken: "दत्ता जी", vehicle: "Santro", vehicleSpoken: "सैंट्रो", last4: "6161" },
  {
    name: "Banerjee ji",
    spoken: "बनर्जी जी",
    vehicle: "Kwid",
    vehicleSpoken: "क्विड",
    last4: "6262",
  },
];

// Every older work line in both scripts (gap doc D1), by hand: Hindi in Devanagari only, English plain.
const HISTORY_TEXT: Record<string, { hi: string; en: string }> = {
  "brake pad badle": { hi: "ब्रेक पैड बदले", en: "Replaced the brake pads" },
  "tyre badla": { hi: "टायर बदला", en: "Replaced the tyre" },
  "full service kiya": { hi: "फ़ुल सर्विस की", en: "Did a full service" },
};

const workPair = (work: string): { hi: string; en: string } => {
  const p = HISTORY_TEXT[work];
  if (!p) throw new Error(`seed history: no pair for "${work}"`);
  return p;
};
/** The transcript "<work>, <n> rupaye liye" of an older job, in both scripts. */
const chargedPair = (work: string, n: number) => ({
  hi: `${workPair(work).hi}, ${n} रुपये लिए`,
  en: `${workPair(work).en}, ${n.toLocaleString("en-IN")} rupees charged`,
});
/** The transcript "saamaan <n> ka aaya" of a parts cost, in both scripts. */
const costPair = (n: number) => ({
  hi: `सामान ${n} का आया`,
  en: `Parts cost ${n.toLocaleString("en-IN")} rupees`,
});

// Parts costs on recent seeded jobs, by job number: Imran's and the shop's. Each is the list of parts bought, one line
// each; the cost update says their sum.
type Lines = [string, number][];
const IMRAN_RECENT_COSTS: [number, Lines][] = [
  [1, [["Fan regulator", 450]]], // Sharma ji, regulator billed 300: a small paid loss
  [
    3,
    [
      ["Copper wire", 1900],
      ["Switches and sockets", 1000],
    ],
  ], // Mehta ji, kitchen wiring: billed 2,400, still unpaid, and a loss (October runs at a loss)
  [
    4,
    [
      ["Switch board", 200],
      ["Modular plates", 100],
    ],
  ], // Sharma ji, switch board wiring billed 1,500: a healthy profit
];
const SHOP_RECENT_COSTS: [number, Lines][] = [
  [129, [["Ignition coil", 300]]],
  [130, [["Silencer", 1400]]], // a 700 job with 1,400 of parts: a loss
];

/** The parts of an older job's cost (about 60% on the main part, the rest on a second), so the lines sum to `cost`. */
const PARTS: Record<string, [string, string]> = {
  "brake pad badle": ["Brake pads", "Brake oil"],
  "tyre badla": ["Tyre", "Tube and valve"],
  "full service kiya": ["Engine oil", "Filters"],
};
export function partLines(work: string, cost: number): Lines {
  const names = PARTS[work];
  if (!names) throw new Error(`seed history: no parts for "${work}"`);
  const main = Math.round((cost * 0.6) / 10) * 10;
  return main > 0 && main < cost
    ? [
        [names[0], main],
        [names[1], cost - main],
      ]
    : [[names[0], cost]];
}
const sumOf = (lines: Lines) => lines.reduce((n, [, amount]) => n + amount, 0);

export type OldJob = {
  number: number;
  customer: number; // index into its customer list
  work: string;
  amount: number;
  cost: number | null;
  daysAgo: number;
  hour: number; // India time
  tech: string | null;
};

/** Dutta ji's three older jobs (numbers 97 to 99), oldest first, 150, 105 and 70 days before the seed. Pure. */
export function shopOldJobs(): OldJob[] {
  return [
    {
      number: 97,
      customer: 0,
      work: "full service kiya",
      amount: 1800,
      cost: 600,
      daysAgo: 150,
      hour: 11,
      tech: "Raju",
    },
    {
      number: 98,
      customer: 0,
      work: "tyre badla",
      amount: 2600,
      cost: 1500,
      daysAgo: 105,
      hour: 12,
      tech: "Raju",
    },
    {
      number: 99,
      customer: 0,
      work: "brake pad badle",
      amount: 1200,
      cost: 400,
      daysAgo: 70,
      hour: 11,
      tech: "Deepak",
    },
  ];
}

/** The UTC instant of `hour`:00 India time, `daysAgo` days before the seed day. */
function at(now: Date, daysAgo: number, hour: number, minus = 0): string {
  const start = istDayStartUtc(addDays(istDay(now), -daysAgo)).getTime();
  return iso(new Date(start + hour * 3_600_000 - minus * 60_000));
}

/** Inserts rows in one statement and returns the ids, in order. Values are always bound. */
async function insertMany(q: Db, head: string, rows: unknown[][]): Promise<number[]> {
  if (rows.length === 0) return [];
  const width = rows[0]?.length ?? 0;
  const values = rows
    .map(
      (_, r) => `(${Array.from({ length: width }, (_, c) => `$${r * width + c + 1}`).join(", ")})`,
    )
    .join(", ");
  const out = await q.query<{ id: number }>(`${head} VALUES ${values} RETURNING id`, rows.flat());
  return out.map((x) => x.id);
}

const one = async <T>(q: Db, sql: string, params: unknown[]): Promise<T> => {
  const row = (await q.query<T>(sql, params))[0];
  if (row === undefined) throw new Error(`seed history: nothing for ${sql}`);
  return row;
};

/** Cost lines under the cost update `update` of `job`. */
async function insertCostLines(q: Db, job: number, update: number, lines: Lines): Promise<void> {
  await insertMany(
    q,
    "INSERT INTO job_item (job_id, update_id, description, amount, kind)",
    lines.map(([description, amount]) => [job, update, description, amount, "cost"]),
  );
}

/** A cost update on an existing job, half an hour before the update that completed it, by that update's author. */
async function addRecentCosts(q: Db, shopId: number, costs: [number, Lines][]): Promise<void> {
  for (const [num, lines] of costs) {
    const cost = sumOf(lines);
    const u = await one<{ job_id: number; user_id: number; created_at: string }>(
      q,
      `SELECT up.job_id, up.user_id, up.created_at FROM job_update up JOIN job j ON j.id = up.job_id
        WHERE j.shop_id = $1 AND j.number = $2 AND up.status = 'completed' ORDER BY up.id LIMIT 1`,
      [shopId, num],
    );
    const when = new Date(new Date(u.created_at).getTime() - 30 * 60_000);
    const [update] = await insertMany(
      q,
      "INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, source, created_at, translations)",
      [
        [
          u.job_id,
          u.user_id,
          `saamaan ${cost} ka aaya`,
          cost,
          "cost",
          "seed",
          iso(when),
          JSON.stringify({ transcript: costPair(cost) }),
        ],
      ],
    );
    await insertCostLines(q, u.job_id, update as number, lines);
  }
}

/** Adds the older jobs and their updates (a cost first, then the priced, completed update). */
async function addOldJobs(
  q: Db,
  now: Date,
  shopId: number,
  jobs: OldJob[],
  customerOf: (j: OldJob) => { c: number; m: number | null },
  userOf: (j: OldJob) => number,
  createdBy: number,
): Promise<number[]> {
  const ids = await insertMany(
    q,
    "INSERT INTO job (shop_id, number, customer_id, machine_id, assigned_to, created_by, created_at)",
    jobs.map((j) => {
      const cm = customerOf(j);
      return [
        shopId,
        j.number,
        cm.c,
        cm.m,
        j.tech ? userOf(j) : null,
        createdBy,
        at(now, j.daysAgo, j.hour, 120),
      ];
    }),
  );
  const ups: unknown[][] = [];
  const costOf = new Map<unknown[], { job: number; lines: Lines }>();
  jobs.forEach((j, i) => {
    const job = ids[i] as number;
    if (j.cost !== null) {
      const row: unknown[] = [
        job,
        userOf(j),
        `saamaan ${j.cost} ka aaya`,
        null,
        j.cost,
        "cost",
        null,
        null,
        at(now, j.daysAgo, j.hour, 30),
        JSON.stringify({ transcript: costPair(j.cost) }),
      ];
      ups.push(row);
      costOf.set(row, { job, lines: partLines(j.work, j.cost) });
    }
    ups.push([
      job,
      userOf(j),
      `${j.work}, ${j.amount} rupaye liye`,
      j.work,
      j.amount,
      "charged",
      "received",
      "completed",
      at(now, j.daysAgo, j.hour),
      JSON.stringify({
        transcript: chargedPair(j.work, j.amount),
        work_done: workPair(j.work),
      }),
    ]);
  });
  // Oldest first, so that update ids follow time within the history.
  ups.sort((a, b) => String(a[8]).localeCompare(String(b[8])));
  const updateIds = await insertMany(
    q,
    "INSERT INTO job_update (job_id, user_id, transcript, work_done, amount, amount_kind, payment, status, created_at, translations, source)",
    ups.map((u) => [...u.slice(0, 9), u[9], "seed"]),
  );
  for (const [i, u] of ups.entries()) {
    const cost = costOf.get(u);
    if (cost) await insertCostLines(q, cost.job, updateIds[i] as number, cost.lines);
  }
  for (const id of ids) await recomputeJob(q, id);
  return ids;
}

async function seedSoloHistory(q: Db, shopId: number): Promise<void> {
  await addRecentCosts(q, shopId, IMRAN_RECENT_COSTS);
}

async function seedTeamHistory(q: Db, now: Date, shopId: number): Promise<void> {
  const members = await q.query<{ id: number; name: string }>(
    `SELECT id, name FROM "user" WHERE shop_id = $1`,
    [shopId],
  );
  const userId = (name: string) => members.find((m) => m.name === name)?.id as number;
  const meena = userId("Meena");
  await addRecentCosts(q, shopId, SHOP_RECENT_COSTS);
  const customers = await insertMany(
    q,
    "INSERT INTO customer (shop_id, name, name_spoken)",
    SHOP_OLD_CUSTOMERS.map((c) => [shopId, c.name, c.spoken]),
  );
  const machines = await insertMany(
    q,
    "INSERT INTO machine (shop_id, customer_id, label, label_spoken, plate_last4)",
    SHOP_OLD_CUSTOMERS.map((c, i) => [shopId, customers[i], c.vehicle, c.vehicleSpoken, c.last4]),
  );
  const ids = await addOldJobs(
    q,
    now,
    shopId,
    shopOldJobs(),
    (j) => ({ c: customers[j.customer] as number, m: machines[j.customer] as number }),
    (j) => userId(j.tech as string),
    meena,
  );
  await q.query(
    "UPDATE job SET confirmed_by = $2, confirmed_at = completed_at + interval '3 hours' WHERE id = ANY($1::int[])",
    [ids, meena],
  );
}

/** Adds the history to the newest solo shop and the newest team shop: the world seed.ts has just built. */
export async function seedHistory(q: Db, now: Date): Promise<void> {
  const shop = (kind: string) =>
    one<{ id: number }>(q, "SELECT max(id) AS id FROM shop WHERE kind = $1", [kind]);
  await seedSoloHistory(q, (await shop("solo")).id);
  await seedTeamHistory(q, now, (await shop("team")).id);
}
