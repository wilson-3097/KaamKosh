// Rows of the end-to-end accuracy run (`npm run acc:e2e`). ONE ROW = one little conversation with the real API.
//
//   { id, lang, cat, user, turns: [...], expect: {...} }
//
// id    unique, e.g. "paid-hl-1".
// lang  "hi-latin" (Hindi in Roman letters) | "hi-deva" (Devanagari) | "hinglish" (Hindi/English mixed) | "en".
// cat   free text, one word: paid, pending, advance, parts, multi, correction, set-add, followup, pronoun,
//       did-you-mean, numwords, status, ... (the summary is grouped by it).
// user  "imran" (solo electrician, 9000000001), "meena" (team shop manager, 9000000002; her jobs are owned by
//       Meena's shop) or "raju" (her technician, 9000000003).
//
// turns, in order, each one a thing said to the phone (POST /api/say, source device_speech, hold=true like a spoken
// sentence). The harness commits a held draft (the 4 s countdown is client-side) before the next turn, unless that
// next turn has `correction: true` (said while the draft is still on screen: the server saves it first, then reads the
// correction). The last held draft is always committed.
//   say          the words (Roman, Devanagari or English).
//   as           another login says this turn: "meena" | "raju" | "imran" (default: the row's user).
//   page         true: said on the job page of expect.target (screen "job" + job_id) instead of the Jobs screen.
//   follow       true: a follow-up to the unclear turn before it (sends prev_turn).
//   correction   see above.
//   choose       answers the question of the turn before: an index (0 first) or a word of the choice title; sent as a
//                tapped choice (source "choice", no hold). No `say` needed.
//   kind         what THIS turn must end as: "saved" | "asked" (a question card) | "error". Optional.
//
// expect (everything optional except where noted; only what is written is checked):
//   jobs      how many NEW jobs the row creates (no duplicates). Default: 0 when `target` is set, else 1.
//   target    customer of an EXISTING job the row changes (its newest job is read back). Without it, the new job.
//             Every row that changes an existing job owns its customer: no other row may use it.
//   customer  the job's customer, loosely (ji / sahab / spelling ignored)
//   work      words the job's work text must contain, ALL of them; "a|b" means either one
//   total     the bill (job total)       paid   money received        due   money still due
//   cost      what the work cost me (parts)
//   pay       "full" | "part" | "pending" | "none"      status  "in_progress" | "waiting_parts" | "completed"
//   kind      reply kind of the last turn (same words as the turn's kind)
//   speak     amounts the read-back (the spoken reply of the last turn) must say. Default: [total] when total is
//             expected and the kind is saved. [] turns it off.
//
// New jobs: use a customer no other row uses (the harness reseeds the database once per run, not per row).
// Imran's customers: Sharma ji, Gupta ji, Mehta ji, Rane ji (open, total 7500, paid 2000), Deshmukh ji (open, no
// amount), Dalal ji, Kapadia ji and Nair ji (no job yet). Anyone else is a new customer.
import { STAGE_ROWS } from "./e2e-rows-stage.ts";
import { UPDATE_ROWS } from "./e2e-rows-updates.ts";
import type { PayState, Status } from "./generate.ts";

export type E2ELang = "hi-latin" | "hi-deva" | "hinglish" | "en";
export type Kind = "saved" | "asked" | "error";
export type Turn = {
  say?: string;
  page?: true;
  follow?: true;
  correction?: true;
  /** said by another login than the row's user (the manager approving what the technician asked) */
  as?: "imran" | "meena" | "raju";
  choose?: number | string;
  kind?: Kind;
};
export type E2EExpect = {
  jobs?: number;
  target?: string;
  customer?: string;
  work?: string[];
  total?: number;
  paid?: number;
  due?: number;
  cost?: number;
  pay?: PayState;
  status?: Exclude<Status, null>;
  assignee?: string;
  others?: {
    customer: string;
    total?: number;
    paid?: number;
    due?: number;
    cost?: number;
    status?: Exclude<Status, null>;
  }[];
  kind?: Kind;
  speak?: number[];
};
export type E2ERow = {
  id: string;
  lang: E2ELang;
  cat: string;
  user: "imran" | "meena" | "raju";
  turns: Turn[];
  expect: E2EExpect;
};

