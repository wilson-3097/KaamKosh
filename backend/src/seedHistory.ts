// The six-month history of design section 10 (P1 item 10), so Hisaab and the chat have months to count.
// Run once per world (the default seed is the team's only), right after seed.ts has built that world's two shops. Every list is fixed and every choice
// comes from one seeded generator, so each world, and every reseed on the same day, gets the same history.
//
// Choices (plan open question 3, then the video demo data): Imran's older jobs are 1 to 2 a spell, in nine-day spells
// 55 to 180 days before the seed, on twelve made-up customers of his own (never Sharma, Verma or Gupta, whose histories
// the sample lines read); a parts cost on about half, at 10 to 35% of the price. The shop's jobs 97 to 116 run 60 to 180
// days back, on twelve made-up customers with a vehicle each, spread over Raju, Salim and Deepak at random, completed
// and confirmed, with a parts cost on about three in four, at 20 to 50% of the price. Every older job is paid. A few
// of the existing recent jobs (none of Sharma, Verma, Gupta, or 133 and 134) get a parts cost too, so this month's
// spending is not empty on the day of the seed. Imran's jobs are then renumbered by date, so his numbers follow time.
// docs/video/DEMO-VIDEO-PLAYBOOK.md lists the jobs the demo video uses and the numbers they give.
import type { Db } from "./db.ts";
import { recomputeJob } from "./recompute.ts";
import { addDays, iso, istDay, istDayStartUtc } from "./time.ts";

const HISTORY_SEED = 20261128;

/** mulberry32: a small fixed generator, so the history is the same on every run. */
export function generator(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Imran's older customers. Disjoint from his recent seven, from every name of the shop, and from Reddy.
export const IMRAN_OLD_CUSTOMERS: { name: string; spoken: string }[] = [
  { name: "Kulkarni ji", spoken: "कुलकर्णी जी" },
  { name: "Saxena ji", spoken: "सक्सेना जी" },
  { name: "Mishra ji", spoken: "मिश्रा जी" },
  { name: "Pandey ji", spoken: "पांडे जी" },
  { name: "Tiwari ji", spoken: "तिवारी जी" },
  { name: "Chauhan ji", spoken: "चौहान जी" },
  { name: "Bansal ji", spoken: "बंसल जी" },
  { name: "Malhotra ji", spoken: "मल्होत्रा जी" },
  { name: "Arora ji", spoken: "अरोड़ा जी" },
  { name: "Sethi ji", spoken: "सेठी जी" },
  { name: "Khanna ji", spoken: "खन्ना जी" },
  { name: "Rastogi ji", spoken: "रस्तोगी जी" },
];

// Electrician work, with its usual price. Every work type of shared/workTypes.ts appears, and "other" too.
const IMRAN_OLD_WORK: [string, number][] = [
  ["ghar ki wiring badli", 3500],
  ["naya fitting lagaya", 900],
  ["taar badla", 400],
  ["MCB badla", 450],
  ["fuse theek kiya", 200],
  ["DB box lagaya", 1600],
  ["pankha theek kiya", 300],
  ["fan ka regulator badla", 350],
  ["naya ceiling fan lagaya", 600],
  ["geyser theek kiya", 700],
  ["cooler ki motor badli", 900],
  ["mixer theek kiya", 350],
  ["switch board badla", 650],
  ["naya socket lagaya", 250],
  ["inverter lagaya", 1200],
  ["inverter ki battery badli", 800],
  ["tubelight lagayi", 300],
  ["LED bulb lagaye", 250],
  ["doorbell lagayi", 300],
  ["meter ki shikayat dekhi", 200],
];

// The shop's older customers, each with a vehicle no other customer has.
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
  {
    name: "Rathore ji",
    spoken: "राठौर जी",
    vehicle: "Bullet",
    vehicleSpoken: "बुलेट",
    last4: "6363",
  },
  { name: "Shetty ji", spoken: "शेट्टी जी", vehicle: "Verna", vehicleSpoken: "वर्ना", last4: "6464" },
  { name: "Kamath ji", spoken: "कामत जी", vehicle: "Duster", vehicleSpoken: "डस्टर", last4: "6565" },
  {
    name: "Fernandes ji",
    spoken: "फर्नांडिस जी",
    vehicle: "Scorpio",
    vehicleSpoken: "स्कॉर्पियो",
    last4: "6767",
  },
  { name: "Gill ji", spoken: "गिल जी", vehicle: "Ciaz", vehicleSpoken: "सियाज़", last4: "6868" },
  { name: "Sandhu ji", spoken: "संधू जी", vehicle: "Apache", vehicleSpoken: "अपाचे", last4: "6969" },
  { name: "Mathur ji", spoken: "माथुर जी", vehicle: "Shine", vehicleSpoken: "शाइन", last4: "7171" },
  {
    name: "Tripathi ji",
    spoken: "त्रिपाठी जी",
    vehicle: "Ignis",
    vehicleSpoken: "इग्निस",
    last4: "7272",
  },
  {
    name: "Srivastava ji",
    spoken: "श्रीवास्तव जी",
    vehicle: "Amaze",
    vehicleSpoken: "अमेज़",
    last4: "7373",
  },
  { name: "Bhalla ji", spoken: "भल्ला जी", vehicle: "Glanza", vehicleSpoken: "ग्लैंज़ा", last4: "7474" },
];

