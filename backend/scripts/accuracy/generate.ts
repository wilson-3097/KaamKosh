// Run: node backend/scripts/accuracy/generate.ts [--n 20] [--seed 7]   (prints JSON lines)
// Composes job updates from slots whose meaning is known before the words are written: who, which tasks, what was
// charged, what it cost, what was paid, the status. `gen(seed, i)` is pure and index-addressable, so a big run can be
// cut across workers and a test can take the same sample every time. Noise never changes the meaning: numbers are
// never repeated or split, and a self-correction's truth is the corrected amount.

export type Lang = "en" | "hl" | "hi";
export type PayState = "full" | "part" | "pending" | "none";
export type Status = "in_progress" | "waiting_parts" | "completed" | null;

export type Truth = {
  /** Spellings that count as the customer said (lowercase, no spaces); null when no one is named. */
  customer: string[] | null;
  amount: number | null;
  pay: PayState;
  /** What the customer has paid so far: all of it, the part, 0 when pending, null when not said. */
  paid: number | null;
  parts_cost: number | null;
  /** Each task's cost in order, when the sentence gives one per task. */
  cost_items: number[] | null;
  /** Each task's price in order, when the sentence gives one per task. */
  items: number[] | null;
  profit: number | null;
  status: Status;
  /** For each task, the spellings of its object; the work text must name each one. */
  nouns: string[][];
};

export type Row = {
  id: number;
  lang: Lang;
  family: string;
  /** slot:variant ids and noise ids, for clustering failures */
  tags: string[];
  noisy: boolean;
  text: string;
  truth: Truth;
};

// ---------------------------------------------------------------- random

