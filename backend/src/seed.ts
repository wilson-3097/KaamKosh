// The sample world of design section 10: the team's (Imran, Meena's shop). Judge-kit and every other login start
// empty (sign-in makes an account on first use). `worldCount` above 1 is for tests that need a second world.

import { JUDGE_KITS, type Login, TEAM_LOGINS } from "./config.ts";
import { clearAll, connect, type Db, isEmpty } from "./db.ts";
import { recomputeJob } from "./recompute.ts";
import type { Pairs } from "./say/types.ts";
import { seedHistory } from "./seedHistory.ts";
import { newTeamCode } from "./teamCode.ts";
import { addDays, iso, istDay, istDayStartUtc } from "./time.ts";

type Role = Login["role"];

type Person = {
  name: string;
  spoken: string;
  phone: string | null;
  otp: string | null;
  role: Role;
};
type World = {
  imran: Person;
  meena: Person;
  raju: Person;
  salim: Person;
  deepak: Person;
  kit: boolean;
};

type UpdateSeed = {
  job: number; // the job's number in its shop
  by: string; // the member's name
  at: Date;
  transcript: string;
  diagnosis?: string;
  work?: string;
  needs?: string;
  amount?: number;
  kind?: "charged" | "estimate" | "total" | "payment";
  payment?: "received" | "pending";
  status?: "in_progress" | "waiting_parts" | "completed";
  // a cost request the manager already answered (the Home feed shows the answer)
  decided?: { by: string; at: Date; decision: "approved" | "sent_back" };
};

const SPOKEN: Record<string, string> = {
  Imran: "इमरान",
  Meena: "मीना",
  Raju: "राजू",
  Salim: "सलीम",
  Deepak: "दीपक",
};

function worldFrom(
  imran: Login,
  meena: Login,
  raju: Login,
  salim: Login | null,
  deepak: Login | null,
  kit: boolean,
): World {
  const p = (l: Login | null, name: string, role: Role): Person => ({
    name,
    spoken: SPOKEN[name] ?? name,
    phone: l?.phone ?? null,
    otp: l?.otp ?? null,
    role,
  });
  return {
    imran: p(imran, "Imran", "solo"),
    meena: p(meena, "Meena", "manager"),
    raju: p(raju, "Raju", "technician"),
    salim: p(salim, "Salim", "technician"),
    deepak: p(deepak, "Deepak", "technician"),
    kit,
  };
}

function worlds(): World[] {
  const by = (n: string) => TEAM_LOGINS.find((l) => l.name === n) ?? null;
  const team = worldFrom(
    by("Imran") as Login,
    by("Meena") as Login,
    by("Raju") as Login,
    by("Salim"),
    by("Deepak"),
    false,
  );
  const kits = JUDGE_KITS.map((k) => worldFrom(k.imran, k.meena, k.raju, null, null, true));
  return [team, ...kits];
}

async function insertId(q: Db, sql: string, params: unknown[]): Promise<number> {
  const rows = await q.query<{ id: number }>(`${sql} RETURNING id`, params);
  const id = rows[0]?.id;
  if (id === undefined) throw new Error("insert returned no id");
  return id;
}