// Vehicle work, with its usual price. Every vehicle work type appears, and "other" too.
const SHOP_OLD_WORK: [string, number][] = [
  ["brake pad badle", 1200],
  ["disc brake theek kiya", 800],
  ["clutch cable badli", 450],
  ["gear box theek kiya", 2500],
  ["battery badli", 3800],
  ["self motor theek kiya", 1100],
  ["headlight ki wiring theek ki", 600],
  ["chain sprocket badla", 1400],
  ["tyre badla", 2600],
  ["puncture theek kiya", 150],
  ["engine oil badla", 700],
  ["full service kiya", 1800],
  ["air filter badla", 450],
  ["dent nikala aur paint kiya", 3000],
  ["side glass badla", 1600],
  ["AC gas bhari", 1500],
  ["horn theek kiya", 250],
];
const SHOP_TECHS = ["Raju", "Salim", "Deepak"];

// Every older work line in both scripts (gap doc D1), by hand: Hindi in Devanagari only, English plain.
const HISTORY_TEXT: Record<string, { hi: string; en: string }> = {
  "ghar ki wiring badli": { hi: "घर की वायरिंग बदली", en: "Rewired the house" },
  "naya fitting lagaya": { hi: "नई फ़िटिंग लगाई", en: "Installed a new fitting" },
  "taar badla": { hi: "तार बदला", en: "Replaced the wire" },
  "MCB badla": { hi: "एमसीबी बदला", en: "Replaced the MCB" },
  "fuse theek kiya": { hi: "फ़्यूज़ ठीक किया", en: "Fixed the fuse" },
  "DB box lagaya": { hi: "डीबी बॉक्स लगाया", en: "Installed a DB box" },
  "pankha theek kiya": { hi: "पंखा ठीक किया", en: "Repaired the fan" },
  "fan ka regulator badla": { hi: "पंखे का रेगुलेटर बदला", en: "Replaced the fan regulator" },
  "naya ceiling fan lagaya": { hi: "नया सीलिंग फ़ैन लगाया", en: "Installed a new ceiling fan" },
  "geyser theek kiya": { hi: "गीज़र ठीक किया", en: "Repaired the geyser" },
  "cooler ki motor badli": { hi: "कूलर की मोटर बदली", en: "Replaced the cooler motor" },
  "mixer theek kiya": { hi: "मिक्सर ठीक किया", en: "Repaired the mixer" },
  "switch board badla": { hi: "स्विच बोर्ड बदला", en: "Replaced the switch board" },
  "naya socket lagaya": { hi: "नया सॉकेट लगाया", en: "Fitted a new socket" },
  "inverter lagaya": { hi: "इन्वर्टर लगाया", en: "Installed an inverter" },
  "inverter ki battery badli": { hi: "इन्वर्टर की बैटरी बदली", en: "Replaced the inverter battery" },
  "tubelight lagayi": { hi: "ट्यूबलाइट लगाई", en: "Fitted a tubelight" },
  "LED bulb lagaye": { hi: "एलईडी बल्ब लगाए", en: "Fitted LED bulbs" },
  "doorbell lagayi": { hi: "डोरबेल लगाई", en: "Fitted a doorbell" },
  "meter ki shikayat dekhi": { hi: "मीटर की शिकायत देखी", en: "Looked into the meter complaint" },
  "brake pad badle": { hi: "ब्रेक पैड बदले", en: "Replaced the brake pads" },
  "disc brake theek kiya": { hi: "डिस्क ब्रेक ठीक किया", en: "Repaired the disc brake" },
  "clutch cable badli": { hi: "क्लच केबल बदली", en: "Replaced the clutch cable" },
  "gear box theek kiya": { hi: "गियर बॉक्स ठीक किया", en: "Repaired the gearbox" },
  "battery badli": { hi: "बैटरी बदली", en: "Replaced the battery" },
  "self motor theek kiya": { hi: "सेल्फ मोटर ठीक किया", en: "Repaired the self-start motor" },
  "headlight ki wiring theek ki": {
    hi: "हेडलाइट की वायरिंग ठीक की",
    en: "Fixed the headlight wiring",
  },
  "chain sprocket badla": { hi: "चेन स्प्रॉकेट बदला", en: "Replaced the chain sprocket" },
  "tyre badla": { hi: "टायर बदला", en: "Replaced the tyre" },
  "puncture theek kiya": { hi: "पंक्चर ठीक किया", en: "Fixed the puncture" },
  "engine oil badla": { hi: "इंजन ऑयल बदला", en: "Changed the engine oil" },
  "full service kiya": { hi: "फ़ुल सर्विस की", en: "Did a full service" },
  "air filter badla": { hi: "एयर फ़िल्टर बदला", en: "Replaced the air filter" },
  "dent nikala aur paint kiya": {
    hi: "डेंट निकाला और पेंट किया",
    en: "Removed the dent and repainted",
  },
  "side glass badla": { hi: "साइड ग्लास बदला", en: "Replaced the side glass" },
  "AC gas bhari": { hi: "एसी की गैस भरी", en: "Refilled the AC gas" },
  "horn theek kiya": { hi: "हॉर्न ठीक किया", en: "Fixed the horn" },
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

// Parts costs on recent seeded jobs, by job number: Imran's (before renumbering) and the shop's. Each is the list of
// parts bought, one line each; the cost update says their sum.
type Lines = [string, number][];
const IMRAN_RECENT_COSTS: [number, Lines][] = [
  [1, [["Heating element", 300]]], // Mehta ji, geyser element
  [
    2,
    [
      ["Switch board", 200],
      ["Modular plates", 150],
    ],
  ], // Yadav ji
  [6, [["MCB", 180]]], // Rao ji
  [4, [["Inverter battery", 5200]]], // Bose ji: a bought-in battery cost more than was billed (October runs at a loss)
  [
    7,
    [
      ["Copper wire", 1900],
      ["Switches and sockets", 1000],
    ],
  ], // Mehta ji, kitchen wiring: billed 2,400, still unpaid, and a loss
  [
    10,
    [
      ["Regulators", 300],
      ["Fan fittings", 200],
    ],
  ], // Bose ji, two fans
  [11, [["Fan regulator", 450]]], // Sharma ji, regulator billed 300: a small paid loss
  [
    14,
    [
      ["Inverter", 2400],
      ["Battery", 3000],
    ],
  ], // Kapadia ji, billed 7,800: a big job with a healthy profit
  [
    18,
    [
      ["DB box", 900],
      ["MCBs", 700],
    ],
  ], // Joglekar ji, DB box and wiring billed 3,500, part paid
];
const SHOP_RECENT_COSTS: [number, Lines][] = [
  [118, [["Brake pads", 600]]],
  [
    119,
    [
      ["Battery", 4200],
      ["Wiring harness", 5300],
    ],
  ], // a 3,200 bill with 9,500 of parts (October runs at a loss)
  [123, [["Tyres", 1500]]],
  [125, [["AC gas", 700]]],
  [127, [["Spark plugs", 120]]],
  [130, [["Silencer", 1400]]], // a 700 job with 1,400 of parts: a loss
  [129, [["Ignition coil", 300]]],
  [131, [["Headlight bulb", 250]]],
];

/** The parts of an older job's cost (about 60% on the main part, the rest on a second), so the lines sum to `cost`. */
const PARTS: Record<string, [string, string]> = {
  "ghar ki wiring badli": ["Copper wire", "Conduit pipe"],
  "naya fitting lagaya": ["Light fitting", "Holder"],
  "taar badla": ["Copper wire", "Insulation tape"],
  "MCB badla": ["MCB", "Connectors"],
  "fuse theek kiya": ["Fuse wire", "Fuse holder"],
  "DB box lagaya": ["DB box", "MCBs"],
  "pankha theek kiya": ["Fan capacitor", "Bearing"],
  "fan ka regulator badla": ["Fan regulator", "Switch"],
  "naya ceiling fan lagaya": ["Ceiling fan", "Down rod"],
  "geyser theek kiya": ["Heating element", "Thermostat"],
  "cooler ki motor badli": ["Cooler motor", "Pump"],
  "mixer theek kiya": ["Mixer jar coupler", "Carbon brushes"],
  "switch board badla": ["Switch board", "Modular plates"],
  "naya socket lagaya": ["Socket", "Wire"],
  "inverter lagaya": ["Inverter", "Cables"],
  "inverter ki battery badli": ["Inverter battery", "Terminals"],
  "tubelight lagayi": ["LED tubelight", "Holder"],
  "LED bulb lagaye": ["LED bulbs", "Holders"],
  "doorbell lagayi": ["Doorbell", "Wire"],
  "meter ki shikayat dekhi": ["Meter seal", "Wire"],
  "brake pad badle": ["Brake pads", "Brake oil"],
  "disc brake theek kiya": ["Disc rotor", "Caliper kit"],
  "clutch cable badli": ["Clutch cable", "Grease"],
  "gear box theek kiya": ["Gear set", "Gearbox oil"],
  "battery badli": ["Battery", "Terminals"],
  "self motor theek kiya": ["Starter brushes", "Bendix"],
  "headlight ki wiring theek ki": ["Headlight wiring", "Relay"],
  "chain sprocket badla": ["Chain sprocket kit", "Chain lube"],
  "tyre badla": ["Tyre", "Tube and valve"],
  "puncture theek kiya": ["Puncture patch", "Valve"],
  "engine oil badla": ["Engine oil", "Oil filter"],
  "full service kiya": ["Engine oil", "Filters"],
  "air filter badla": ["Air filter", "Gasket"],
  "dent nikala aur paint kiya": ["Paint", "Putty"],
  "side glass badla": ["Side glass", "Seal"],
  "AC gas bhari": ["AC gas", "O-rings"],
  "horn theek kiya": ["Horn", "Relay"],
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

const round10 = (x: number) => Math.max(10, Math.round(x / 10) * 10);
const pick = <T>(rand: () => number, list: T[]): T => list[Math.floor(rand() * list.length)] as T;

/**
 * Real shops have thin and losing jobs too. By job number, so the random stream is untouched: every
 * 9th job cost more than it was billed (a loss), every 5th kept little (cost about 70% of the bill).
 */
function withBadJobs(j: OldJob): OldJob {
  if (j.number % 9 === 0) return { ...j, cost: round10(j.amount * 1.2) };
  if (j.number % 5 === 0) return { ...j, cost: round10(j.amount * 0.7) };
  return j;
}

/** Imran's older jobs, oldest first, numbered from 1. Pure: the same list every time. */
export function imranOldJobs(): OldJob[] {
  const rand = generator(HISTORY_SEED);
  const out: OldJob[] = [];
  // Nine-day spells back from day 180 to day 55, all older than the twelve (the oldest is 53 days back): 1 or 2
  // jobs a spell on distinct days, so about 20 in all (a demo-sized history: six months of bars, no pile of rows).
  for (let start = 180; start - 8 >= 55; start -= 9) {
    const n = 1 + Math.floor(rand() * 2);
    const days = new Set<number>();
    while (days.size < n) days.add(start - Math.floor(rand() * 9));
    for (const d of [...days].sort((a, b) => b - a)) {
      const [work, price] = pick(rand, IMRAN_OLD_WORK);
      const amount = Math.max(100, Math.round((price * (0.8 + rand() * 0.4)) / 50) * 50);
      const cost = rand() < 0.5 ? round10(amount * (0.1 + rand() * 0.25)) : null;
      out.push({
        number: out.length + 1,
        customer: Math.floor(rand() * IMRAN_OLD_CUSTOMERS.length),
        work,
        amount,
        cost,
        daysAgo: d,
        hour: 10 + Math.floor(rand() * 8),
        tech: null,
      });
    }
  }
  return out.map(withBadJobs);
}

// Showcase: one customer with four paid jobs spread over five months, so the customer page chart has bars (Imran's
// Mehta ji, next to his unpaid kitchen job; Meena's shop's Dutta ji). Four of the generated older jobs, the ones nearest
// these ages in days, go to that customer, so no job is added and no number moves.
const SPREAD = [70, 105, 140, 172];
export function giveTo(jobs: OldJob[], customer: number): OldJob[] {
  const picked = new Set<number>();
  for (const age of SPREAD) {
    const free = jobs.filter((j) => !picked.has(j.number));
    const near = free.reduce((a, b) =>
      Math.abs(b.daysAgo - age) < Math.abs(a.daysAgo - age) ? b : a,
    );
    picked.add(near.number);
  }
  return jobs.map((j) => (picked.has(j.number) ? { ...j, customer } : j));
}

/** The shop's jobs 97 to 116, oldest first, 180 down to 60 days before the seed. Pure. */
export function shopOldJobs(): OldJob[] {
  const rand = generator(HISTORY_SEED + 1);
  const out: OldJob[] = [];
  for (let i = 0; i < 20; i++) {
    const [work, price] = pick(rand, SHOP_OLD_WORK);
    const amount = Math.max(100, Math.round((price * (0.8 + rand() * 0.4)) / 50) * 50);
    const cost = rand() < 0.75 ? round10(amount * (0.2 + rand() * 0.3)) : null;
    out.push({
      number: 97 + i,
      customer: Math.floor(rand() * SHOP_OLD_CUSTOMERS.length),
      work,
      amount,
      cost,
      daysAgo: 180 - Math.round((i * 120) / 19),
      hour: 10 + Math.floor(rand() * 8),
      tech: pick(rand, SHOP_TECHS),
    });
  }
  return out.map(withBadJobs);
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

async function seedSoloHistory(q: Db, now: Date, shopId: number): Promise<void> {
  const imran = (
    await one<{ id: number }>(q, `SELECT id FROM "user" WHERE shop_id = $1 AND role = 'solo'`, [
      shopId,
    ])
  ).id;
  await addRecentCosts(q, shopId, IMRAN_RECENT_COSTS);
  const customers = await insertMany(
    q,
    "INSERT INTO customer (shop_id, name, name_spoken)",
    IMRAN_OLD_CUSTOMERS.map((c) => [shopId, c.name, c.spoken]),
  );
  const jobs = imranOldJobs();
  // Numbered after the recent twelve first, then every job is renumbered by date below.
  const offset = (
    await one<{ n: number }>(
      q,
      "SELECT coalesce(max(number), 0) AS n FROM job WHERE shop_id = $1",
      [shopId],
    )
  ).n;
  const mehta = (
    await one<{ id: number }>(
      q,
      "SELECT id FROM customer WHERE shop_id = $1 AND name = 'Mehta ji'",
      [shopId],
    )
  ).id;
  await addOldJobs(
    q,
    now,
    shopId,
    giveTo(
      jobs.map((j) => ({ ...j, number: j.number + offset })),
      -1,
    ),
    (j) => ({ c: j.customer < 0 ? mehta : (customers[j.customer] as number), m: null }),
    () => imran,
    imran,
  );
  // Two steps, so the unique (shop, number) never sees two rows with one number.
  await q.query("UPDATE job SET number = -number WHERE shop_id = $1", [shopId]);
  await q.query(
    `UPDATE job SET number = r.n FROM (
       SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM job WHERE shop_id = $1) r
      WHERE job.id = r.id`,
    [shopId],
  );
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
    giveTo(shopOldJobs(), 0),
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
  await seedSoloHistory(q, now, (await shop("solo")).id);
  await seedTeamHistory(q, now, (await shop("team")).id);
}
