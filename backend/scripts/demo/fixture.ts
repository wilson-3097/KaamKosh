// The demo lines, as one table (docs/video/DEMO-SCRIPT.md). run.ts, check.ts and stage.ts all read it: what is said
// (typed Latin and as the phone's Hindi recogniser writes it), on which screen, what the parser must read, what must
// change in the database, and what to say if the read-back is wrong. A test table around the real parser, nothing
// more: no production code reads it. Every say line names the intent the parser must return. Only the two money
// beats (the deck sentence and the hero line) carry a recovery phrase: they are the ones whose read-back the demo
// says out loud, so they are the ones a wrong Chrome transcript could spoil.

export const DEFAULT_DEMO_NOW = "2026-11-30T12:00:00+05:30";

/** The demo clock from DEMO_NOW (or the default). Throws a clear message for a value that is not a date. */
export function parseDemoNow(raw: string | undefined = process.env.DEMO_NOW): Date {
  const text = raw?.trim() ? raw.trim() : DEFAULT_DEMO_NOW;
  const d = new Date(text);
  if (Number.isNaN(d.getTime()))
    throw new Error(
      `DEMO_NOW="${text}" is not a date. Use an ISO time with an offset, e.g. ${DEFAULT_DEMO_NOW}`,
    );
  return d;
}

/** English names of the current and the previous month on the Indian calendar at `now`. */
export function istMonths(now: Date): { cur: string; prev: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const name = (y: number, m: number) =>
    new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long" }).format(
      new Date(Date.UTC(y, m - 1, 15)),
    );
  return { cur: name(year, month), prev: name(year, month - 1) };
}

export type Delta = { job: number; job_update: number; job_item: number; customer: number };
export type Who = "imran" | "raju" | "meena";
/** Latin and Devanagari text for the same thing (a customer name prefix, a sentence). */
export type Pair = readonly [latin: string, deva: string];
/** A job is found by a name prefix, or as the job the named earlier line touched. */
export type Find = Pair | { step: string };

export type JobExpect = {
  total?: number;
  paid?: number;
  cost_items?: number;
  n_cost?: number;
  status?: string;
  payment?: string;
  tech?: string;
  deleted?: boolean;
  has_due?: boolean;
  phone_ends?: string;
  /** received now = received before + this (the job is read before the line) */
  paid_plus?: number;
  /** still the same job as before the line (no new job) */
  same_job?: boolean;
  /** the same job as the one the named earlier line touched */
  same_job_as?: string;
  /** the newest pending cost request on job number 143 */
  estimate?: number;
  /** the newest saved parts cost (a job_update with amount_kind 'cost') on the job */
  cost_update?: number;
};

type LineBase = {
  id: string;
  who: Who;
  said: Pair;
  /** "job" lines are said inside the job page named by `context` */
  screen?: "jobs" | "job";
  context?: Find;
  /** a pattern the English reply must match; gets the month names at the demo clock */
  reply?: string;
  job?: { find: Find; expect: JobExpect };
  /** rows added by this line (a saved sentence). An ask line must add none, with or without this. */
  delta?: Delta;
};
/** A sentence for /api/say: the intent the parser must return is required. */
export type SayLine = LineBase & {
  kind: "say";
  intent: string;
  /** said inside the same job after everything else, when the read-back was wrong */
  recovery?: { said: Pair; intent: string; expect: JobExpect };
};
export type AskLine = LineBase & { kind: "ask" };
export type Line = SayLine | AskLine;

const D = (job: number, job_update: number, job_item: number, customer: number): Delta => ({
  job,
  job_update,
  job_item,
  customer,
});
export const NONE = D(0, 0, 0, 0);
/** "%PREV%" and "%CUR%" in a reply pattern become the month at the demo clock (the reply may write "Dec" or "December"). */
export const monthPattern = (src: string, now: Date): RegExp => {
  const m = istMonths(now);
  const short = (name: string) => `${name.slice(0, 3)}[a-z]*`;
  return new RegExp(src.replace(/%PREV%/g, short(m.prev)).replace(/%CUR%/g, short(m.cur)), "i");
};