const t = (say: string, more: Omit<Turn, "say"> = {}): Turn => ({ say, ...more });

export const ROWS: E2ERow[] = [
  // plain paid jobs
  {
    id: "paid-hl-1",
    lang: "hi-latin",
    cat: "paid",
    user: "imran",
    turns: [t("Kapadia ji ka pankha theek kiya, 800 rupaye mile")],
    expect: {
      customer: "Kapadia ji",
      work: ["pankha|fan|पंखा"],
      total: 800,
      paid: 800,
      due: 0,
      pay: "full",
    },
  },
  {
    id: "paid-deva-1",
    lang: "hi-deva",
    cat: "paid",
    user: "imran",
    turns: [t("नायर जी के यहाँ गीज़र ठीक किया, 1200 रुपये मिल गए")],
    expect: { customer: "Nair ji", total: 1200, paid: 1200, due: 0, pay: "full" },
  },
  {
    id: "paid-en-1",
    lang: "en",
    cat: "paid",
    user: "imran",
    turns: [t("Fixed the tube light at Bhatt ji's shop, charged 600, got paid in cash")],
    expect: { customer: "Bhatt ji", work: ["tube"], total: 600, paid: 600, due: 0, pay: "full" },
  },
  // baaki / pending
  {
    id: "pending-hl-1",
    lang: "hi-latin",
    cat: "pending",
    user: "imran",
    turns: [t("Pillai ji ka geyser badla, 3500 ka bill, paisa baaki hai")],
    expect: {
      customer: "Pillai ji",
      work: ["geyser"],
      total: 3500,
      paid: 0,
      due: 3500,
      pay: "pending",
    },
  },
  {
    id: "pending-hinglish-1",
    lang: "hinglish",
    cat: "pending",
    user: "imran",
    turns: [t("Reddy sahab ki wiring complete ki, 4000 ka bill, payment pending hai")],
    expect: {
      customer: "Reddy sahab",
      work: ["wiring"],
      total: 4000,
      paid: 0,
      due: 4000,
      pay: "pending",
    },
  },
  {
    id: "pending-deva-1",
    lang: "hi-deva",
    cat: "pending",
    user: "imran",
    turns: [t("शाह जी का पंखा लगाया, 2500 बाकी है")],
    expect: { customer: "Shah ji", total: 2500, paid: 0, due: 2500, pay: "pending" },
  },
  // advance
  {
    id: "advance-hl-1",
    lang: "hi-latin",
    cat: "advance",
    user: "imran",
    turns: [t("Tiwari ji ke yahan naye ghar ki wiring shuru ki, 2000 advance mila")],
    expect: { customer: "Tiwari ji", work: ["wiring"], paid: 2000, status: "in_progress" },
  },
  {
    id: "advance-en-1",
    lang: "en",
    cat: "advance",
    user: "imran",
    turns: [t("Started the new flat wiring for Chopra ji, took 3000 advance")],
    expect: { customer: "Chopra ji", paid: 3000, status: "in_progress" },
  },
  // parts vs labour
  {
    id: "parts-hl-1",
    lang: "hi-latin",
    cat: "parts",
    user: "imran",
    turns: [t("Malik ji ka pankha badla, 1500 liye, 400 ka naya pankha laga")],
    expect: { customer: "Malik ji", total: 1500, paid: 1500, cost: 400 },
  },
  {
    id: "parts-en-1",
    lang: "en",
    cat: "parts",
    user: "imran",
    turns: [
      t("Replaced the switchboard at Saxena ji's house, charged 1350, the parts cost me 350"),
    ],
    expect: { customer: "Saxena ji", total: 1350, cost: 350 },
  },
  // multiple tasks
  {
    id: "multi-hl-1",
    lang: "hi-latin",
    cat: "multi",
    user: "imran",
    turns: [t("Bansal ji ke yahan do kaam kiye, pankha 500 aur switch 300")],
    expect: { customer: "Bansal ji", total: 800 },
  },
  {
    id: "multi-deva-1",
    lang: "hi-deva",
    cat: "multi",
    user: "imran",
    turns: [t("जैन जी के यहाँ टीवी रिपेयर एक हज़ार और पंखा पाँच सौ")],
    expect: { customer: "Jain ji", total: 1500 },
  },
  // correction of a held read-back
  {
    id: "correct-hl-1",
    lang: "hi-latin",
    cat: "correction",
    user: "imran",
    turns: [
      t("Kulkarni ji ka geyser theek kiya, 1500 mile"),
      t("nahi, 1800 mile", { correction: true }),
    ],
    expect: { jobs: 1, customer: "Kulkarni ji", total: 1800, paid: 1800 },
  },
  {
    id: "correct-en-1",
    lang: "en",
    cat: "correction",
    user: "imran",
    turns: [t("Bose ji fan repair, 700 received"), t("sorry, make it 750", { correction: true })],
    expect: { jobs: 1, customer: "Bose ji", total: 750, paid: 750 },
  },
  // set vs add on an existing job (job page)
  {
    id: "setadd-hl-1",
    lang: "hi-latin",
    cat: "set-add",
    user: "imran",
    turns: [t("teen hazaar aur mile", { page: true })],
    expect: { target: "Rane ji", total: 7500, paid: 5000, due: 2500, pay: "part" },
  },
  {
    id: "setadd-hl-2",
    lang: "hi-latin",
    cat: "set-add",
    user: "imran",
    turns: [t("bill ab 6000 kar do", { page: true })],
    expect: { target: "Deshmukh ji", total: 6000 },
  },
  {
    id: "setadd-hl-3",
    lang: "hi-latin",
    cat: "set-add",
    user: "imran",
    turns: [t("ek hazaar aur add karo", { page: true })],
    // "N aur" counts as received unless a pending cue (default-paid rule), so 2800 paid 2800, not 1800 / 1000 due.
    expect: { target: "Gupta ji", total: 2800, paid: 2800 },
  },
  // no amount, then the amount
  {
    id: "followup-hl-1",
    lang: "hi-latin",
    cat: "followup",
    user: "imran",
    turns: [t("Hegde ji ke yahan pankha theek kiya"), t("1200 rupaye mile", { follow: true })],
    expect: { jobs: 1, customer: "Hegde ji", total: 1200, paid: 1200 },
  },
  // "unke yahan" after a save
  {
    id: "pronoun-hl-1",
    lang: "hi-latin",
    cat: "pronoun",
    user: "imran",
    turns: [
      t("Varma ji ka pankha theek kiya, 500 ka bill, baaki hai"),
      t("unke yahan se 500 mil gaye"),
    ],
    expect: { jobs: 1, customer: "Varma ji", total: 500, paid: 500, due: 0, pay: "full" },
  },
  // "Did you mean" answered by a tap
  {
    id: "dym-hl-1",
    lang: "hi-latin",
    cat: "did-you-mean",
    user: "imran",
    turns: [
      t("Mehra ji ke yahan 600 ka switch badla, mile", { kind: "asked" }),
      { choose: "Mehta", kind: "saved" },
    ],
    expect: { jobs: 1, customer: "Mehta ji", total: 600, paid: 600 },
  },
  // number words
  {
    id: "numwords-hl-1",
    lang: "hi-latin",
    cat: "numwords",
    user: "imran",
    turns: [t("Joshi ji ka kaam kiya, hazaar rupaye mile")],
    expect: { customer: "Joshi ji", total: 1000, paid: 1000 },
  },
  {
    id: "numwords-hl-2",
    lang: "hi-latin",
    cat: "numwords",
    user: "imran",
    turns: [t("Iyer ji ka starter badla, dedh sau rupaye mile")],
    expect: { customer: "Iyer ji", total: 150, paid: 150 },
  },
  {
    id: "numwords-hl-3",
    lang: "hi-latin",
    cat: "numwords",
    user: "imran",
    turns: [t("Khan sahab ke yahan wiring ki, saadhe teen hazaar ka bill, baaki hai")],
    expect: { customer: "Khan sahab", total: 3500, paid: 0, due: 3500, pay: "pending" },
  },
  {
    id: "numwords-hl-4",
    lang: "hi-latin",
    cat: "numwords",
    user: "imran",
    turns: [t("Patel ji ka mixer theek kiya, pandrah sau rupaye mile")],
    expect: { customer: "Patel ji", total: 1500, paid: 1500 },
  },
  // Devanagari and English variants
  {
    id: "paid-deva-2",
    lang: "hi-deva",
    cat: "paid",
    user: "imran",
    turns: [t("सिंह जी का पंखा ठीक किया, आठ सौ रुपये मिले")],
    expect: { customer: "Singh ji", total: 800, paid: 800, pay: "full" },
  },
  {
    id: "part-deva-1",
    lang: "hi-deva",
    cat: "pending",
    user: "imran",
    turns: [t("दुबे जी का इन्वर्टर लगाया, चार हज़ार का बिल, दो हज़ार मिले, बाकी दो हज़ार")],
    expect: { customer: "Dubey ji", total: 4000, paid: 2000, due: 2000, pay: "part" },
  },
  {
    id: "pending-en-1",
    lang: "en",
    cat: "pending",
    user: "imran",
    turns: [t("Installed a new inverter for Kohli ji, bill is 6500, payment pending")],
    expect: {
      customer: "Kohli ji",
      work: ["inverter"],
      total: 6500,
      paid: 0,
      due: 6500,
      pay: "pending",
    },
  },
  {
    id: "part-en-1",
    lang: "en",
    cat: "pending",
    user: "imran",
    turns: [t("Rewired the kitchen for Thomas ji, total 4500, received 2000, rest later")],
    expect: { customer: "Thomas ji", total: 4500, paid: 2000, due: 2500, pay: "part" },
  },
  // Meena's team shop: her open jobs
  {
    id: "status-hl-1",
    lang: "hi-latin",
    cat: "status",
    user: "meena",
    turns: [t("Singh ji ki gaadi ka kaam khatam, 2200 mile", { page: true })],
    expect: { target: "Singh ji", total: 2200, paid: 2200, status: "completed" },
  },
  {
    id: "status-hinglish-1",
    lang: "hinglish",
    cat: "status",
    user: "meena",
    turns: [t("Joshi ji ki gaadi ka parts aa gaya, kaam chalu hai", { page: true })],
    expect: { target: "Joshi ji", status: "in_progress" },
  },
  // ---- 13 Dec batch: simple sentences
  {
    id: "simple-hl-1",
    lang: "hi-latin",
    cat: "simple",
    user: "imran",
    turns: [t("Arora ji ka switch board badla, 350 liye")],
    expect: { customer: "Arora ji", total: 350, paid: 350, due: 0, pay: "full" },
  },
  {
    id: "simple-hl-2",
    lang: "hi-latin",
    cat: "simple",
    user: "imran",
    turns: [t("Kapoor ji ke yahan geyser theek kiya, 900 baaki")],
    expect: { customer: "Kapoor ji", total: 900, paid: 0, due: 900, pay: "pending" },
  },
  {
    id: "simple-en-1",
    lang: "en",
    cat: "simple",
    user: "imran",
    turns: [t("Changed the MCB at Sethi ji's house, got 450")],
    expect: { customer: "Sethi ji", total: 450, paid: 450, pay: "full" },
  },
  {
    id: "simple-deva-1",
    lang: "hi-deva",
    cat: "simple",
    user: "imran",
    turns: [t("ग्रोवर जी का कूलर ठीक किया, छह सौ मिले")],
    expect: { customer: "Grover ji", total: 600, paid: 600, pay: "full" },
  },
  {
    id: "simple-hl-3",
    lang: "hi-latin",
    cat: "simple",
    user: "imran",
    turns: [t("Ghosh ji ka motor rewinding kiya, do hazaar paanch sau liye")],
    expect: { customer: "Ghosh ji", total: 2500, paid: 2500 },
  },
  {
    id: "simple-hinglish-1",
    lang: "hinglish",
    cat: "simple",
    user: "imran",
    turns: [
      t("Sinha ji ka AC service kiya, 1200 payment done", { kind: "asked" }),
      { choose: "New job", kind: "saved" },
    ],
    expect: { customer: "Sinha ji", total: 1200, paid: 1200, pay: "full" },
  },
  {
    id: "simple-hl-4",
    lang: "hi-latin",
    cat: "simple",
    user: "imran",
    turns: [t("Pandey ji ka pankha theek kiya, 500 kal dega")],
    expect: { customer: "Pandey ji", total: 500, paid: 0, due: 500, pay: "pending" },
  },
  {
    id: "simple-deva-2",
    lang: "hi-deva",
    cat: "simple",
    user: "imran",
    turns: [t("नेगी जी का इन्वर्टर ठीक किया, 1800 उधार")],
    expect: { customer: "Negi ji", total: 1800, paid: 0, due: 1800, pay: "pending" },
  },
  {
    id: "simple-en-2",
    lang: "en",
    cat: "simple",
    user: "imran",
    turns: [t("Bhosle ji, ceiling fan installed, 700, he'll pay tomorrow")],
    expect: { customer: "Bhosle ji", total: 700, paid: 0, due: 700, pay: "pending" },
  },
  // ---- 13 Dec batch: complex sentences
  {
    id: "complex-hl-1",
    lang: "hi-latin",
    cat: "complex",
    user: "imran",
    turns: [t("Mishra ji ke yahan wiring ki, saman 1200 ka laga, mazdoori 800, 2000 mile")],
    expect: { customer: "Mishra ji", total: 2000, paid: 2000, cost: 2000 },
  },
  {
    id: "complex-en-1",
    lang: "en",
    cat: "complex",
    user: "imran",
    turns: [
      t(
        "Yadav ji inverter battery replaced, battery cost 4000, charged 5500, got 3000, rest next week",
      ),
    ],
    expect: { customer: "Yadav ji", total: 5500, paid: 3000, due: 2500, cost: 4000, pay: "part" },
  },
  {
    id: "complex-hl-2",
    lang: "hi-latin",
    cat: "complex",
    user: "imran",
    turns: [t("Chauhan ji ke yahan fan 300, light 150, switch 50, sab mil gaye")],
    expect: { customer: "Chauhan ji", total: 500, paid: 500 },
  },
  {
    id: "complex-deva-1",
    lang: "hi-deva",
    cat: "complex",
    user: "imran",
    turns: [t("भल्ला जी के यहाँ गीज़र लगाया, पार्ट्स 1500, बिल 2500, 1000 मिले बाकी बाद में")],
    expect: { customer: "Bhalla ji", total: 2500, paid: 1000, due: 1500, cost: 1500, pay: "part" },
  },
  {
    id: "complex-hl-3",
    lang: "hi-latin",
    cat: "complex",
    user: "imran",
    turns: [t("Ahuja ji ke ghar poori wiring ka kaam shuru kiya, 5000 advance liya")],
    expect: { customer: "Ahuja ji", paid: 5000, status: "in_progress", speak: [] },
  },
  {
    id: "complex-hl-4",
    lang: "hi-latin",
    cat: "complex",
    user: "imran",
    turns: [t("Bajaj ji ka 3000 ka kaam kiya, aadha mila")],
    expect: { customer: "Bajaj ji", total: 3000, paid: 1500, due: 1500, pay: "part" },
  },
  {
    id: "complex-en-2",
    lang: "en",
    cat: "complex",
    user: "imran",
    turns: [t("Goyal ji, installed 4 lights at 250 each, paid in full")],
    expect: { customer: "Goyal ji", total: 1000, paid: 1000 },
  },
  {
    id: "complex-hl-5",
    lang: "hi-latin",
    cat: "complex",
    user: "imran",
    turns: [t("Rawat ji ka MCB aur 2 socket lagaye, 650 ka bill, 400 mile, 250 baaki")],
    expect: { customer: "Rawat ji", total: 650, paid: 400, due: 250, pay: "part" },
  },
  {
    id: "complex-hinglish-1",
    lang: "hinglish",
    cat: "complex",
    user: "imran",
    turns: [
      t(
        "Shetty ji ke office mein 6 tube light lagayi aur 2 fan regulator, total 1500, payment baad mein",
        { kind: "asked" },
      ),
      { choose: "New job", kind: "saved" },
    ],
    expect: { customer: "Shetty ji", total: 1500, paid: 0, due: 1500, pay: "pending" },
  },
  {
    id: "complex-hl-6",
    lang: "hi-latin",
    cat: "complex",
    user: "imran",
    turns: [t("Mathur ji ka bill 1500 tha, 100 kam kiye, 1400 mile")],
    expect: { customer: "Mathur ji", total: 1400, paid: 1400, speak: [] },
  },
  // ---- 13 Dec batch: corrections, follow-ups, pronouns
  {
    id: "correct-hl-2",
    lang: "hi-latin",
    cat: "correction",
    user: "imran",
    turns: [
      t("Ansari ji ka pump theek kiya, 700 liye"),
      t("nahi nahi 900 liye, 300 parts ke the", { correction: true }),
    ],
    expect: { jobs: 1, customer: "Ansari ji", total: 900, paid: 900, cost: 300 },
  },
  {
    id: "correct-en-2",
    lang: "en",
    cat: "correction",
    user: "imran",
    turns: [
      t("Fernandes ji fridge repair, 1500 pending"),
      t("no, he paid 1000, 500 pending", { correction: true }),
    ],
    expect: { jobs: 1, customer: "Fernandes ji", total: 1500, paid: 1000, due: 500, pay: "part" },
  },
  {
    id: "followup-en-1",
    lang: "en",
    cat: "followup",
    user: "imran",
    turns: [t("Fixed the doorbell at Lobo ji's place"), t("250", { follow: true })],
    expect: { jobs: 1, customer: "Lobo ji", total: 250, paid: 250 },
  },
  {
    id: "followup-deva-1",
    lang: "hi-deva",
    cat: "followup",
    user: "imran",
    turns: [t("कामत जी के यहाँ मोटर ठीक की"), t("आठ सौ मिले", { follow: true })],
    expect: { jobs: 1, customer: "Kamat ji", total: 800, paid: 800 },
  },
  {
    id: "pronoun-hl-2",
    lang: "hi-latin",
    cat: "pronoun",
    user: "imran",
    turns: [
      t("Bedi ji ka geyser lagaya, 2000 ka bill, 1000 mile", { kind: "asked" }),
      { choose: "New job", kind: "saved" },
      t("unhone baaki 1000 bhi de diye"),
    ],
    expect: {
      jobs: 1,
      customer: "Bedi ji",
      total: 2000,
      paid: 2000,
      due: 0,
      pay: "full",
      speak: [1000],
    }, // a payment read-back says the money in, not the bill
  },
  {
    id: "pronoun-en-1",
    lang: "en",
    cat: "pronoun",
    user: "imran",
    turns: [
      t("Rewired the hall for Saini ji, 3000 bill, 3000 pending", { kind: "asked" }),
      { choose: "New job", kind: "saved" },
      t("he paid 2000 today"),
    ],
    expect: { jobs: 1, customer: "Saini ji", total: 3000, paid: 2000, due: 1000, pay: "part" },
  },
  ...UPDATE_ROWS,
  ...STAGE_ROWS,
];