// Every seeded free text in both scripts (gap doc D1), written by hand: the Hindi in Devanagari only, loan words
// included; the English plain. Keyed by the raw text, which stays as said. A transcript "<work>, <n> rupaye" is
// built from its work line.
const TEXT: Record<string, { hi: string; en: string }> = {
  // team: work done
  "oil aur filter badla": { hi: "ऑयल और फ़िल्टर बदला", en: "Changed the oil and filter" },
  "engine tuning ki": { hi: "इंजन ट्यूनिंग की", en: "Tuned the engine" },
  "silencer theek kiya": { hi: "साइलेंसर ठीक किया", en: "Fixed the silencer" },
  "self start theek kiya": { hi: "सेल्फ स्टार्ट ठीक किया", en: "Fixed the self start" },
  "clutch plate badli": { hi: "क्लच प्लेट बदली", en: "Replaced the clutch plate" },
  "service aur wash kiya": { hi: "सर्विस और धुलाई की", en: "Serviced and washed" },
  "brake oil badla": { hi: "ब्रेक ऑयल बदला", en: "Changed the brake oil" },
  // team: complaints
  "gaadi bandh ho jaati hai": { hi: "गाड़ी बंद हो जाती है", en: "The vehicle keeps stalling" },
  "AC thanda nahi karta": { hi: "एसी ठंडा नहीं करता", en: "AC is not cooling" },
  "chain se awaaz": { hi: "चेन से आवाज़", en: "Noise from the chain" },
  "start nahi hoti": { hi: "स्टार्ट नहीं होती", en: "Does not start" },
  "chain dheeli hai": { hi: "चेन ढीली है", en: "The chain is loose" },
  "service due hai": { hi: "सर्विस का समय हो गया है", en: "Service is due" },
  "brake se awaaz aa rahi hai": { hi: "ब्रेक से आवाज़ आ रही है", en: "Noise from the brakes" },
  // team: the open jobs' findings, needs and sentences
  "gas leak mili": { hi: "गैस लीक मिली", en: "Found a gas leak" },
  battery: { hi: "बैटरी चाहिए", en: "Needs a battery" },
  "chain set": { hi: "चेन सेट चाहिए", en: "Needs a chain set" },
  "kaam chalu hai": { hi: "काम चालू है", en: "Work is in progress" },
  "gas leak mili, kaam chalu hai": {
    hi: "गैस लीक मिली, काम चालू है",
    en: "Found a gas leak, work is in progress",
  },
  "parts ka wait hai": { hi: "पार्ट्स का इंतज़ार है", en: "Waiting for parts" },
  "battery chahiye, saadhe chaar hazaar ka kharcha hai": {
    hi: "बैटरी चाहिए, साढ़े चार हज़ार का खर्चा है",
    en: "Needs a battery, it will cost 4,500 rupees",
  },
  "chain set chahiye, atharah sau ka kharcha hai": {
    hi: "चेन सेट चाहिए, अठारह सौ का खर्चा है",
    en: "Needs a chain set, it will cost 1,800 rupees",
  },
  "WagonR ka kaam chalu hai": { hi: "वैगनआर का काम चालू है", en: "Work on the WagonR is in progress" },
  // Imran
  "switch board ki wiring theek ki": {
    hi: "स्विचबोर्ड की वायरिंग ठीक की",
    en: "Fixed the switchboard wiring",
  },
  "kitchen ki wiring badli": { hi: "रसोई की वायरिंग बदली", en: "Rewired the kitchen" },
  "dukaan ka meter board theek kiya": {
    hi: "दुकान का मीटर बोर्ड ठीक किया",
    en: "Fixed the meter board at the shop",
  },
  "pankhe ka regulator badla": { hi: "पंखे का रेगुलेटर बदला", en: "Replaced the fan regulator" },
  // Imran's staged jobs for the demo (an open job with an estimate waiting, an advance and a part payment)
  "naye flat ki wiring chalu hai": {
    hi: "नए फ़्लैट की वायरिंग चालू है",
    en: "Wiring of the new flat is in progress",
  },
  inverter: { hi: "इन्वर्टर चाहिए", en: "Needs an inverter" },
  "inverter chahiye, saadhe paanch hazaar ka kharcha hai": {
    hi: "इन्वर्टर चाहिए, साढ़े पाँच हज़ार का खर्चा है",
    en: "Needs an inverter, it will cost 5,500 rupees",
  },
  "ghar ki wiring shuru ki": { hi: "घर की वायरिंग शुरू की", en: "Started rewiring the house" },
  "ghar ki wiring shuru ki, bill saadhe saat hazaar": {
    hi: "घर की वायरिंग शुरू की, बिल साढ़े सात हज़ार",
    en: "Started rewiring the house, bill 7,500 rupees",
  },
  "do hazaar advance mile": { hi: "दो हज़ार एडवांस मिले", en: "2,000 rupees advance received" },
  "pandrah sau mile": { hi: "पंद्रह सौ मिले", en: "1,500 rupees received" },
  "oil filter": { hi: "ऑयल फ़िल्टर चाहिए", en: "Needs an oil filter" },
  "oil filter chahiye, chaar sau ka kharcha hai": {
    hi: "ऑयल फ़िल्टर चाहिए, चार सौ का खर्चा है",
    en: "Needs an oil filter, it will cost 400 rupees",
  },
  // the playbook's pre-done jobs: a job of three tasks that ran at a loss, and two new team jobs
  "fan, geyser aur switch ka kaam kiya": {
    hi: "पंखा, गीज़र और स्विच का काम किया",
    en: "Did the fan, geyser and switch",
  },
  // showcase jobs: a long timeline (Imran's Deshmukh ji, Meena's Patel ji) and a part payment on Menon ji
  "purani wiring kharab mili": { hi: "पुरानी वायरिंग खराब मिली", en: "Found the old wiring damaged" },
  "compressor aa gaya, kaam chalu hai": {
    hi: "कंप्रेसर आ गया, काम चालू है",
    en: "Compressor arrived, work is in progress",
  },
  "battery check ki": { hi: "बैटरी चेक की", en: "Checked the battery" },
  "battery ka order diya": { hi: "बैटरी का ऑर्डर दिया", en: "Ordered the battery" },
  "compressor ka wait hai": { hi: "कंप्रेसर का इंतज़ार है", en: "Waiting for the compressor" },
  "saat sau mile": { hi: "सात सौ मिले", en: "700 rupees received" },
  "engine garam ho jaata hai": { hi: "इंजन गरम हो जाता है", en: "The engine overheats" },
  "steering bhaari hai": { hi: "स्टीयरिंग भारी है", en: "The steering is heavy" },
  "XUV700 ka kaam chalu hai": {
    hi: "एक्सयूवी सात सौ का काम चालू है",
    en: "Work on the XUV700 is in progress",
  },
};

/** The pair of a seeded text. Throws on a text with none, so no seeded text goes without. */
export function seedPair(raw: string): { hi: string; en: string } {
  const p = TEXT[raw];
  if (p) return p;
  const paid = /^(.+), (\d+) rupaye$/.exec(raw);
  const work = paid ? TEXT[paid[1] as string] : undefined;
  if (!paid || !work) throw new Error(`no seed pair for "${raw}"`);
  const n = Number(paid[2]);
  return { hi: `${work.hi}, ${n} रुपये`, en: `${work.en}, ${n.toLocaleString("en-IN")} rupees` };
}

function seedPairs(u: UpdateSeed): Pairs {
  const out: Pairs = { transcript: seedPair(u.transcript) };
  if (u.diagnosis) out.diagnosis = seedPair(u.diagnosis);
  if (u.work) out.work_done = seedPair(u.work);
  if (u.needs) out.needs = seedPair(u.needs);
  return out;
}

async function insertUpdates(
  q: Db,
  jobIds: Map<number, number>,
  userIds: Map<string, number>,
  ups: UpdateSeed[],
) {
  // Oldest first, so that ids follow time.
  const sorted = [...ups].sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const u of sorted) {
    await q.query(
      `INSERT INTO job_update (job_id, user_id, transcript, diagnosis, work_done, needs, amount, amount_kind, payment, status, source, created_at, translations, decision, decided_by, decided_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'seed', $11, $12, $13, $14, $15)`,
      [
        jobIds.get(u.job),
        userIds.get(u.by),
        u.transcript,
        u.diagnosis ?? null,
        u.work ?? null,
        u.needs ?? null,
        u.amount ?? null,
        u.kind ?? null,
        u.payment ?? null,
        u.status ?? null,
        iso(u.at),
        JSON.stringify(seedPairs(u)),
        u.decided?.decision ?? null,
        u.decided ? userIds.get(u.decided.by) : null,
        u.decided ? iso(u.decided.at) : null,
      ],
    );
  }
}