export const LINES: readonly Line[] = [
  // A. Imran on the phone
  {
    id: "I-2 new customer",
    who: "imran",
    kind: "say",
    intent: "update_job",
    said: ["Iqbal ji ke ghar ceiling fan lagaya, 700 liye", "इकबाल जी के घर सीलिंग फैन लगाया 700 लिए"],
    job: { find: ["Iqbal", "I"], expect: { total: 700, paid: 700 } },
    delta: D(1, 1, 0, 1),
  },
  {
    id: "I-3 correct",
    who: "imran",
    kind: "say",
    intent: "correct",
    said: ["nahi, barah sau", "नहीं बारह सौ"],
    job: { find: { step: "I-2 new customer" }, expect: { total: 1200 } },
    delta: NONE,
  },
  {
    id: "I-3b edit on the job page",
    who: "imran",
    kind: "say",
    said: ["parts cost 300", "पार्ट्स कॉस्ट 300"],
    screen: "job",
    context: { step: "I-2 new customer" },
    intent: "correct",
    reply: "parts cost",
    job: { find: { step: "I-2 new customer" }, expect: { total: 1200, cost_update: 300 } },
    delta: D(0, 1, 0, 0),
  },
  {
    id: "I-4 delete",
    who: "imran",
    kind: "say",
    said: ["yeh job galti se bana, hata do", "यह जॉब गलती से बना हटा दो"],
    screen: "job",
    context: { step: "I-2 new customer" },
    intent: "remove_job",
    job: { find: { step: "I-2 new customer" }, expect: { deleted: true } },
    delta: D(0, 0, 0, 0),
  },
  {
    id: "I-5 undo",
    who: "imran",
    kind: "say",
    intent: "undo",
    said: ["undo", "अनडू"],
    job: { find: { step: "I-2 new customer" }, expect: { deleted: false } },
    delta: NONE,
  },
  {
    id: "I-6 part payment",
    who: "imran",
    kind: "say",
    intent: "update_job",
    said: ["Rane ji ne 1500 aur de diye", "राणे जी ने 1500 और दे दिए"],
    job: { find: ["Rane", "Rane"], expect: { same_job: true, paid_plus: 1500 } },
    delta: D(0, 1, 0, 0),
  },
  {
    id: "I-7 who owes",
    who: "imran",
    kind: "say",
    intent: "ask_count",
    said: ["kiska paisa baaki hai?", "किसका पैसा बाकी है"],
    reply: "2 jobs unpaid, ₹6,400",
    delta: NONE,
  },
  {
    id: "I-7 who owes (Ask)",
    who: "imran",
    kind: "ask",
    said: ["kiska paisa baaki hai?", "किसका पैसा बाकी है"],
    reply: "₹6,400 pending, on 2 jobs",
  },
  {
    id: "I-8 last month",
    who: "imran",
    kind: "ask",
    said: ["Pichhle mahine kitna kamaya?", "पिछले महीने कितना कमाया"],
    reply: "%PREV%",
  },
  {
    id: "I-8 this month",
    who: "imran",
    kind: "ask",
    said: ["is mahine ka profit kitna hai?", "इस महीने का प्रॉफिट कितना है"],
    reply: "%CUR%.*(profit|loss)",
  },
  // the complex sentences, as in the script after the Insights beat
  {
    id: "I-0 deck sentence",
    who: "imran",
    kind: "say",
    intent: "update_job",
    said: [
      "Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile.",
      "राठी जी के यहां फैन बदला पार्ट्स 700 एमसीबी लगाया पार्ट्स 300 3000 का बिल 1500 मिले",
    ],
    job: {
      find: ["Rathi", "R"],
      expect: { total: 3000, cost_items: 1000, paid: 1500 },
    },
    delta: D(1, 3, 2, 1),
    recovery: {
      said: ["nahi, bill 3500 tha", "नहीं बिल 3500 था"],
      intent: "correct",
      expect: { total: 3500, cost_items: 1000 },
    },
  },
  {
    id: "I-0b context part payment inside job",
    who: "imran",
    kind: "say",
    intent: "update_job",
    said: ["Rathi ji ne bache 1500 bhi de diye MCB ke", "राठी जी ने बचे 1500 भी दे दिए एमसीबी के"],
    screen: "job",
    context: ["Rathi", "R"],
    job: {
      find: ["Rathi", "R"],
      expect: { total: 3000, cost_items: 1000, paid: 3000, payment: "received", same_job: true },
    },
    delta: D(0, 2, 0, 0),
  },
  {
    id: "I-1 hero",
    who: "imran",
    kind: "say",
    intent: "update_job",
    said: [
      "Verma ji ke yahan fan ke 400 lage, mixer ke 250 lage, switch ke 60 lage, geyser ke 900 lage, 2500 lunga, baaki",
      "वर्मा जी के यहां फैन के 400 लगे मिक्सर के 250 लगे स्विच के 60 लगे गीजर के 900 लगे 2500 लूंगा बाकी",
    ],
    job: { find: ["Verma", "V"], expect: { total: 2500, cost_items: 1610, n_cost: 4 } },
    delta: D(1, 2, 4, 1),
    recovery: {
      said: ["nahi, 2800 lunga", "नहीं 2800 लूंगा"],
      intent: "correct",
      expect: { total: 2800, cost_items: 1610 },
    },
  },
  {
    id: "I-7b who owes (after the complex lines)",
    who: "imran",
    kind: "say",
    intent: "ask_count",
    said: ["kiska paisa baaki hai?", "किसका पैसा बाकी है"],
    reply: "3 jobs unpaid, ₹8,900",
    delta: NONE,
  },
  {
    id: "I-7b who owes (Ask, after the complex lines)",
    who: "imran",
    kind: "ask",
    said: ["kiska paisa baaki hai?", "किसका पैसा बाकी है"],
    reply: "₹8,900 pending, on 3 jobs",
  },
  {
    id: "I-10 history",
    who: "imran",
    kind: "say",
    intent: "ask_history",
    said: ["Sharma ji ke yahan pehle kya kiya tha?", "शर्मा जी के यहां पहले क्या किया था"],
    reply: "earlier job",
    delta: NONE,
  },
  {
    id: "I-11 waiting parts",
    who: "imran",
    kind: "say",
    intent: "update_job",
    said: ["Hira ji ke yahan parts ka wait hai", "हीरा जी के यहां पार्ट्स का वेट है"],
    job: { find: ["Hira", "H"], expect: { status: "waiting_parts" } },
    delta: D(1, 1, 0, 1),
  },
  // B. Raju on the phone
  {
    id: "R-1 my work",
    who: "raju",
    kind: "say",
    intent: "ask_mine",
    said: ["mera aaj ka kaam", "मेरा आज का काम"],
    reply: "3 open jobs",
    delta: NONE,
  },
  {
    id: "R-2 cost request",
    who: "raju",
    kind: "say",
    intent: "update_job",
    said: [
      "Kohli ji ki XUV700, steering rack kharab hai, naya lagana padega, saadhe teen hazaar ka kharcha hai",
      "कोहली जी की XUV700 स्टीयरिंग रैक खराब है नया लगाना पड़ेगा साढ़े तीन हजार का खर्चा है",
    ],
    job: { find: ["Kohli", "Kohli"], expect: { estimate: 3500 } },
    delta: D(0, 1, 0, 0),
  },
  // C. Meena on the web
  {
    id: "M-2 approve",
    who: "meena",
    kind: "say",
    intent: "decide",
    said: ["Kohli ji ka 3500 manzoor hai, kar do", "कोहली जी का 3500 मंजूर है कर दो"],
    reply: "approved",
    delta: NONE,
  },
  {
    id: "M-3 assign new",
    who: "meena",
    kind: "say",
    intent: "schedule",
    said: ["Rathod ji ki Ecosport Salim ko do", "राठौड़ जी की इकोस्पोर्ट सलीम को दे दो"],
    job: { find: ["Rathod", "Rathod"], expect: { tech: "Salim" } },
    delta: NONE,
  },
  {
    id: "M-4 assign running",
    who: "meena",
    kind: "say",
    intent: "schedule",
    said: ["Singh ji ki Bolero Deepak ko do", "सिंह जी की बोलेरो दीपक को दे दो"],
    job: { find: ["Singh", "Singh"], expect: { tech: "Deepak" } },
    delta: NONE,
  },
  {
    id: "M-5 new job",
    who: "meena",
    kind: "say",
    said: [
      "Naya job, Verma ji ki Activa, self start nahi ho raha, Raju ko do, kal tak deni hai",
      "नया जॉब वर्मा जी की एक्टिवा सेल्फ स्टार्ट नहीं हो रहा राजू को दो कल तक देनी है",
    ],
    intent: "new_job",
    job: { find: ["Verma", "V"], expect: { tech: "Raju", has_due: true } },
    delta: D(1, 0, 0, 0),
  },
  {
    id: "M-6 phone edit",
    who: "meena",
    kind: "say",
    intent: "edit_field",
    said: ["Singh ji ka number 9876543210 hai", "सिंह जी का नंबर 9876543210 है"],
    job: { find: ["Singh", "Singh"], expect: { phone_ends: "9876543210" } },
    delta: NONE,
  },
  {
    id: "M-7 delete",
    who: "meena",
    kind: "say",
    said: [
      "Verma ji ki Activa ka job galti se bana, hata do",
      "वर्मा जी की एक्टिवा का जॉब गलती से बना हटा दो",
    ],
    intent: "remove_job",
    job: { find: ["Verma", "V"], expect: { same_job_as: "M-5 new job", deleted: true } },
    delta: NONE,
  },
  {
    id: "M-7 undo",
    who: "meena",
    kind: "say",
    intent: "undo",
    said: ["undo", "अनडू"],
    job: { find: ["Verma", "V"], expect: { deleted: false } },
    delta: NONE,
  },
  {
    id: "M-8 confirm all",
    who: "meena",
    kind: "say",
    intent: "confirm_jobs",
    said: ["Sab theek hai", "सब ठीक है"],
    reply: "confirmed",
    delta: NONE,
  },
  {
    id: "M-9 earned",
    who: "meena",
    kind: "ask",
    said: ["Is mahine kitna kamaya?", "इस महीने कितना कमाया"],
    reply: "%CUR%.*billed",
  },
  {
    id: "M-9 by technician",
    who: "meena",
    kind: "ask",
    said: ["Is mahine kisne kitne job kiye?", "इस महीने किसने कितने जॉब किए"],
    reply: "Deepak|Raju|Salim",
  },
  {
    id: "M-9 who owes",
    who: "meena",
    kind: "ask",
    said: ["Kiska paisa baaki hai?", "किसका पैसा बाकी है"],
    reply: "₹3,300 pending, on 4 jobs",
  },
  {
    id: "M-9 who owes (Jobs mic)",
    who: "meena",
    kind: "say",
    intent: "ask_count",
    said: ["Kiska paisa baaki hai?", "किसका पैसा बाकी है"],
    reply: "4 jobs unpaid, ₹3,300",
    delta: NONE,
  },
];