function rng(seed: number, i: number) {
  let a = (seed * 0x9e3779b1) ^ (i * 0x85ebca6b) ^ 0x27d4eb2f;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type R = () => number;
const int = (r: R, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
const chance = (r: R, p: number) => r() < p;
function pickI<T>(r: R, xs: readonly T[]): [T, number] {
  const i = Math.floor(r() * xs.length);
  return [xs[i] as T, i];
}
const pick = <T>(r: R, xs: readonly T[]): T => pickI(r, xs)[0];

// ---------------------------------------------------------------- vocabulary

type Name = { en: string; hi: string; female?: boolean };
const NAMES: Name[] = [
  { en: "Sharma", hi: "शर्मा" },
  { en: "Gupta", hi: "गुप्ता" },
  { en: "Mehta", hi: "मेहता" },
  { en: "Yadav", hi: "यादव" },
  { en: "Verma", hi: "वर्मा" },
  { en: "Khan", hi: "खान" },
  { en: "Pandey", hi: "पांडे" },
  { en: "Mishra", hi: "मिश्रा" },
  { en: "Reddy", hi: "रेड्डी" },
  { en: "Kapoor", hi: "कपूर" },
  { en: "Saxena", hi: "सक्सेना" },
  { en: "Tiwari", hi: "तिवारी" },
  { en: "Chauhan", hi: "चौहान" },
  { en: "Ramesh", hi: "रमेश" },
  { en: "Suresh", hi: "सुरेश" },
  { en: "Deepak", hi: "दीपक" },
  { en: "Sunita", hi: "सुनीता", female: true },
  { en: "Kavita", hi: "कविता", female: true },
];
const HONORIFIC = [
  { en: "ji", hi: "जी" },
  { en: "sahab", hi: "साहब" },
  { en: "bhai", hi: "भाई" },
  { en: "", hi: "" },
] as const;

/** A thing worked on: [English, Hinglish, Devanagari]. */
type Thing = [string, string, string];
const DEVICES: Thing[] = [
  ["fan", "pankha", "पंखा"],
  ["TV", "TV", "टीवी"],
  ["fridge", "fridge", "फ्रिज"],
  ["washing machine", "washing machine", "वॉशिंग मशीन"],
  ["AC", "AC", "एसी"],
  ["cooler", "cooler", "कूलर"],
  ["mixer", "mixer", "मिक्सर"],
  ["geyser", "geyser", "गीज़र"],
  ["scooter", "scooter", "स्कूटर"],
  ["bike", "bike", "बाइक"],
  ["motor", "motor", "मोटर"],
  ["inverter", "inverter", "इन्वर्टर"],
];
const PARTS: Thing[] = [
  ["chain", "chain", "चेन"],
  ["brake", "brake", "ब्रेक"],
  ["clutch plate", "clutch plate", "क्लच प्लेट"],
  ["compressor", "compressor", "कंप्रेसर"],
  ["capacitor", "capacitor", "कैपेसिटर"],
  ["wiring", "wiring", "वायरिंग"],
  ["switch", "switch", "स्विच"],
  ["battery", "battery", "बैटरी"],
  ["tyre", "tyre", "टायर"],
  ["pipe", "pipe", "पाइप"],
];

// ---------------------------------------------------------------- numbers as said

const EN_ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const EN_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const en99 = (n: number) =>
  n < 20 ? EN_ONES[n] : `${EN_TENS[Math.floor(n / 10)]}${n % 10 ? ` ${EN_ONES[n % 10]}` : ""}`;
function enWords(n: number, r: R): string {
  const k = Math.floor(n / 1000);
  const h = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  // "fifteen hundred" for 1100..9900 that are not whole thousands
  if (n >= 1100 && n < 10000 && n % 100 === 0 && n % 1000 !== 0 && chance(r, 0.5))
    return `${en99(n / 100)} hundred`;
  const parts: string[] = [];
  if (k) parts.push(`${en99(k)} thousand`);
  if (h) parts.push(`${EN_ONES[h]} hundred`);
  if (rest) parts.push(`${parts.length && chance(r, 0.5) ? "and " : ""}${en99(rest)}`);
  return parts.join(" ");
}
// 1..20 in Hinglish and Devanagari
const HL_N =
  "_ ek do teen chaar paanch chhe saat aath nau das gyarah baarah terah chaudah pandrah solah satrah atharah unnis bees".split(
    " ",
  );
const HI_N =
  "_ एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस".split(
    " ",
  );
/** Hindi number words for the amounts that have them; null when the amount is not said that way. */
function hiWords(n: number, deva: boolean, r: R): string | null {
  const N = deva ? HI_N : HL_N;
  const [sau, hazaar, dedh, dhai, saadhe] = deva
    ? ["सौ", "हज़ार", "डेढ़", "ढाई", "साढ़े"]
    : ["sau", "hazaar", "dedh", "dhai", "saadhe"];
  if (n === 150) return `${dedh} ${sau}`;
  if (n === 250) return `${dhai} ${sau}`;
  if (n === 1500 && chance(r, 0.7)) return `${dedh} ${hazaar}`;
  if (n === 2500 && chance(r, 0.7)) return `${dhai} ${hazaar}`;
  if (n % 100 !== 0) return null;
  const k = Math.floor(n / 1000);
  const h = (n % 1000) / 100;
  if (n < 1000) return `${N[h]} ${sau}`;
  if (k >= 3 && k <= 20 && h === 5 && chance(r, 0.5)) return `${saadhe} ${N[k]} ${hazaar}`;
  if (n < 2000 && h && chance(r, 0.6)) return `${N[n / 100]} ${sau}`; // pandrah sau
  if (k > 20) return null;
  return h ? `${N[k]} ${hazaar} ${N[h]} ${sau}` : `${N[k]} ${hazaar}`;
}
const DEVA_DIGITS = "०१२३४५६७८९";
/** How an amount is said; `fmt` is the tag. */
function say(n: number, lang: Lang, r: R): [string, string] {
  const x = r();
  if (x < 0.5) {
    if (lang === "hi" && chance(r, 0.06))
      return [String(n).replace(/\d/g, (d) => DEVA_DIGITS[Number(d)] as string), "deva_digits"];
    return [String(n), "digits"];
  }
  if (x < 0.62 && n >= 1000) return [n.toLocaleString("en-IN"), "commas"];
  if (x < 0.75) {
    const cur =
      lang === "hi"
        ? pick(r, [`₹${n}`, `${n} रुपये`, `${n} रुपए`, `Rs ${n}`])
        : lang === "hl"
          ? pick(r, [`₹${n}`, `${n} rupaye`, `Rs ${n}`, `${n} rs`])
          : pick(r, [`₹${n}`, `${n} rupees`, `Rs. ${n}`, `${n} rs`]);
    return [cur, "currency"];
  }
  if (lang === "en") return [enWords(n, r), "words"];
  const w = hiWords(n, lang === "hi", r);
  return w ? [w, "words"] : [String(n), "digits"];
}

// ---------------------------------------------------------------- phrases per slot, per language
// {C} customer, {O} object, {T} total, {P} paid part, {R} rest due, {N} an amount, {TASK} a task clause, {HIM} him/her

type Table = Record<Lang, readonly string[]>;
const INTRO: Table = {
  en: [
    "Went to {C}'s house",
    "I went to {C} house to fix his {D}",
    "{C} called, his {D} was not working",
    "Visited {C}",
    "At {C}'s place today",
    "{C}'s {D} job",
  ],
  hl: [
    "{C} ke ghar gaya tha",
    "{C} ka {D} theek karne gaya",
    "{C} ke yahan gaya",
    "{C} ka kaam kiya",
    "aaj {C} ke ghar gaya",
  ],
  hi: ["{C} के घर गया था", "{C} का {D} ठीक करने गया", "{C} के यहाँ गया", "आज {C} के घर गया"],
};
const FINDING: Table = {
  en: [
    "the {O} was faulty",
    "his {O} was making noise, that was the issue",
    "found the {O} was gone",
    "problem was in the {O}",
  ],
  hl: ["{O} kharab tha", "{O} mein problem thi", "{O} awaaz kar raha tha"],
  hi: ["{O} खराब था", "{O} में दिक्कत थी"],
};
const TASK: Table = {
  en: [
    "fixed the {O}",
    "repaired his {O}",
    "replaced the {O}",
    "changed the {O}",
    "serviced the {O}",
    "I fixed his {O}",
  ],
  hl: ["{O} theek kiya", "{O} badla", "{O} repair kiya", "{O} change kiya", "{O} theek kar diya"],
  hi: ["{O} ठीक किया", "{O} बदला", "{O} रिपेयर किया", "{O} बदल दिया", "{O} ठीक कर दिया"],
};
const TASK_PRICE: Table = {
  en: ["{TASK} for {N}", "{TASK}, charged {N} for that"],
  hl: ["{TASK}, uske {N}", "{TASK}, {N} ka kaam", "{O} ke {N}"],
  hi: ["{TASK}, उसके {N}", "{O} के {N}"],
};
const TASK_COST: Table = {
  en: [
    "{TASK}, it cost me {N}",
    "{TASK}, costed me {N}",
    "{TASK}, the part cost me {N}",
    "{TASK}, spent {N} on it",
    "{O} cost me {N}",
  ],
  hl: [
    "{TASK}, {N} lage",
    "{TASK}, {N} ka part laga",
    "{TASK}, {N} ka saamaan laga",
    "{O} mein {N} lage",
    "{TASK}, kharcha {N} hua",
  ],
  hi: [
    "{TASK}, {N} लगे",
    "{TASK}, {N} का पार्ट लगा",
    "{O} में {N} लगे",
    "{TASK}, {N} का सामान लगा",
    "{TASK}, खर्चा {N} हुआ",
  ],
};
/** "fixed his fan for 400 ... took 1200": prices that do not add up to what was taken are costs (signed off 30 Nov). */
const TASK_COST_FOR: Table = { en: ["{TASK} for {N}"], hl: [], hi: [] };
const COST: Table = {
  en: [
    "parts cost me {N}",
    "spent {N} on parts",
    "the parts were {N}",
    "material cost {N}",
    "it costed me {N}",
    "the part cost {N}",
  ],
  hl: [
    "{N} ka saamaan laga",
    "kharcha {N} hua",
    "{N} ka part laga",
    "parts mein {N} lage",
    "{N} ka maal aaya",
  ],
  hi: ["{N} का सामान लगा", "खर्चा {N} हुआ", "{N} का पार्ट लगा", "पार्ट्स में {N} लगे"],
};
const PAY_FULL: Table = {
  en: [
    "took {T} from {HIM}",
    "he paid me {T}",
    "got {T} from {HIM}",
    "charged {T} and he paid",
    "charged him {T}, paid in full",
    "received {T}",
  ],
  hl: [
    "{T} liye",
    "{T} mile",
    "{CS} se {T} liye",
    "{T} le liye",
    "{T} mil gaye",
    "unhone {T} diye",
  ],
  hi: ["{T} लिए", "{T} मिले", "उनसे {T} लिए", "{T} मिल गए", "उन्होंने {T} दिए"],
};
const PAY_PART: Table = {
  en: [
    "charged {T}, he paid {P}, {R} is pending",
    "bill was {T}, got {P} advance",
    "took {P}, {R} still due",
    "charged {T}, received {P}, balance {R}",
    "charged {T}, he gave only {P}",
  ],
  hl: [
    "{T} ka bill, {P} mile, {R} baaki hai",
    "{P} liye, {R} baaki",
    "{T} bola, {P} advance diya",
    "{T} charge kiya, {P} mile",
    "{P} mile, baaki {R} baad mein",
  ],
  hi: [
    "{T} का बिल, {P} मिले, {R} बाकी है",
    "{P} लिए, {R} बाकी",
    "{T} बोला, {P} एडवांस दिया",
    "{P} मिले, बाकी {R} बाद में",
  ],
};
const PAY_PENDING: Table = {
  en: ["charged {T}, payment pending", "charged {T}, he will pay later", "bill {T}, not paid yet"],
  hl: [
    "{T} ka bill, paise baad mein denge",
    "{T} charge kiya, payment pending",
    "{T} ka bill, abhi paise nahi diye",
  ],
  hi: ["{T} का बिल, पैसे बाद में देंगे", "{T} चार्ज किया, पेमेंट बाकी", "{T} का बिल, अभी पैसे नहीं दिए"],
};
const PAY_NONE: Table = {
  en: ["charged {T}", "bill is {T}", "I will charge him {T}", "total {T}"],
  hl: ["{T} charge kiya", "{T} ka bill bana", "{T} lunga", "total {T}"],
  hi: ["{T} का बिल बना", "{T} चार्ज किया", "{T} लूँगा", "टोटल {T}"],
};
/** Said after prices per task, with no number. */
const PAID_WORDS: Record<"full" | "pending", Table> = {
  full: {
    en: ["he paid", "got the money"],
    hl: ["paise mil gaye", "payment ho gaya"],
    hi: ["पैसे मिल गए"],
  },
  pending: {
    en: ["payment pending", "he will pay later"],
    hl: ["paise baad mein denge", "payment pending hai"],
    hi: ["पैसे बाद में देंगे"],
  },
};
const ADVANCE: Table = {
  en: ["took {P} advance", "got {P} as advance"],
  hl: ["{P} advance liya", "{P} advance mile"],
  hi: ["{P} एडवांस लिया", "{P} एडवांस मिले"],
};
const STATUS: Record<"in_progress" | "waiting_parts" | "completed", Table> = {
  waiting_parts: {
    en: ["waiting for parts", "waiting for the part"],
    hl: ["part ka wait hai", "part aana baaki hai"],
    hi: ["पार्ट का इंतज़ार है", "पार्ट आना बाकी है"],
  },
  in_progress: {
    en: ["work is still going on", "still working on it"],
    hl: ["kaam chal raha hai", "abhi kaam chal raha hai"],
    hi: ["काम चल रहा है"],
  },
  completed: {
    en: ["work is done", "job done"],
    hl: ["kaam ho gaya", "kaam pura ho gaya"],
    hi: ["काम हो गया", "काम पूरा हो गया"],
  },
};
const CORRECT: Table = {
  en: ["{T0}, sorry, {T}", "{T0}, no, {T}"],
  hl: ["{T0}, matlab {T}", "{T0} nahi, {T}"],
  hi: ["{T0}, मतलब {T}", "{T0} नहीं, {T}"],
};
const FILLERS: Table = {
  en: ["um", "uh", "so", "you know", "achha"],
  hl: ["um", "achha", "haan toh", "dekho", "toh"],
  hi: ["अच्छा", "हाँ तो", "देखो", "um"],
};

// ---------------------------------------------------------------- composing one sentence

const FAMILIES = [
  "total", // tasks and what was taken (or charged)
  "total_cost", // the same with one cost for the parts
  "task_costs", // a cost per task and the total
  "task_prices", // a price per task, the total said or implied
  "finding_status", // what was found and where the job stands, maybe an advance
  "correction", // the amount said twice, the second one meant
] as const;

const fill = (s: string, v: Record<string, string>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? `{${k}}`);
const round = (n: number, to: number) => Math.max(to, Math.round(n / to) * to);

export function gen(seed: number, i: number): Row {
  const r = rng(seed, i);
  const tags: string[] = [];
  const lang = pick(r, ["en", "hl", "hi"] as const);
  const family = pick(r, FAMILIES);
  const T = (tab: Table, slot: string) => {
    const [p, k] = pickI(r, tab[lang]);
    tags.push(`${slot}:${lang}.${k}`);
    return p;
  };
  const amt = (n: number) => {
    const [s, f] = say(n, lang, r);
    tags.push(`fmt:${f}`);
    return s;
  };
  const latin = lang !== "hi" || chance(r, 0.4); // Sarvam writes some English nouns in Latin letters
  const word = (t: Thing) => (lang === "en" ? t[0] : lang === "hl" ? t[1] : latin ? t[0] : t[2]);
  const forms = (t: Thing) => [...new Set([t[0], t[1], t[2]].map((x) => x.toLowerCase()))];

  // who
  let C = "";
  let CS = "";
  let customer: string[] | null = null;
  const named = chance(r, 0.85);
  const name = pick(r, NAMES);
  if (named) {
    const [h, hk] = pickI(r, name.female ? [HONORIFIC[0], HONORIFIC[3]] : HONORIFIC);
    tags.push(`hon:${hk}`);
    const en = h.en ? `${name.en} ${h.en}` : name.en;
    const hi = h.hi ? `${name.hi} ${h.hi}` : name.hi;
    C = lang === "hi" ? hi : en;
    CS = C;
    customer = [en, hi].map((x) => x.toLowerCase().replace(/\s+/g, ""));
  } else tags.push("hon:none_named");
  const HIM = named && chance(r, 0.4) ? C : name.female ? "her" : "him";

  // what
  const nTasks = family === "finding_status" ? 1 : pick(r, [1, 1, 2, 2, 3, 4]);
  const device = pick(r, DEVICES);
  const pool = [...DEVICES, ...PARTS].filter((t) => t !== device);
  const objs: Thing[] = [];
  objs.push(chance(r, 0.5) ? device : pick(r, PARTS));
  while (objs.length < nTasks) {
    const o = pick(r, pool);
    if (!objs.includes(o)) objs.push(o);
  }
  tags.push(`tasks:${nTasks}`);

  const clauses: string[] = [];
  const vars = { C, CS, HIM, D: word(device) };
  if (named) clauses.push(fill(T(INTRO, "intro"), vars));
  const task = (o: Thing) => fill(T(TASK, "task"), { ...vars, O: word(o) });

  const truth: Truth = {
    customer,
    amount: null,
    pay: "none",
    paid: null,
    parts_cost: null,
    cost_items: null,
    items: null,
    profit: null,
    status: null,
    nouns: [],
  };
  const charge = round(int(r, 300, 12000), chance(r, 0.7) ? 100 : 50);
  /** The payment clause for a total; sets the truth. */
  const pay = (total: number, kinds: PayState[] = ["full", "part", "pending", "none"]) => {
    const kind = pick(r, kinds);
    truth.amount = total;
    truth.pay = kind;
    tags.push(`pay:${kind}`);
    if (kind === "full") {
      truth.paid = total;
      return fill(T(PAY_FULL, "pay_full"), { ...vars, T: amt(total) });
    }
    if (kind === "pending") {
      truth.paid = 0;
      return fill(T(PAY_PENDING, "pay_pending"), { ...vars, T: amt(total) });
    }
    if (kind === "none") return fill(T(PAY_NONE, "pay_none"), { ...vars, T: amt(total) });
    const P = round(total * (0.2 + 0.6 * r()), 50);
    truth.paid = P;
    const p = T(PAY_PART, "pay_part");
    return fill(p, { ...vars, T: amt(total), P: amt(P), R: amt(total - P) });
  };
  const costOf = (total: number) =>
    chance(r, 0.15) ? round(total * (1.1 + r()), 50) : round(total * (0.1 + 0.7 * r()), 50);

  let money: string | null = null;
  let cost: string | null = null;
  if (family === "total" || family === "total_cost" || family === "correction") {
    for (const o of objs) clauses.push(task(o));
    if (family === "correction") {
      const wrong = round(charge * (0.6 + 0.8 * r()), 100);
      const said = wrong === charge ? charge + 100 : wrong;
      const kind = pick(r, ["full", "none"] as const);
      truth.amount = charge;
      truth.pay = kind;
      truth.paid = kind === "full" ? charge : null;
      tags.push(`pay:${kind}`);
      const amountSaid = fill(T(CORRECT, "correct"), { T0: amt(said), T: amt(charge) });
      money = fill(T(kind === "full" ? PAY_FULL : PAY_NONE, `pay_${kind}`), {
        ...vars,
        T: amountSaid,
      });
    } else money = pay(charge);
    if (family === "total_cost") {
      const c = costOf(charge);
      truth.parts_cost = c;
      cost = fill(T(COST, "cost"), { N: amt(c) });
    }
  } else if (family === "task_costs") {
    // one task "for 1250" and 2200 taken could be a price with a tip or a cost: only two or more say it (signed off)
    const forWords = lang === "en" && objs.length > 1 && chance(r, 0.2);
    const costs = objs.map(() => round(int(r, 100, 3000), 50));
    let total = round(costs.reduce((a, b) => a + b, 0) * (0.8 + r()), 100);
    if (total === costs.reduce((a, b) => a + b, 0)) total += 100;
    for (const [k, o] of objs.entries()) {
      const tab = forWords ? TASK_COST_FOR : TASK_COST;
      const p = T(tab, forWords ? "task_cost_for" : "task_cost");
      clauses.push(fill(p, { ...vars, O: word(o), TASK: task(o), N: amt(costs[k] as number) }));
    }
    truth.cost_items = objs.length > 1 ? costs : null;
    truth.parts_cost = costs.reduce((a, b) => a + b, 0);
    // "for N" needs what was taken to tell them from prices
    money = pay(total, forWords ? ["full"] : ["full", "part", "pending", "none"]);
  } else if (family === "task_prices") {
    const prices = objs.map(() => round(int(r, 200, 4000), 50));
    const total = prices.reduce((a, b) => a + b, 0);
    for (const [k, o] of objs.entries())
      clauses.push(
        fill(T(TASK_PRICE, "task_price"), {
          ...vars,
          O: word(o),
          TASK: task(o),
          N: amt(prices[k] as number),
        }),
      );
    truth.items = objs.length > 1 ? prices : null;
    truth.amount = total;
    const how = pick(r, ["said_full", "said_none", "words_full", "words_pending", "nothing"]);
    tags.push(`total:${how}`);
    if (how === "said_full") money = pay(total, ["full"]);
    else if (how === "said_none") money = fill(T(PAY_NONE, "pay_none"), { T: amt(total) });
    else if (how === "words_full" || how === "words_pending") {
      const k = how === "words_full" ? "full" : "pending";
      truth.pay = k;
      truth.paid = k === "full" ? total : 0;
      money = T(PAID_WORDS[k], `paid_words_${k}`);
    }
    if (chance(r, 0.3)) {
      const c = costOf(total);
      truth.parts_cost = c;
      cost = fill(T(COST, "cost"), { N: amt(c) });
    }
  } else {
    // finding_status
    const o = objs[0] as Thing;
    clauses.push(fill(T(FINDING, "finding"), { ...vars, O: word(o) }));
    const st = pick(r, ["waiting_parts", "in_progress", "completed"] as const);
    truth.status = st;
    if (st === "completed") {
      clauses.push(task(o));
      money = chance(r, 0.6) ? pay(charge) : null;
    } else if (chance(r, 0.4)) {
      const P = round(int(r, 200, 3000), 100);
      truth.pay = "part";
      truth.paid = P;
      tags.push("pay:advance");
      money = fill(T(ADVANCE, "advance"), { P: amt(P) });
    }
    clauses.push(T(STATUS[st], `status_${st}`));
    truth.nouns = st === "completed" ? [forms(o)] : [];
  }
  if (family !== "finding_status") truth.nouns = objs.map(forms);

  // the money and the cost, in either order (the cost after the payment is common speech)
  if (cost && money && chance(r, 0.3)) {
    clauses.push(money, cost);
    tags.push("order:money_first");
  } else {
    if (cost) clauses.push(cost);
    if (money) clauses.push(money);
  }
  if (family !== "finding_status" && chance(r, 0.1)) {
    truth.status = "completed";
    clauses.push(T(STATUS.completed, "status_completed"));
  }
  if (truth.amount !== null && truth.parts_cost !== null)
    truth.profit = truth.amount - truth.parts_cost;

  // ---------------------------------------------------------------- noise that keeps the meaning
  const noise: string[] = [];
  const noisy = chance(r, 0.6);
  if (noisy) {
    for (let k = 0; k < clauses.length; k++)
      if (chance(r, 0.15) && !/^[\d₹]/.test(clauses[k] as string)) {
        clauses[k] = `${pick(r, FILLERS[lang])} ${clauses[k]}`;
        noise.push("filler");
      }
  }
  const joins =
    lang === "en" ? [", ", ", ", ". ", " and ", ", then "] : [", ", ", ", ". ", " aur ", " फिर "];
  let text = clauses
    .map((c, k) => (k === 0 ? c : `${pick(r, joins.slice(0, lang === "en" ? 5 : 4))}${c}`))
    .join("");
  if (lang === "hi") text = text.replaceAll(" aur ", " और ");
  text = `${text}${pick(r, [".", ".", "", "।"].slice(0, lang === "hi" ? 4 : 3))}`;
  if (noisy) {
    const ops: [string, number, (s: string) => string][] = [
      ["nopunct", 0.25, (s) => s.replace(/[,.।]/g, "").replace(/\s+/g, " ").trim()],
      ["lower", 0.3, (s) => s.toLowerCase()],
      [
        "cost_redmi",
        0.5,
        (s) => s.replace(/\bcost me\b/, "cost redmi").replace(/\bcosted me\b/, "costed mi"),
      ],
      ["jis", 0.5, (s) => s.replace(/\bji's\b/, pick(r, ["jis", "ji ke", "ji"]))],
      ["merge_ji", 0.3, (s) => s.replace(/\b(\w+) ji\b/, "$1ji")],
      [
        "merge",
        0.3,
        (s) =>
          s
            .replace(/\btheek kiya\b/, "theekkiya")
            .replace(/\bkar diya\b/, "kardiya")
            .replace(/\bmil gaye\b/, "milgaye"),
      ],
      // a polite "ji" or "bhai" that is no one's name: "theek kar diya ji", "bhai, ..."
      [
        "particle",
        0.15,
        (s) =>
          chance(r, 0.5)
            ? s.replace(
                /\b(kiya|diya|gaya|किया|दिया|गया)(?=[\s,.])/u,
                (m) => `${m} ${lang === "hi" ? "जी" : "ji"}`,
              )
            : `${lang === "hi" ? "भाई" : "bhai"}, ${s}`,
      ],
      [
        "split",
        0.2,
        (s) =>
          s.replace(/\bpayment\b/, "pay ment").replace(/\bwashing machine\b/, "washingmachine"),
      ],
      [
        "repeat",
        0.25,
        (s) => {
          const w = s.split(" ");
          const k = int(r, 0, w.length - 1);
          const x = w[k] ?? "";
          const keep = /^(nahi|no|not|matlab|sorry|baaki|बाकी|नहीं|मतलब)$/i;
          if (!/^[\p{L}]{3,}$/u.test(x) || keep.test(x) || NUMBERISH.test(x)) return s;
          w.splice(k, 0, x);
          return w.join(" ");
        },
      ],
    ];
    for (const [id, p, f] of ops) {
      if (!chance(r, p)) continue;
      const t2 = f(text);
      if (t2 !== text) {
        noise.push(id);
        text = t2;
      }
    }
  }
  for (const n of new Set(noise)) tags.push(`noise:${n}`);
  if (!noise.length) tags.push("noise:none");
  return { id: i, lang, family, tags, noisy: noise.length > 0, text, truth };
}

/** Words that are part of a number, never repeated by the noise. */
const NUMBERISH = new RegExp(
  `^(${[...EN_ONES, ...EN_TENS, ...HL_N, ...HI_N, "hundred", "thousand", "sau", "hazaar", "dedh", "dhai", "saadhe", "सौ", "हज़ार", "डेढ़", "ढाई", "साढ़े", "and", "rupees", "rupaye"].filter((x) => x !== "_").join("|")})$`,
  "i",
);

if (import.meta.main) {
  const a = process.argv.slice(2);
  const flag = (k: string, d: number) => (a.includes(k) ? Number(a[a.indexOf(k) + 1]) : d);
  const n = flag("--n", 20);
  const seed = flag("--seed", 7);
  for (let i = 0; i < n; i++) console.log(JSON.stringify(gen(seed, i)));
}
