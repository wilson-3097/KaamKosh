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
  "brake pad badle": { hi: "ब्रेक पैड बदले", en: "Replaced the brake pads" },
  "battery badli": { hi: "बैटरी बदली", en: "Replaced the battery" },
  "chain set kasa": { hi: "चेन सेट कसा", en: "Tightened the chain set" },
  "clutch cable badli": { hi: "क्लच केबल बदली", en: "Replaced the clutch cable" },
  "tyre badle": { hi: "टायर बदले", en: "Replaced the tyres" },
  "AC gas bhari": { hi: "एसी की गैस भरी", en: "Refilled the AC gas" },
  "wheel balancing kiya": { hi: "व्हील बैलेंसिंग की", en: "Balanced the wheels" },
  "plug badle": { hi: "प्लग बदले", en: "Replaced the spark plugs" },
  "engine tuning ki": { hi: "इंजन ट्यूनिंग की", en: "Tuned the engine" },
  "silencer theek kiya": { hi: "साइलेंसर ठीक किया", en: "Fixed the silencer" },
  "headlight badli": { hi: "हेडलाइट बदली", en: "Replaced the headlight" },
  "service kiya": { hi: "सर्विस की", en: "Serviced" },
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
  "geyser ka element badla": { hi: "गीज़र का एलिमेंट बदला", en: "Replaced the geyser element" },
  "switch board naya lagaya": { hi: "नया स्विचबोर्ड लगाया", en: "Fitted a new switchboard" },
  "switch board ki wiring theek ki": {
    hi: "स्विचबोर्ड की वायरिंग ठीक की",
    en: "Fixed the switchboard wiring",
  },
  "inverter ki battery jodi": { hi: "इन्वर्टर की बैटरी जोड़ी", en: "Connected the inverter battery" },
  "fan ka capacitor badla": { hi: "पंखे का कैपेसिटर बदला", en: "Replaced the fan capacitor" },
  "MCB badla": { hi: "एमसीबी बदला", en: "Replaced the MCB" },
  "kitchen ki wiring badli": { hi: "रसोई की वायरिंग बदली", en: "Rewired the kitchen" },
  "tube light holder badla": { hi: "ट्यूबलाइट का होल्डर बदला", en: "Replaced the tube light holder" },
  "dukaan ka meter board theek kiya": {
    hi: "दुकान का मीटर बोर्ड ठीक किया",
    en: "Fixed the meter board at the shop",
  },
  "do fan lagaye": { hi: "दो पंखे लगाए", en: "Fitted two fans" },
  "pankhe ka regulator badla": { hi: "पंखे का रेगुलेटर बदला", en: "Replaced the fan regulator" },
  "socket badla": { hi: "सॉकेट बदला", en: "Replaced the socket" },
  // Imran's staged jobs for the demo (an open job, an estimate waiting, an advance, a part payment, a big job)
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
  "DB box aur wiring badli": {
    hi: "डीबी बॉक्स और वायरिंग बदली",
    en: "Replaced the DB box and wiring",
  },
  "do hazaar mile": { hi: "दो हज़ार मिले", en: "2,000 rupees received" },
  "inverter aur battery lagayi": {
    hi: "इन्वर्टर और बैटरी लगाई",
    en: "Installed an inverter and battery",
  },
  // the playbook's pre-done jobs: a job of three tasks that ran at a loss, and two new team jobs
  "fan, geyser aur switch ka kaam kiya": {
    hi: "पंखा, गीज़र और स्विच का काम किया",
    en: "Did the fan, geyser and switch",
  },
  // showcase jobs: a long timeline (Imran's Deshmukh ji, Meena's Patel ji) and a part payment on Menon ji
  "purani wiring kharab mili": { hi: "पुरानी वायरिंग खराब मिली", en: "Found the old wiring damaged" },
  "naya cable chahiye": { hi: "नया केबल चाहिए", en: "Needs new cable" },
  "naya cable": { hi: "नया केबल चाहिए", en: "Needs new cable" },
  "cable aa gaya, kaam chalu hai": {
    hi: "केबल आ गया, काम चालू है",
    en: "Cable arrived, work is in progress",
  },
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
      `INSERT INTO job_update (job_id, user_id, transcript, diagnosis, work_done, needs, amount, amount_kind, payment, status, source, created_at, translations)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'seed', $11, $12)`,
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