async function recomputeAll(q: Db, jobIds: Map<number, number>) {
  for (const id of jobIds.values()) await recomputeJob(q, id);
}

/** The UTC instant of 11:00 India time, `daysAgo` days before the seed day. */
function daysAgoAt(now: Date, daysAgo: number): Date {
  return new Date(istDayStartUtc(addDays(istDay(now), -daysAgo)).getTime() + 11 * 3_600_000);
}

/**
 * An instant earlier today (India time): `f` of the way from midnight to `now`, so every "earlier today" event is
 * today and before the seed moment, whatever the hour the seed runs (at 00:01 they all fall in that first minute).
 */
function todayAt(now: Date, f: number): Date {
  const start = istDayStartUtc(istDay(now)).getTime();
  return new Date(start + Math.floor((now.getTime() - start) * f));
}

/** `hours` before `now`, but not before the start of today's first stretch: an event that is "today" at any hour of the seed. */
function recentAgo(now: Date, hours: number): Date {
  return new Date(Math.max(now.getTime() - hours * 3_600_000, todayAt(now, 0.05).getTime()));
}

/** "HH:MM" India time for a visit later today: about two hours on, on the half hour, never after 21:30. */
function laterToday(now: Date, plusMinutes = 0): string {
  const start = istDayStartUtc(istDay(now)).getTime();
  const mins = Math.ceil((now.getTime() - start) / 60_000 + 105 + plusMinutes);
  const m = Math.min(Math.ceil(mins / 30) * 30, 21 * 60 + 30);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

type Cust = { name: string; spoken: string; place?: string };
type Vehicle = { label: string; spoken: string; last4: string };

// The two finished jobs with money still owing (Menon ji part paid, Naik ji unpaid and a loss).
const MONEY_OWED: { c: Cust; v: Vehicle }[] = [
  {
    c: { name: "Menon ji", spoken: "मेनन जी" },
    v: { label: "Hunter", spoken: "हंटर", last4: "1212" },
  },
  {
    c: { name: "Naik ji", spoken: "नाइक जी" },
    v: { label: "Platina", spoken: "प्लेटिना", last4: "1313" },
  },
];

// Profile fields of the three demo logins (Andheri East, Mumbai), kept in line with the Community member rows below.
const PROFILES: Record<
  string,
  [address: string, profession: string, expertise: string, areas: string]
> = {
  Imran: [
    "Shop 4, Chakala Road, Andheri East, Mumbai 400099",
    "Electrician",
    "House wiring, inverters, fans, meter boards",
    "Andheri East, Marol, Chakala",
  ],
  Meena: [
    "Gala 12, MIDC Central Road, Andheri East, Mumbai 400093",
    "Vehicle mechanic",
    "Two-wheeler and car service, tyres, batteries",
    "Andheri East, Saki Naka, MIDC",
  ],
  Raju: [
    "Gala 12, MIDC Central Road, Andheri East, Mumbai 400093",
    "Vehicle mechanic",
    "Two-wheeler service, brakes, tyres",
    "Andheri East, Saki Naka, JB Nagar",
  ],
};

async function seedTeam(q: Db, now: Date, w: World): Promise<void> {
  const shopId = await insertId(
    q,
    "INSERT INTO shop (name, kind, trade, team_code) VALUES ('Meena Service Centre', 'team', 'vehicle', $1)",
    [newTeamCode()],
  );
  const userIds = new Map<string, number>();
  for (const p of [w.meena, w.raju, w.salim, w.deepak]) {
    userIds.set(
      p.name,
      await insertId(
        q,
        `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role, no_voice_cap, address, profession, expertise, areas) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          shopId,
          p.name,
          p.spoken,
          p.phone,
          p.otp,
          p.role,
          w.kit,
          ...(PROFILES[p.name] ?? [null, null, null, null]),
        ],
      ),
    );
  }
  const meena = userIds.get("Meena");

  const customer = (c: Cust) =>
    insertId(
      q,
      "INSERT INTO customer (shop_id, name, name_spoken, place) VALUES ($1, $2, $3, $4)",
      [shopId, c.name, c.spoken, c.place ?? null],
    );
  const machine = (customerId: number, v: Vehicle) =>
    insertId(
      q,
      "INSERT INTO machine (shop_id, customer_id, label, label_spoken, plate_last4) VALUES ($1, $2, $3, $4, $5)",
      [shopId, customerId, v.label, v.spoken, v.last4],
    );

  const named: Record<string, { c: number; m: number }> = {};
  const add = async (key: string, c: Cust, v: Vehicle) => {
    const cid = await customer(c);
    named[key] = { c: cid, m: await machine(cid, v) };
  };
  const sharma = await customer({ name: "Sharma ji", spoken: "शर्मा जी" });
  const sharmaSwift = await machine(sharma, { label: "Swift", spoken: "स्विफ्ट", last4: "1234" });
  const sharmaWagon = await machine(sharma, { label: "WagonR", spoken: "वैगन आर", last4: "4321" });
  await add(
    "khan",
    { name: "Khan sahab", spoken: "खान साहब" },
    { label: "Splendor", spoken: "स्प्लेंडर", last4: "2468" },
  );
  await add(
    "iyer",
    { name: "Iyer ji", spoken: "अय्यर जी" },
    { label: "i20", spoken: "आई ट्वेंटी", last4: "7788" },
  );
  await add(
    "joshi",
    { name: "Joshi ji", spoken: "जोशी जी" },
    { label: "Pulsar", spoken: "पल्सर", last4: "9090" },
  );
  await add(
    "patel",
    { name: "Patel ji", spoken: "पटेल जी" },
    { label: "Alto", spoken: "अल्टो", last4: "3141" },
  );
  await add(
    "singh",
    { name: "Singh ji", spoken: "सिंह जी" },
    { label: "Bolero", spoken: "बोलेरो", last4: "5566" },
  );
  await add(
    "dubey",
    { name: "Dubey ji", spoken: "दुबे जी" },
    { label: "Dzire", spoken: "डिज़ायर", last4: "6021" },
  );
  await add(
    "thomas",
    { name: "Thomas ji", spoken: "थॉमस जी" },
    { label: "Access", spoken: "एक्सेस", last4: "8810" },
  );
  await add(
    "verma",
    { name: "Verma ji", spoken: "वर्मा जी" },
    { label: "Activa", spoken: "एक्टिवा", last4: "5678" },
  );
  // Two for the playbook: Rathod ji's job waits to be given to someone, Kohli ji's is with Raju
  await add(
    "rathod",
    { name: "Rathod ji", spoken: "राठौड़ जी" },
    { label: "Ecosport", spoken: "इकोस्पोर्ट", last4: "2929" },
  );
  await add(
    "kohli",
    { name: "Kohli ji", spoken: "कोहली जी" },
    { label: "XUV700", spoken: "एक्सयूवी सात सौ", last4: "7007" },
  );
  const owed: { c: number; m: number }[] = [];
  for (const o of MONEY_OWED) {
    const cid = await customer(o.c);
    owed.push({ c: cid, m: await machine(cid, o.v) });
  }

  const today = istDay(now);
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);

  type JobSeed = {
    n: number;
    c: number;
    m: number;
    complaint: string | null;
    due: string | null;
    to: string | null;
    created: Date;
    repeat: boolean;
    confirm: boolean;
  };
  const jobs: JobSeed[] = [];
  const ups: UpdateSeed[] = [];

  // Seven finished and confirmed jobs, 44 down to 10 days before the seed, at 11:00 India time (the rest of the shop's
  // older jobs are Dutta ji's three in seedHistory.ts). Sharma's Swift twice (the repeat vehicle), Verma's Activa once,
  // Menon ji part paid (700 of 1,200 received) and Naik ji unpaid on a job that cost more than it billed.
  const done: [number, { c: number; m: number }, string, number, number, string, boolean][] = [
    [120, { c: sharma, m: sharmaSwift }, "oil aur filter badla", 1100, 44, "Raju", false],
    [124, named.verma ?? { c: 0, m: 0 }, "self start theek kiya", 750, 30, "Salim", false],
    [128, { c: sharma, m: sharmaSwift }, "clutch plate badli", 3600, 17, "Deepak", true],
    [129, owed[0] ?? { c: 0, m: 0 }, "engine tuning ki", 1200, 14, "Salim", false],
    [130, owed[1] ?? { c: 0, m: 0 }, "silencer theek kiya", 700, 10, "Salim", false],
  ];
  for (const [n, cm, work, amount, daysAgo, tech, repeat] of done) {
    const at = daysAgoAt(now, daysAgo);
    jobs.push({
      n,
      c: cm.c,
      m: cm.m,
      complaint: null,
      due: null,
      to: tech,
      created: new Date(at.getTime() - 86_400_000),
      repeat,
      confirm: true,
    });
    ups.push({
      job: n,
      by: tech,
      at,
      transcript: `${work}, ${amount} rupaye`,
      work,
      amount,
      kind: "charged",
      status: "completed",
      // job 130 is finished and not yet paid: a loss job with money pending
      payment: n === 130 ? "pending" : n === 129 ? undefined : "received",
    });
    // job 129 (Menon ji, 1,200) is part paid: 700 received, 500 still due
    if (n === 129)
      ups.push({
        job: n,
        by: tech,
        at: new Date(at.getTime() + 60_000),
        transcript: "saat sau mile",
        amount: 700,
        kind: "payment",
        payment: "received",
      });
  }

  // Jobs 133 and 134: completed earlier today, awaiting the OK (Raju's and Deepak's), at two points of the day.
  for (const [n, key, tech, work, amount, f] of [
    [133, "dubey", "Raju", "service aur wash kiya", 1500, 0.4],
    [134, "thomas", "Deepak", "brake oil badla", 600, 0.55],
  ] as const) {
    const ids = named[key];
    jobs.push({
      n,
      c: ids?.c ?? 0,
      m: ids?.m ?? 0,
      complaint: null,
      due: today,
      to: tech,
      created: hoursAgo(26),
      repeat: false,
      confirm: false,
    });
    ups.push({
      job: n,
      by: tech,
      at: todayAt(now, f),
      transcript: `${work}, ${amount} rupaye`,
      work,
      amount,
      kind: "charged",
      status: "completed",
    });
  }
  // Job 133 had a cost request answered today (approved by Meena), job 136 took an advance: the feed's decision and payment.
  ups.push(
    {
      job: 133,
      by: "Raju",
      at: todayAt(now, 0.3),
      transcript: "oil filter chahiye, chaar sau ka kharcha hai",
      needs: "oil filter",
      amount: 400,
      kind: "estimate",
      decided: { by: "Meena", at: todayAt(now, 0.6), decision: "approved" },
    },
    {
      job: 136,
      by: "Deepak",
      at: todayAt(now, 0.62),
      transcript: "do hazaar advance mile",
      amount: 2000,
      kind: "payment",
      payment: "received",
    },
  );

  // Jobs 135 to 141: the open ones.
  const open: {
    n: number;
    c: number;
    m: number;
    complaint: string | null;
    due: string;
    to: string | null;
    created: Date;
    repeat?: boolean;
  }[] = [
    {
      n: 135,
      c: named.singh?.c ?? 0,
      m: named.singh?.m ?? 0,
      complaint: "gaadi bandh ho jaati hai",
      due: today,
      to: "Raju",
      created: hoursAgo(50),
    },
    {
      n: 136,
      c: named.patel?.c ?? 0,
      m: named.patel?.m ?? 0,
      complaint: "AC thanda nahi karta",
      due: addDays(today, -2),
      to: "Deepak",
      created: hoursAgo(120),
    },
    {
      n: 137,
      c: named.joshi?.c ?? 0,
      m: named.joshi?.m ?? 0,
      complaint: "chain se awaaz",
      due: addDays(today, 2),
      to: "Salim",
      created: hoursAgo(70),
    },
    {
      n: 138,
      c: named.iyer?.c ?? 0,
      m: named.iyer?.m ?? 0,
      complaint: "start nahi hoti",
      due: addDays(today, 1),
      to: "Raju",
      created: hoursAgo(60),
    },
    {
      n: 139,
      c: named.khan?.c ?? 0,
      m: named.khan?.m ?? 0,
      complaint: "chain dheeli hai",
      due: addDays(today, -1),
      to: "Deepak",
      created: hoursAgo(100),
    },
    {
      n: 140,
      c: sharma,
      m: sharmaWagon,
      complaint: "service due hai",
      due: today,
      to: "Salim",
      created: hoursAgo(30),
    },
    {
      n: 141,
      c: sharma,
      m: sharmaSwift,
      complaint: "brake se awaaz aa rahi hai",
      due: addDays(today, 1),
      to: "Raju",
      created: recentAgo(now, 2),
      repeat: true,
    },
  ];
  // Jobs 142 and 143, for the manager's voice assign and for Raju's own work: a new job nobody has, and one in progress with Raju.
  open.push(
    {
      n: 142,
      c: named.rathod?.c ?? 0,
      m: named.rathod?.m ?? 0,
      complaint: "engine garam ho jaata hai",
      due: addDays(today, 1),
      to: null,
      created: recentAgo(now, 1),
    },
    {
      n: 143,
      c: named.kohli?.c ?? 0,
      m: named.kohli?.m ?? 0,
      complaint: "steering bhaari hai",
      due: addDays(today, 1),
      to: "Raju",
      created: hoursAgo(6),
    },
  );
  // Jobs 135 and 137 are given to nobody (their update came from Raju and Salim, who took a look): the manager
  // assigns them by voice ("Raju ko do").
  for (const j of open) if (j.n === 135 || j.n === 137) j.to = null;
  for (const j of open) jobs.push({ ...j, repeat: j.repeat ?? false, confirm: false });
  ups.push(
    { job: 135, by: "Raju", at: hoursAgo(20), transcript: "kaam chalu hai", status: "in_progress" },
    {
      job: 136,
      by: "Deepak",
      at: hoursAgo(48),
      transcript: "gas leak mili, kaam chalu hai",
      diagnosis: "gas leak mili",
      status: "in_progress",
    },
    // Job 136 (Patel ji's AC) has the long timeline: six changes over five days, waiting twice
    {
      job: 136,
      by: "Deepak",
      at: hoursAgo(110),
      transcript: "kaam chalu hai",
      status: "in_progress",
    },
    {
      job: 136,
      by: "Deepak",
      at: hoursAgo(96),
      transcript: "compressor ka wait hai",
      status: "waiting_parts",
    },
    {
      job: 136,
      by: "Deepak",
      at: hoursAgo(72),
      transcript: "compressor aa gaya, kaam chalu hai",
      status: "in_progress",
    },
    {
      job: 136,
      by: "Deepak",
      at: hoursAgo(30),
      transcript: "compressor ka wait hai",
      status: "waiting_parts",
    },
    {
      job: 136,
      by: "Deepak",
      at: recentAgo(now, 4),
      transcript: "kaam chalu hai",
      status: "in_progress",
    },
    {
      job: 137,
      by: "Salim",
      at: hoursAgo(40),
      transcript: "parts ka wait hai",
      status: "waiting_parts",
    },
    // Job 138 (Iyer ji's i20, with Raju) has a long timeline of its own: five changes, so a technician sees one too
    { job: 138, by: "Raju", at: hoursAgo(56), transcript: "kaam chalu hai", status: "in_progress" },
    {
      job: 138,
      by: "Raju",
      at: hoursAgo(48),
      transcript: "battery check ki",
      work: "battery check ki",
    },
    {
      job: 138,
      by: "Raju",
      at: hoursAgo(30),
      transcript: "parts ka wait hai",
      status: "waiting_parts",
    },
    {
      job: 138,
      by: "Raju",
      at: hoursAgo(20),
      transcript: "battery ka order diya",
      work: "battery ka order diya",
      status: "waiting_parts",
    },
    {
      job: 138,
      by: "Raju",
      at: todayAt(now, 0.7),
      transcript: "battery chahiye, saadhe chaar hazaar ka kharcha hai",
      needs: "battery",
      amount: 4500,
      kind: "estimate",
      status: "waiting_parts",
    },
    {
      job: 139,
      by: "Deepak",
      at: hoursAgo(30),
      transcript: "chain set chahiye, atharah sau ka kharcha hai",
      needs: "chain set",
      amount: 1800,
      kind: "estimate",
      status: "waiting_parts",
    },
    {
      job: 140,
      by: "Salim",
      at: recentAgo(now, 5),
      transcript: "WagonR ka kaam chalu hai",
      status: "in_progress",
    },
    {
      job: 143,
      by: "Raju",
      at: recentAgo(now, 3),
      transcript: "XUV700 ka kaam chalu hai",
      status: "in_progress",
    },
  );

  jobs.sort((a, b) => a.n - b.n);
  const jobIds = new Map<number, number>();
  const seenMachine = new Set<number>();
  for (const j of jobs) {
    const id = await insertId(
      q,
      `INSERT INTO job (shop_id, number, customer_id, machine_id, complaint, due_date, assigned_to, is_repeat, created_by, created_at, complaint_t)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        shopId,
        j.n,
        j.c,
        j.m,
        j.complaint,
        j.due,
        j.to === null ? null : userIds.get(j.to),
        j.repeat,
        meena,
        iso(j.created),
        j.complaint === null ? null : JSON.stringify(seedPair(j.complaint)),
      ],
    );
    jobIds.set(j.n, id);
    seenMachine.add(j.m);
  }
  await insertUpdates(q, jobIds, userIds, ups);
  await recomputeAll(q, jobIds);
  for (const j of jobs.filter((x) => x.confirm)) {
    await q.query(
      "UPDATE job SET confirmed_by = $2, confirmed_at = completed_at + interval '3 hours' WHERE id = $1",
      [jobIds.get(j.n), meena],
    );
  }
  // Naik ji's job (130) was OK'd by Meena late today: the feed's "confirmed". Visits: two today, two tomorrow.
  await q.query("UPDATE job SET confirmed_at = $2 WHERE id = $1", [
    jobIds.get(130),
    iso(todayAt(now, 0.85)),
  ]);
  for (const [num, time] of [
    [135, laterToday(now)],
    [140, laterToday(now, 60)],
    [138, "11:30"],
    [143, "15:00"],
  ] as const)
    await q.query("UPDATE job SET visit_time = $2 WHERE id = $1", [jobIds.get(num), time]);
}

// Imran's seven jobs, oldest first (numbers 1 to 7 follow time): the four finished ones here (customer key, the work, the
// amount, days ago, payment), then Dalal ji's three tasks, Rane ji's advance and Deshmukh ji's open job below. Parts
// costs are in seedHistory.ts, by these numbers. Today's events (the Home feed) are on the open jobs: Rane ji's bill and
// advance, Deshmukh ji's work; no job is finished today, so the day's counts stay as the tests pin them.
const IMRAN_JOBS: [string, string, number, number, "received" | "pending"][] = [
  ["sharma", "pankhe ka regulator badla", 300, 165, "received"],
  ["gupta", "dukaan ka meter board theek kiya", 1800, 100, "received"],
  ["mehta", "kitchen ki wiring badli", 2400, 38, "pending"],
  ["sharma", "switch board ki wiring theek ki", 1500, 6, "received"],
];
// Kapadia ji and Nair ji have no job: the customer list's empty state.
const IMRAN_PEOPLE: Record<
  string,
  { name: string; spoken: string; place?: string; placeSpoken?: string }
> = {
  sharma: { name: "Sharma ji", spoken: "शर्मा जी", place: "Sector 12", placeSpoken: "सेक्टर 12" },
  gupta: { name: "Gupta ji", spoken: "गुप्ता जी", place: "dukaan", placeSpoken: "दुकान" },
  mehta: { name: "Mehta ji", spoken: "मेहता जी" },
  rane: { name: "Rane ji", spoken: "राणे जी" },
  deshmukh: { name: "Deshmukh ji", spoken: "देशमुख जी" },
  dalal: { name: "Dalal ji", spoken: "दलाल जी" },
  kapadia: { name: "Kapadia ji", spoken: "कपाड़िया जी" },
  nair: { name: "Nair ji", spoken: "नायर जी" },
};

async function seedSolo(q: Db, now: Date, w: World): Promise<void> {
  const shopId = await insertId(
    q,
    "INSERT INTO shop (name, kind, trade) VALUES ('Imran Electricals', 'solo', 'electrician')",
    [],
  );
  const imran = await insertId(
    q,
    `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role, no_voice_cap, address, profession, expertise, areas) VALUES ($1, $2, $3, $4, $5, 'solo', $6, $7, $8, $9, $10)`,
    [
      shopId,
      w.imran.name,
      w.imran.spoken,
      w.imran.phone,
      w.imran.otp,
      w.kit,
      ...(PROFILES.Imran as string[]),
    ],
  );
  const customers = new Map<string, number>();
  for (const [key, c] of Object.entries(IMRAN_PEOPLE)) {
    customers.set(
      key,
      await insertId(
        q,
        "INSERT INTO customer (shop_id, name, name_spoken, place, place_spoken) VALUES ($1, $2, $3, $4, $5)",
        [shopId, c.name, c.spoken, c.place ?? null, c.placeSpoken ?? null],
      ),
    );
  }
  const jobIds = new Map<number, number>();
  const ups: UpdateSeed[] = [];
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
  const addJob = async (n: number, key: string, created: Date) => {
    jobIds.set(
      n,
      await insertId(
        q,
        "INSERT INTO job (shop_id, number, customer_id, created_by, created_at) VALUES ($1, $2, $3, $4, $5)",
        [shopId, n, customers.get(key), imran, iso(created)],
      ),
    );
  };
  let n = 0;
  for (const [key, work, amount, daysAgo, payment] of IMRAN_JOBS) {
    n++;
    const done = daysAgoAt(now, daysAgo);
    await addJob(n, key, new Date(done.getTime() - 3_600_000));
    ups.push({
      job: n,
      by: "Imran",
      at: done,
      transcript: `${work}, ${amount} rupaye`,
      work,
      amount,
      kind: "charged",
      payment,
      status: "completed",
    });
  }

  // Job 5: done in three tasks with what each cost: the geyser cost more than it was billed, so the job ran at a loss
  // (the playbook's pre-done "multi-task with a loss"; the live one is Verma ji's).
  n++;
  const dalalAt = daysAgoAt(now, 5);
  const dalalJob = n;
  await addJob(n, "dalal", new Date(dalalAt.getTime() - 3_600_000));
  const addCost = async (job: number, at: Date, lines: [string, number][]) => {
    const cost = lines.reduce((sum, [, c]) => sum + c, 0);
    const update = await insertId(
      q,
      `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, source, created_at, translations)
       VALUES ($1, $2, $3, $4, 'cost', 'seed', $5, $6)`,
      [
        jobIds.get(job),
        imran,
        `saamaan ${cost} ka aaya`,
        cost,
        iso(at),
        JSON.stringify({
          transcript: {
            hi: `सामान ${cost} का आया`,
            en: `Parts cost ${cost.toLocaleString("en-IN")} rupees`,
          },
        }),
      ],
    );
    for (const [description, amount] of lines)
      await q.query(
        "INSERT INTO job_item (job_id, update_id, description, amount, kind) VALUES ($1, $2, $3, $4, 'cost')",
        [jobIds.get(job), update, description, amount],
      );
  };
  await addCost(dalalJob, new Date(dalalAt.getTime() - 30 * 60_000), [
    ["Fan", 400],
    ["Geyser", 1800],
    ["Switch", 60],
  ]);
  ups.push({
    job: n,
    by: "Imran",
    at: dalalAt,
    transcript: "fan, geyser aur switch ka kaam kiya, 1750 rupaye",
    work: "fan, geyser aur switch ka kaam kiya",
    amount: 1750,
    kind: "charged",
    payment: "received",
    status: "completed",
  });

  // Job 4's parts bill (Sharma ji, switch board wiring billed 1,500: a healthy profit) came in today: the feed's "cost".
  await addCost(4, todayAt(now, 0.4), [
    ["Switch board", 200],
    ["Modular plates", 100],
  ]);

  // Job 6, Rane ji: an advance taken on a job still going (7,500 billed, 2,000 received): the part payment the video
  // adds to. Job 7, Deshmukh ji: open, no bill yet, an estimate waiting and a long timeline of five changes in two days.
  const rane = daysAgoAt(now, 5);
  const raneJob = ++n;
  await addJob(raneJob, "rane", rane);
  const deshmukh = ++n;
  await addJob(deshmukh, "deshmukh", hoursAgo(50));
  ups.push(
    {
      job: raneJob,
      by: "Imran",
      at: todayAt(now, 0.3),
      transcript: "ghar ki wiring shuru ki, bill saadhe saat hazaar",
      work: "ghar ki wiring shuru ki",
      amount: 7500,
      kind: "total",
      status: "in_progress",
    },
    {
      job: raneJob,
      by: "Imran",
      at: todayAt(now, 0.5),
      transcript: "do hazaar advance mile",
      amount: 2000,
      kind: "payment",
      payment: "received",
    },
    {
      job: deshmukh,
      by: "Imran",
      at: hoursAgo(48),
      transcript: "naye flat ki wiring chalu hai",
      work: "naye flat ki wiring chalu hai",
      status: "in_progress",
    },
    {
      job: deshmukh,
      by: "Imran",
      at: hoursAgo(38),
      transcript: "purani wiring kharab mili",
      diagnosis: "purani wiring kharab mili",
    },
    {
      job: deshmukh,
      by: "Imran",
      at: hoursAgo(26),
      transcript: "inverter chahiye, saadhe paanch hazaar ka kharcha hai",
      needs: "inverter",
      amount: 5500,
      kind: "estimate",
      // A solo worker has no team status board: an open job is "in progress" (waiting_parts is the team's word).
      status: "in_progress",
    },
    {
      job: deshmukh,
      by: "Imran",
      at: hoursAgo(12),
      transcript: "kaam chalu hai",
      status: "in_progress",
    },
    {
      job: deshmukh,
      by: "Imran",
      at: recentAgo(now, 2),
      transcript: "kaam chalu hai",
      status: "in_progress",
    },
  );
  await insertUpdates(q, jobIds, new Map([["Imran", imran]]), ups);
  await recomputeAll(q, jobIds);
  // Visits: Deshmukh ji's later today, Rane ji's tomorrow morning (the Home timeline's "later today" and "tomorrow").
  for (const [num, due, time] of [
    [deshmukh, istDay(now), laterToday(now)],
    [raneJob, addDays(istDay(now), 1), "10:30"],
  ] as const)
    await q.query("UPDATE job SET due_date = $2, visit_time = $3 WHERE id = $1", [
      jobIds.get(num),
      due,
      time,
    ]);
}

// Community (docs/design/community-proposal-2026-12-13.html): one area, the demo logins as members, a few sample members
// who are real user rows with no login code (otp null: /api/login refuses them), their open jobs offered, parts and an ask.
const AREA = "Andheri East";
const MEMBER_DOES: Record<string, string> = {
  Imran: "Wiring, inverters, fans, meter boards",
  Meena: "Two-wheeler and car service, tyres",
  Raju: "Two-wheeler service, brakes, tyres",
};
// Part and labour items are matched to Imran's seeded jobs (copper wire, switches and sockets, the fan regulator
// bill...) by their key words; Imran is over on copper wire and switches and sockets, under on the regulator work.
const RATES: [string, string, number, number, number][] = [
  ["part", "Copper wire", 1500, 1750, 14],
  ["part", "Switches and sockets", 700, 900, 12],
  ["part", "Fan regulator", 400, 520, 9],
  ["part", "Modular plates", 90, 130, 11],
  ["part", "Geyser", 1700, 2200, 8],
  ["part", "MCB 32A", 280, 340, 14],
  ["part", "LED bulb 9 W", 85, 110, 15],
  ["part", "Anchor 6 A switch", 15, 25, 7],
  ["labour", "Regulator replacement", 400, 600, 10],
  ["labour", "Kitchen wiring", 2200, 3000, 9],
  ["labour", "Switch board wiring", 1200, 1800, 8],
  ["labour", "Meter board repair", 1500, 2200, 6],
  ["labour", "Ceiling fan repair", 300, 500, 13],
  ["labour", "Inverter installation", 800, 1200, 7],
];
// name, trade, area, does, phone (obviously a sample), free today, the job they offer [work, customer, days from today]
type Sample = [
  string,
  string,
  string,
  string,
  string,
  boolean,
  [string, string, number, string] | null,
];
const SAMPLE_MEMBERS: Sample[] = [
  [
    "Salim Shaikh",
    "Electrician",
    "Marol",
    "Wiring, inverter, fans",
    "9999900001",
    true,
    ["Geyser not heating", "Kapoor ji", 0, "गीज़र गरम नहीं हो रहा"],
  ],
  [
    "Ravi Kadam",
    "AC and fridge",
    "Saki Naka",
    "AC service, fridge, compressors",
    "9999900002",
    true,
    ["Split AC gas refill", "Nair ji", 1, "स्प्लिट एसी में गैस भरनी है"],
  ],
  ["Anil Pawar", "Plumber", "JB Nagar", "Pipes, taps, tank cleaning", "9999900003", false, null],
];

/** Seeds Community once: nothing happens when the rates are already there (so the live database can add it without a reset). */
export async function seedCommunity(q: Db, now: Date, worldCount: number): Promise<void> {
  if (((await q.query<{ n: number }>("SELECT count(*) AS n FROM community_rate"))[0]?.n ?? 0) > 0)
    return;
  const today = istDay(now);
  const joined = "2026-10-12";
  const idOf = async (phone: string | null) =>
    phone === null
      ? undefined
      : (await q.query<{ id: number }>('SELECT id FROM "user" WHERE phone = $1', [phone]))[0]?.id;
  for (const w of worlds().slice(0, worldCount))
    for (const p of [w.imran, w.meena, w.raju]) {
      const id = await idOf(p.phone);
      if (id !== undefined)
        await q.query(
          "INSERT INTO community_member (user_id, area, does, joined_on) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING",
          [id, AREA, MEMBER_DOES[p.name] ?? null, joined],
        );
    }
  for (const [kind, item, low, high, reports] of RATES)
    await q.query(
      "INSERT INTO community_rate (area, kind, item, low, high, reports) VALUES ($1, $2, $3, $4, $5, $6)",
      [AREA, kind, item, low, high, reports],
    );
  const sample = new Map<string, number>();
  for (const [name, trade, area, does, phone, free, offer] of SAMPLE_MEMBERS) {
    const shop = await insertId(q, "INSERT INTO shop (name, kind, trade) VALUES ($1, 'solo', $2)", [
      `${name} (sample)`,
      trade,
    ]);
    const user = await insertId(
      q,
      `INSERT INTO "user" (shop_id, name, phone, otp, role) VALUES ($1, $2, $3, NULL, 'solo')`,
      [shop, name, phone],
    );
    sample.set(name, user);
    await q.query(
      "INSERT INTO community_member (user_id, area, does, free_on, joined_on, sample) VALUES ($1, $2, $3, $4, $5, true) ON CONFLICT DO NOTHING",
      [user, area, does, free ? today : null, joined],
    );
    if (offer) {
      const [work, customer, plus, hi] = offer;
      const cust = await insertId(q, "INSERT INTO customer (shop_id, name) VALUES ($1, $2)", [
        shop,
        customer,
      ]);
      const job = await insertId(
        q,
        `INSERT INTO job (shop_id, number, customer_id, complaint, complaint_t, status, due_date, created_by, created_at)
         VALUES ($1, (SELECT coalesce(max(number), 0) + 1 FROM job WHERE shop_id = $1), $2, $3, $4, 'in_progress', $5, $6, $7)`,
        [
          shop,
          cust,
          work,
          JSON.stringify({ hi, en: work }),
          addDays(today, plus),
          user,
          iso(new Date(now.getTime() - 3_600_000)),
        ],
      );
      await q.query(
        "INSERT INTO community_post (user_id, kind, text, trade, job_id) VALUES ($1, 'job_offer', $2, $3, $4)",
        [user, work, trade, job],
      );
    }
  }
  const meena = await idOf(worlds()[0]?.meena.phone ?? null);
  const post = (user: number | undefined, kind: string, text: string, price: string | null) =>
    q.query(
      "INSERT INTO community_post (user_id, kind, text, price_text) VALUES ($1, $2, $3, $4)",
      [user, kind, text, price],
    );
  await post(sample.get("Ravi Kadam"), "part_have", "1.5 ton compressor", "₹6,200");
  await post(sample.get("Salim Shaikh"), "part_have", "Havells 16 A socket ×10", "₹95 each");
  await post(meena, "part_have", "MCB 32A ×6", "₹290 each");
  await post(meena, "part_ask", "Inverter battery 150 Ah, aaj chahiye", null);
}

async function seedAll(q: Db, now: Date, worldCount: number): Promise<void> {
  for (const w of worlds().slice(0, worldCount)) {
    await seedSolo(q, now, w);
    await seedTeam(q, now, w);
    await seedHistory(q, now); // P1 item 10: six months for Hisaab, on this world's two shops
  }
  await seedCommunity(q, now, worldCount);
}

/** Seeds the team world (or the first `worldCount` worlds; tests pass 5 to get judge-kit copies) in one transaction. False, and nothing written, when the database has data. */
export async function seedIfEmpty(db: Db, now: Date, worldCount = 1): Promise<boolean> {
  if (!(await isEmpty(db))) return false;
  await db.tx(null, (q) => seedAll(q, now, worldCount));
  return true;
}

/** Deletes every row of every table, then seeds, in one transaction. It ends every session. */
export async function resetAndSeed(db: Db, now: Date): Promise<void> {
  await db.tx(null, async (q) => {
    await clearAll(q);
    await seedAll(q, now, 1);
  });
}

if (import.meta.main) {
  const communityOnly = !process.argv.includes("--reset") && process.argv.includes("--community");
  if (!communityOnly && !process.argv.includes("--reset")) {
    console.error(
      "usage: node src/seed.ts --reset   (deletes all data, then seeds the sample world)\n       node src/seed.ts --community   (adds only Community to a seeded database, once; nothing else is touched)",
    );
    process.exit(1);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  // SEED_NOW (ISO, with offset) stands in for the clock: every relative stamp is built from it, e.g. to seed tonight for a demo tomorrow morning.
  const at = process.env.SEED_NOW ? new Date(process.env.SEED_NOW) : new Date();
  if (Number.isNaN(at.getTime())) {
    console.error(`SEED_NOW="${process.env.SEED_NOW}" is not a date`);
    process.exit(1);
  }
  const db = await connect(url);
  try {
    if (communityOnly) {
      await db.tx(null, (q) => seedCommunity(q, at, 1));
      console.log("Community seeded (it does nothing when it is already there).");
    } else {
      await resetAndSeed(db, at);
      console.log("Seeded: the team world only (Imran, Meena's shop). Every session has ended.");
    }
  } finally {
    await db.close();
  }
}