type Cust = { name: string; spoken: string; place?: string };
type Vehicle = { label: string; spoken: string; last4: string };

// Thirteen made-up customers for jobs 117 to 132. None is Sharma, Verma, Reddy or one of Imran's, and no vehicle is a Baleno.
const OTHERS: { c: Cust; v: Vehicle }[] = [
  {
    c: { name: "Agarwal ji", spoken: "अग्रवाल जी" },
    v: { label: "Innova", spoken: "इनोवा", last4: "1101" },
  },
  {
    c: { name: "Bhatt ji", spoken: "भट्ट जी" },
    v: { label: "City", spoken: "सिटी", last4: "2202" },
  },
  {
    c: { name: "Chopra ji", spoken: "चोपड़ा जी" },
    v: { label: "Creta", spoken: "क्रेटा", last4: "3303" },
  },
  {
    c: { name: "Desai ji", spoken: "देसाई जी" },
    v: { label: "Ertiga", spoken: "अर्टिगा", last4: "4404" },
  },
  {
    c: { name: "Ghosh ji", spoken: "घोष जी" },
    v: { label: "Brezza", spoken: "ब्रेज़ा", last4: "5505" },
  },
  {
    c: { name: "Hegde ji", spoken: "हेगड़े जी" },
    v: { label: "Tiago", spoken: "टियागो", last4: "6606" },
  },
  {
    c: { name: "Jain ji", spoken: "जैन जी" },
    v: { label: "Nexon", spoken: "नेक्सॉन", last4: "7707" },
  },
  {
    c: { name: "Kapoor ji", spoken: "कपूर जी" },
    v: { label: "Scooty", spoken: "स्कूटी", last4: "8808" },
  },
  {
    c: { name: "Lal ji", spoken: "लाल जी" },
    v: { label: "Jupiter", spoken: "जुपिटर", last4: "9909" },
  },
  {
    c: { name: "Menon ji", spoken: "मेनन जी" },
    v: { label: "Hunter", spoken: "हंटर", last4: "1212" },
  },
  {
    c: { name: "Naik ji", spoken: "नाइक जी" },
    v: { label: "Platina", spoken: "प्लेटिना", last4: "1313" },
  },
  {
    c: { name: "Pillai ji", spoken: "पिल्लै जी" },
    v: { label: "Fortuner", spoken: "फॉर्च्यूनर", last4: "1414" },
  },
  {
    c: { name: "Qureshi ji", spoken: "कुरैशी जी" },
    v: { label: "Thar", spoken: "थार", last4: "1515" },
  },
];
const OTHER_WORK = [
  "oil aur filter badla",
  "brake pad badle",
  "battery badli",
  "chain set kasa",
  "clutch cable badli",
  "tyre badle",
  "AC gas bhari",
  "wheel balancing kiya",
  "plug badle",
  "engine tuning ki",
  "silencer theek kiya",
  "headlight badli",
  "service kiya",
];
const OTHER_AMOUNT = [900, 1400, 3200, 650, 400, 2400, 1800, 500, 350, 1200, 700, 600, 1100];
const TECHS = ["Raju", "Salim", "Deepak"];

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
        `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role, no_voice_cap) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [shopId, p.name, p.spoken, p.phone, p.otp, p.role, w.kit],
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
  const others: { c: number; m: number }[] = [];
  for (const o of OTHERS) {
    const cid = await customer(o.c);
    others.push({ c: cid, m: await machine(cid, o.v) });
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

  // Jobs 117 to 132: completed and confirmed, 54 down to 4 days before the seed, at 11:00 India time (so 3 to 56 days at any hour). Sharma's Swift twice, Verma's Activa once.
  const fixed: Record<
    number,
    { c: number; m: number; work: string; amount: number; repeat: boolean }
  > = {
    3: { c: sharma, m: sharmaSwift, work: "oil aur filter badla", amount: 1100, repeat: false },
    7: {
      c: named.verma?.c ?? 0,
      m: named.verma?.m ?? 0,
      work: "self start theek kiya",
      amount: 750,
      repeat: false,
    },
    11: { c: sharma, m: sharmaSwift, work: "clutch plate badli", amount: 3600, repeat: true },
  };
  let other = 0;
  for (let i = 0; i < 16; i++) {
    const n = 117 + i;
    const f = fixed[i];
    const o = f ? null : others[other];
    const work = f?.work ?? OTHER_WORK[other] ?? "service kiya";
    const amount = f?.amount ?? OTHER_AMOUNT[other] ?? 500;
    if (!f) other++;
    const tech = TECHS[i % 3] as string;
    const done = daysAgoAt(now, 54 - Math.ceil((i * 50) / 15));
    jobs.push({
      n,
      c: f?.c ?? o?.c ?? 0,
      m: f?.m ?? o?.m ?? 0,
      complaint: null,
      due: null,
      to: tech,
      created: new Date(done.getTime() - 86_400_000),
      repeat: f?.repeat ?? false,
      confirm: true,
    });
    ups.push({
      job: n,
      by: tech,
      at: done,
      transcript: `${work}, ${amount} rupaye`,
      work,
      amount,
      kind: "charged",
      status: "completed",
      // job 130 is finished and not yet paid: a loss job with money pending
      payment: i === 13 ? "pending" : i === 12 ? undefined : "received",
    });
    // job 129 (Menon ji, 1,200) is part paid: 700 received, 500 still due
    if (i === 12)
      ups.push({
        job: n,
        by: tech,
        at: new Date(done.getTime() + 60_000),
        transcript: "saat sau mile",
        amount: 700,
        kind: "payment",
        payment: "received",
      });
  }

  // Jobs 133 and 134: completed today, awaiting the OK. Stamped at `now` itself so they stay "today" at 00:01.
  for (const [n, key, tech, work, amount] of [
    [133, "dubey", "Salim", "service aur wash kiya", 1500],
    [134, "thomas", "Deepak", "brake oil badla", 600],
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
      at: now,
      transcript: `${work}, ${amount} rupaye`,
      work,
      amount,
      kind: "charged",
      status: "completed",
    });
  }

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
      created: hoursAgo(2),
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
      created: hoursAgo(1),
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
      at: hoursAgo(4),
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
      at: hoursAgo(10),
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
      at: hoursAgo(5),
      transcript: "WagonR ka kaam chalu hai",
      status: "in_progress",
    },
    {
      job: 143,
      by: "Raju",
      at: hoursAgo(3),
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
}

// Imran's twelve jobs, over eight weeks, oldest first: customer key, the work, the amount, days ago, payment.
const IMRAN_JOBS: [string, string, number, number, "received" | "pending"][] = [
  ["mehta", "geyser ka element badla", 850, 53, "received"],
  ["yadav", "switch board naya lagaya", 1200, 48, "received"],
  ["sharma", "switch board ki wiring theek ki", 900, 42, "received"],
  ["bose", "inverter ki battery jodi", 600, 37, "received"],
  ["nair", "fan ka capacitor badla", 250, 31, "received"],
  ["rao", "MCB badla", 450, 26, "received"],
  ["mehta", "kitchen ki wiring badli", 2400, 21, "pending"],
  ["yadav", "tube light holder badla", 150, 16, "received"],
  ["gupta", "dukaan ka meter board theek kiya", 1800, 12, "received"],
  ["bose", "do fan lagaye", 1400, 9, "pending"],
  ["sharma", "pankhe ka regulator badla", 300, 6, "received"],
  ["nair", "socket badla", 200, 3, "received"],
  // 13 and 14, added for the demo: a name close to Mehta ji, and one big profitable job
  ["mehra", "switch board ki wiring theek ki", 1100, 2, "received"],
  ["kapadia", "inverter aur battery lagayi", 7800, 8, "received"],
];
const IMRAN_PEOPLE: Record<
  string,
  { name: string; spoken: string; place?: string; placeSpoken?: string }
> = {
  sharma: { name: "Sharma ji", spoken: "शर्मा जी", place: "Sector 12", placeSpoken: "सेक्टर 12" },
  gupta: { name: "Gupta ji", spoken: "गुप्ता जी", place: "dukaan", placeSpoken: "दुकान" },
  mehta: { name: "Mehta ji", spoken: "मेहता जी" },
  yadav: { name: "Yadav ji", spoken: "यादव जी" },
  bose: { name: "Bose ji", spoken: "बोस जी" },
  nair: { name: "Nair ji", spoken: "नायर जी" },
  rao: { name: "Rao ji", spoken: "राव जी" },
  mehra: { name: "Mehra ji", spoken: "मेहरा जी" },
  kapadia: { name: "Kapadia ji", spoken: "कपाड़िया जी" },
  deshmukh: { name: "Deshmukh ji", spoken: "देशमुख जी" },
  patil: { name: "Patil ji", spoken: "पाटिल जी" },
  rane: { name: "Rane ji", spoken: "राणे जी" },
  joglekar: { name: "Joglekar ji", spoken: "जोगलेकर जी" },
  dalal: { name: "Dalal ji", spoken: "दलाल जी" },
};

async function seedSolo(q: Db, now: Date, w: World): Promise<void> {
  const shopId = await insertId(
    q,
    "INSERT INTO shop (name, kind, trade) VALUES ('Imran Electricals', 'solo', 'electrician')",
    [],
  );
  const imran = await insertId(
    q,
    `INSERT INTO "user" (shop_id, name, name_spoken, phone, otp, role, no_voice_cap) VALUES ($1, $2, $3, $4, $5, 'solo', $6)`,
    [shopId, w.imran.name, w.imran.spoken, w.imran.phone, w.imran.otp, w.kit],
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
  let n = 0;
  for (const [key, work, amount, daysAgo, payment] of IMRAN_JOBS) {
    n++;
    const done = daysAgoAt(now, daysAgo);
    jobIds.set(
      n,
      await insertId(
        q,
        "INSERT INTO job (shop_id, number, customer_id, created_by, created_at) VALUES ($1, $2, $3, $4, $5)",
        [shopId, n, customers.get(key), imran, iso(new Date(done.getTime() - 3_600_000))],
      ),
    );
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

  // Four more jobs the video can work on: open, waiting on an estimate, an advance taken, and part paid.
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
  const staged: { key: string; created: Date }[] = [
    { key: "deshmukh", created: hoursAgo(50) },
    { key: "patil", created: hoursAgo(30) },
    { key: "rane", created: daysAgoAt(now, 5) },
    { key: "joglekar", created: new Date(daysAgoAt(now, 4).getTime() - 3_600_000) },
  ];
  for (const st of staged) {
    n++;
    jobIds.set(
      n,
      await insertId(
        q,
        "INSERT INTO job (shop_id, number, customer_id, created_by, created_at) VALUES ($1, $2, $3, $4, $5)",
        [shopId, n, customers.get(st.key), imran, iso(st.created)],
      ),
    );
  }
  const first = n - 3; // Deshmukh ji, Patil ji, Rane ji, Joglekar ji
  // A fifth, done in three tasks with what each cost: the geyser cost more than it was billed, so the job ran at a loss
  // (the playbook's pre-done "multi-task with a loss"; the live one is Verma ji's).
  n++;
  const dalalAt = daysAgoAt(now, 5);
  const dalalJob = await insertId(
    q,
    "INSERT INTO job (shop_id, number, customer_id, created_by, created_at) VALUES ($1, $2, $3, $4, $5)",
    [shopId, n, customers.get("dalal"), imran, iso(new Date(dalalAt.getTime() - 3_600_000))],
  );
  jobIds.set(n, dalalJob);
  const dalalCosts: [string, number][] = [
    ["Fan", 400],
    ["Geyser", 1800],
    ["Switch", 60],
  ];
  const dalalCost = dalalCosts.reduce((sum, [, c]) => sum + c, 0);
  const costUpdate = await insertId(
    q,
    `INSERT INTO job_update (job_id, user_id, transcript, amount, amount_kind, source, created_at, translations)
     VALUES ($1, $2, $3, $4, 'cost', 'seed', $5, $6)`,
    [
      dalalJob,
      imran,
      `saamaan ${dalalCost} ka aaya`,
      dalalCost,
      iso(new Date(dalalAt.getTime() - 30 * 60_000)),
      JSON.stringify({
        transcript: {
          hi: `सामान ${dalalCost} का आया`,
          en: `Parts cost ${dalalCost.toLocaleString("en-IN")} rupees`,
        },
      }),
    ],
  );
  for (const [description, amount] of dalalCosts)
    await q.query(
      "INSERT INTO job_item (job_id, update_id, description, amount, kind) VALUES ($1, $2, $3, $4, 'cost')",
      [dalalJob, costUpdate, description, amount],
    );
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
  const rane = daysAgoAt(now, 5);
  const joglekar = daysAgoAt(now, 4);
  const minute = (d: Date) => new Date(d.getTime() + 60_000);
  ups.push(
    {
      job: first,
      by: "Imran",
      at: hoursAgo(48),
      transcript: "naye flat ki wiring chalu hai",
      work: "naye flat ki wiring chalu hai",
      status: "in_progress",
    },
    // Deshmukh ji's flat has the long timeline: five changes in two days, no bill yet, the last one today
    {
      job: first,
      by: "Imran",
      at: hoursAgo(38),
      transcript: "purani wiring kharab mili",
      diagnosis: "purani wiring kharab mili",
    },
    {
      job: first,
      by: "Imran",
      at: hoursAgo(26),
      transcript: "naya cable chahiye",
      needs: "naya cable",
    },
    {
      job: first,
      by: "Imran",
      at: hoursAgo(12),
      transcript: "cable aa gaya, kaam chalu hai",
      status: "in_progress",
    },
    {
      job: first,
      by: "Imran",
      at: hoursAgo(2),
      transcript: "kaam chalu hai",
      status: "in_progress",
    },
    {
      job: first + 1,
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
      job: first + 2,
      by: "Imran",
      at: rane,
      transcript: "ghar ki wiring shuru ki, bill saadhe saat hazaar",
      work: "ghar ki wiring shuru ki",
      amount: 7500,
      kind: "total",
      status: "in_progress",
    },
    {
      job: first + 2,
      by: "Imran",
      at: minute(rane),
      transcript: "do hazaar advance mile",
      amount: 2000,
      kind: "payment",
      payment: "received",
    },
    {
      job: first + 3,
      by: "Imran",
      at: joglekar,
      transcript: "DB box aur wiring badli, 3500 rupaye",
      work: "DB box aur wiring badli",
      amount: 3500,
      kind: "charged",
      status: "completed",
    },
    {
      job: first + 3,
      by: "Imran",
      at: minute(joglekar),
      transcript: "do hazaar mile",
      amount: 2000,
      kind: "payment",
      payment: "received",
    },
  );
  await insertUpdates(q, jobIds, new Map([["Imran", imran]]), ups);
  await recomputeAll(q, jobIds);
}

async function seedAll(q: Db, now: Date, worldCount: number): Promise<void> {
  for (const w of worlds().slice(0, worldCount)) {
    await seedSolo(q, now, w);
    await seedTeam(q, now, w);
    await seedHistory(q, now); // P1 item 10: six months for Hisaab, on this world's two shops
  }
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
  if (!process.argv.includes("--reset")) {
    console.error(
      "usage: node src/seed.ts --reset   (deletes all data, then seeds the sample world)",
    );
    process.exit(1);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set");
    process.exit(1);
  }
  const db = await connect(url);
  try {
    await resetAndSeed(db, new Date());
    console.log("Seeded: the team world only (Imran, Meena's shop). Every session has ended.");
  } finally {
    await db.close();
  }
}
