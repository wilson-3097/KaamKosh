// kn, bn, ta: draft, needs native review.
// Saving, history and undo (design 5.4, 6.1 to 6.5). Every function runs on a ShopDb built inside the caller's
// transaction. Nothing here touches the session or request_log: the pipeline does that.

import type { Line } from "@kaamkosh/shared/strings";
import type {
  Card,
  CostReason,
  JobStatus,
  JobSummary,
  Money,
  SoloSummary,
  Summary,
} from "@kaamkosh/shared/types";
import { FEATURES } from "../config.ts";
import { grouped } from "../display.ts";
import { badRequest } from "../errors.ts";
import {
  type Entity,
  type HistoryJob,
  type JobFacts,
  type LiveUpdate,
  lineOf,
  type ShopDb,
  whatLine,
} from "../shopdb.ts";
import { addDays, istDay, moneyMonthFrom } from "../time.ts";
import { costName, padiCost } from "./costName.ts";
import { devaEnglish } from "./devaEnglish.ts";
import { type MoneyFix, readMoneyFix } from "./moneyFix.ts";
import { costCheck } from "./moneyGuard.ts";
import { moneyWords } from "./moneyWords.ts";
import {
  aliasWorthKeeping,
  indicScript,
  isIndic,
  latinName,
  nameKey,
  nearNames,
  sameStrict,
} from "./names.ts";
import { raiseBill } from "./raiseBill.ts";
import * as reply from "./reply.ts";
import { tasksRead } from "./tasksRead.ts";
import {
  emptyUnderstood,
  type Found,
  type Note,
  type Outcome,
  type Req,
  type Understood,
} from "./types.ts";
import { costAgain, stem, stems } from "./updateWords.ts";

/** A Req that also says the language of the sentence, when the app or the speech engine said (stored on the update). */
export type LangReq = Req & { lang?: string };

export type LastChange = {
  kind: "update" | "naya job" | "badlav" | "confirm" | "hataya";
  job_ids: number[];
  update_id: number;
  at: string;
  made_job: boolean;
  /** A removal (hataya) of an update and not of a job: the undo says so, and works the job out again. */
  what?: "update";
  /** A correction (badlav): its change_log rows, put back in reverse by an undo. */
  log_ids?: number[];
  /** P1 item 10: the parts-cost row saved with the update, just before it; removed with it. */
  cost_id?: number;
  paid_id?: number;
  /** The newest change_log id when the change was made: any later row on the job is someone else's change. */
  log_max?: number;
  /** The job's confirmed_at when the change was made: a different one now means it was confirmed since. */
  confirmed_at?: string | null;
  /** The request that made this change: an Undo toast names it to take back its own save. */
  client_id?: string;
  /** Rows of newer changes of this session that were undone: they are not "changed since" for this one. */
  skip?: Spent;
};

/** The update and change_log ids a change owned, and the log rows its undo wrote. */
export type Spent = { updates: number[]; logs: number[] };

/** An amount said with a payment word and with no finding, work or need (design 6.1). */
export function isPaymentNote(u: Understood): boolean {
  const f = u.fields;
  return f.amount !== null && f.payment !== null && !f.diagnosis && !f.work_done && !f.needs;
}

/** "Paise mil gaye": money received with no amount and nothing else. It settles the job it finds, like the मिले tap. */
function isPayOnly(u: Understood): boolean {
  const f = u.fields;
  return (
    f.amount === null &&
    (f.payment === "received" || u.paid_now !== undefined) &&
    [f.diagnosis, f.work_done, f.needs, f.status, f.parts_cost].every((v) => v === null)
  );
}

/** A parts cost said with nothing else (P1 item 10): saved on the job the sentence finds, like a payment note. */
function isCostOnly(u: Understood): boolean {
  const f = u.fields;
  return (
    f.parts_cost !== null &&
    [f.diagnosis, f.work_done, f.needs, f.amount, f.payment, f.status].every((v) => v === null)
  );
}

/** `doubt`: the speaker should name or open the job (replies 11, 13, 14, 29), drawn amber, not red. */
const errorCard = (line: Line, doubt = false): Outcome => ({
  card: { kind: "error", retry: false, doubt },
  reply: line,
});

/** The lock (design 6.1, from P1 item 3): once a job is confirmed, only the manager changes it. */
export const isLocked = (facts: JobFacts | null, req: Req) =>
  FEATURES.includes("manager") && !!facts?.confirmed && req.role !== "manager";
const closed = () => ({ ...errorCard(reply.r18()), change: null });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dateLabel(iso: string): string {
  const [, m, d] = istDay(new Date(iso)).split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}
const STATUS_EN: Record<JobStatus, string> = {
  new: "new",
  in_progress: "in progress",
  waiting_parts: "waiting for parts",
  completed: "completed",
};

/** A name said in an Indian script is stored in Latin letters. Devanagari keeps its spoken form beside it (the Hindi
 * screens show it); Kannada, Bengali and Tamil letters are never stored as a spoken form, because a Hindi screen would
 * show them: the next sentence in that script finds the name again by its sound (names.ts). */
function customerName(said: string): { name: string; spoken: string | null } {
  const text = said.trim();
  if (!isIndic(text)) return { name: text, spoken: null };
  if (indicScript(text) !== null) return { name: latinName(text), spoken: null };
  // a common name has its usual Latin spelling ("सिंह जी" is "Singh ji", not "Sinh Ji")
  const latin = latinName(text)
    .split(" ")
    .map((w) => (w ? w[0]?.toUpperCase() + w.slice(1) : w))
    .join(" ");
  return { name: latin, spoken: text };
}

/** A new customer, with the place that was said beside the name, so that two of one name can be told apart. */
function insertNamed(shop: ShopDb, said: string, placeSaid: string | null): Promise<number> {
  const place = placeSaid ? customerName(placeSaid) : null;
  return shop.insertCustomer({
    ...customerName(said),
    place: place?.name ?? null,
    placeSpoken: place?.spoken ?? null,
  });
}

const jobTitle = (j: JobSummary) =>
  [j.number, j.customer ?? "?", [j.vehicle, j.plate_last4].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(" · ");
const jobSubtitle = (j: JobSummary) =>
  [STATUS_EN[j.status], j.assignee].filter(Boolean).join(" · ");

function severalOutcome(jobs: JobSummary[]): Outcome {
  if (jobs.length === 0) return errorCard(reply.r14(), true);
  return {
    reply: reply.r12(jobs.length),
    parts: reply.r12Parts(jobs.length),
    card: {
      kind: "answer",
      about: null,
      list: jobs.map((j) => ({
        title: jobTitle(j),
        subtitle: jobSubtitle(j),
        amount: null,
        payment: null,
        job_id: j.id,
        job: j,
      })),
    },
  };
}

// ---------------------------------------------------------------- questions (P1 item 1, design 5.4)
// A tap answers a question: the app sends the same sentence again with `job_id` and source "choice", or `create`.

type Choice = Extract<Card, { kind: "question" }>["choices"][number];
const question = (line: Line, choices: Choice[]): Outcome => ({
  reply: line,
  card: { kind: "question", choices },
});
// "labour 500" with no parts word: the cost is the speaker's labour, and the read-back says so
const LABOUR_ONLY = (text: string) =>
  /(?<![\p{L}])(?:labou?r|ma[zj]d(?:oo|u)ri|ma[zj]door)(?![\p{L}])|लेबर|मज़दूरी|मजदूरी/iu.test(text) &&
  !/(?<![\p{L}])(?:parts?|saman|samaan|material|kharcha|cost|lage|laga|lagi|padi|pada|pade)(?![\p{L}])|सामान|पार्ट्स|खर्च|लगे|पड़ी|पड़ा|पड़े/iu.test(
    text,
  );
export const pickJob = (j: JobSummary, text: string): Choice => ({
  title: jobTitle(j),
  subtitle: jobSubtitle(j),
  text,
  job_id: j.id,
  job: j,
});
export const makeNew = (who: (string | null)[], text: string): Choice => ({
  title: "New job",
  title_t: { hi: "नया जॉब", en: "New job", kn: "ಹೊಸ job", bn: "নতুন job", ta: "புதிய job" },
  subtitle: who.filter(Boolean).join(" · "),
  text,
  create: true,
});

/** Where a new job goes: the entry's vehicle or customer, the found job's, or records made from the names said. */
type Place = { customerId: number | null; machineId: number | null };
async function placeFor(found: Found, u: Understood, shop: ShopDb): Promise<Place | null> {
  switch (found.kind) {
    case "no_active": {
      const id = Number(found.ref.slice(1));
      return found.ref.startsWith("v")
        ? { machineId: id, customerId: await shop.machineCustomer(id) }
        : { customerId: id, machineId: null };
    }
    case "job": {
      const f = await shop.jobFacts(found.job_id);
      return f && { customerId: f.customer_id, machineId: f.machine_id };
    }
    case "customer": {
      const customerId =
        found.customer_id ??
        (found.new_name ? await insertNamed(shop, found.new_name, u.target.place_said) : null);
      return { customerId, machineId: null };
    }
    case "none_fit": {
      const t = u.target;
      if (!t.customer_said) return null;
      const customerId = await insertNamed(shop, t.customer_said, t.place_said);
      const v = t.vehicle_said ? customerName(t.vehicle_said) : null;
      const machineId = v
        ? await shop.insertMachine({
            customerId,
            label: v.name,
            spoken: v.spoken,
            plateLast4: t.plate_last4,
          })
        : null;
      return { customerId, machineId };
    }
    default:
      return null;
  }
}

/** "alag job", "dusra job", "another job", "new job": the speaker wants a job of its own, not today's one. */
const SEPARATE_JOB =
  /(?<![\p{L}\p{N}])(?:(?:alag|dusra|doosra|dusri|doosri|naya|naye|separate|another|new|ek aur|अलग|दूसरा|दूसरी|नया|नई)\s+(?:job|jobs|जॉब))(?![\p{L}\p{N}])/iu;
/** "naya kaam", "ek aur kaam": new work, a new job beside an open older one (a job of today takes it as more work). */
const NEW_WORK =
  /(?<![\p{L}\p{N}])(?:alag|dusra|doosra|dusri|doosri|naya|naye|nayi|ek aur|अलग|दूसरा|दूसरी|नया|नई|एक और)\s+(?:kaam|काम)(?![\p{L}\p{N}])/iu;

/** "new job" in kn, bn and ta, beside SEPARATE_JOB's English and Hindi. */
const NEW_JOB_INDIC = /(?:ಹೊಸ|নতুন|புதிய)\s*(?:job|jobs|ಜಾಬ್|ಜಾಬ|ಕೆಲಸ|জব|কাজ|ஜாப்|வேலை)/iu;

const FIX_NEG = /(?<![\p{L}])(?:nahi|nahin|nhi|not|no|galat|wrong)(?![\p{L}])|नहीं|गलत/iu;
const FIX_SET =
  /(?<![\p{L}])(?:amount|total|bill)\s*(?:is|was|hai|tha)?\s*[:=]?\s*\d|\d\s*(?:rs|rupaye|rupees|₹)?\s*(?:tha|thi|hai|kar do|kardo|karo|rakho)(?![\p{L}])|(?<![\p{L}])it(?:'s| is| was)\s*\d/iu;
const BILL_WORD = /(?<![\p{L}])(?:amount|total|bill)(?![\p{L}])/iu;
const FIX_ADD = /(?<![\p{L}])(?:bhi|aur|also|more|extra|another|plus)(?![\p{L}])|भी|और/iu;
const NEG_WORD = "(?:nahi|nahin|nhi|not|no|galat|wrong|नहीं|गलत)";

/**
 * A sentence for a customer's job of today that fixes its money ("1500 nahi, 1600 tha", "amount 1700 kar do",
 * "1600 hai, parts 300") rather than adding work: the new amount and parts cost, else null. "bhi", "aur" add.
 * shortcut: the amount is read from digits (else the parser's one amount); spoken number words with a retracted
 * one fall back to adding, upgrade when the parser reads "X nahi Y" itself.
 */
function sameDayFix(
  text: string,
  u: Understood,
): { amount: number | null; cost: number | null } | null {
  if (FIX_ADD.test(text) || !(FIX_NEG.test(text) || FIX_SET.test(text))) return null;
  const left: number[] = [];
  for (const m of text.matchAll(/(?<![\d,])\d[\d,]*(?![\d,])/g)) {
    const before = text.slice(0, m.index);
    const after = text.slice((m.index ?? 0) + m[0].length);
    if (new RegExp(`${NEG_WORD}\\s*[,.]?\\s*$`, "iu").test(before)) continue; // "not 1500"
    if (
      new RegExp(`^\\s*(?:rs|rupaye|rupees|₹)?\\s*[,.]?\\s*${NEG_WORD}(?![\\p{L}])`, "iu").test(
        after,
      )
    )
      continue; // "1500 nahi"
    if (/(?:parts?|cost|saman|samaan)\s*(?:cost|ke|ka|ki)?\s*[:=]?\s*$/i.test(before)) continue; // "parts 300"
    left.push(Number(m[0].replace(/,/g, "")));
  }
  const amount =
    left.length === 1
      ? (left[0] as number)
      : left.length === 0 && !u.items
        ? u.fields.amount
        : null;
  const cost = u.fields.parts_cost;
  if (amount === null && cost === null) return null;
  if (left.length > 1) return null;
  return { amount, cost };
}

/** The one last change of two saved pieces (a bill and a parts cost): one undo takes back both. Corrections are log
 * rows (put back in reverse); a new row (a total update, a cost) is deleted with the change. */
async function joinChanges(
  a: LastChange,
  b: LastChange,
  shop: ShopDb,
  jobId: number,
): Promise<LastChange> {
  const logs = [...(a.log_ids ?? []), ...(b.log_ids ?? [])];
  const rows = [
    ...(a.kind === "update" ? [a.update_id] : []),
    ...(b.kind === "update" ? [b.update_id] : []),
    ...[a.cost_id, b.cost_id].filter((n): n is number => n !== undefined),
  ];
  const [cost, other] = [rows.at(-1), rows.at(-2)];
  return logs.length === 0
    ? {
        ...b,
        kind: "update",
        update_id: Math.max(...rows),
        ...(other !== undefined && { cost_id: other }),
      }
    : {
        ...b,
        kind: "badlav",
        log_ids: logs,
        update_id: await shop.maxUpdateId(jobId),
        ...(cost !== undefined && { cost_id: cost }),
        ...(other !== undefined && { paid_id: other }),
      };
}

/** A job gets its amount and parts cost set, with a correction's reply and one undo for both. The amount is the last
 * update's own (a correction of a save) or, with `setBill`, the bill itself (applySetBill, money received stays). */
export async function correctToday(
  jobId: number,
  fix: { amount: number | null; cost: number | null },
  u: Understood,
  req: Req,
  shop: ShopDb,
  now: Date,
  setBill = false,
): Promise<Outcome & { change: LastChange | null }> {
  const found: Found = { kind: "job", job_id: jobId, chosen_by: "named" };
  const a =
    fix.amount === null
      ? null
      : setBill
        ? await applySetBill(jobId, fix.amount, req, shop, now)
        : await applyCorrect(
            { ...u, intent: "correct", correct: { field: "amount", value: fix.amount } },
            found,
            req,
            shop,
            now,
          );
  const c = fix.cost === null ? null : await applySetCost(jobId, fix.cost, req, shop, now);
  const ok = [a, c].filter((o) => o?.card.kind === "saved") as (Outcome & { change: LastChange })[];
  const [first, second] = ok;
  if (!first) return (a ?? c) as Outcome & { change: LastChange | null };
  if (!second) return first;
  const joined = (k: keyof typeof first.reply) => `${first.reply[k]} ${second.reply[k]}`;
  return {
    ...second,
    reply: {
      en: joined("en"),
      hi: joined("hi"),
      kn: joined("kn"),
      bn: joined("bn"),
      ta: joined("ta"),
    },
    card:
      second.card.kind === "saved" && first.card.kind === "saved"
        ? {
            ...second.card,
            changes: [...first.card.changes, ...second.card.changes],
            old_amount: first.card.old_amount,
          }
        : second.card,
    change: await joinChanges(first.change, second.change, shop, jobId),
  };
}

/** "Bill 2,000 karein ya 2,000 aur jodein?": a bare figure for a customer with an open job is asked about, never guessed. */
const SAYS_SET = [
  "set",
  "set karo",
  "set karein",
  "karein",
  "karo",
  "kar do",
  "kardo",
  "kar dijiye",
  "bill karein",
  "bill kar do",
  "badlo",
  "badal do",
  "change",
  "change karo",
  "replace",
  "update",
  "सेट",
  "करें",
  "कर दो",
  "करो",
  "बदलो",
  "बदल दो",
];
const SAYS_ADD = [
  "add",
  "add karo",
  "add karein",
  "jodo",
  "jodein",
  "jod do",
  "jod dijiye",
  "aur jodo",
  "aur jodein",
  "aur jod do",
  "aur",
  "plus",
  "badhao",
  "badha do",
  "extra",
  "ऐड",
  "जोड़ो",
  "जोड़ें",
  "जोड़ दो",
  "और जोड़ो",
  "और जोड़ें",
  "और",
  "बढ़ाओ",
];

/** The line for an old job fixed from Home: it names the job and both figures, because only the undo takes it back. */
function oldJobLine(
  name: string,
  nameHi: string,
  no: number,
  parts: { en: string; hi: string },
): Line {
  return {
    en: `${name}, old job #${no}: ${parts.en}.`,
    hi: `${nameHi}, पुराना जॉब #${no}: ${parts.hi}।`,
    kn: `${name}, ಹಳೆಯ job #${no}: ${parts.en}.`,
    bn: `${name}, পুরনো job #${no}: ${parts.en}।`,
    ta: `${name}, பழைய job #${no}: ${parts.en}.`,
  };
}

/**
 * A solo customer's money sentence that is not new work (moneyFix.ts) lands on the job they already have: the newest
 * open one, else the newest. A bill said as set (or "nahi"-ed) is that job's bill, as a correction with one undo; one
 * said with an add word is added to it; a bare figure is asked about. Null: nothing to do here, the sentence goes on.
 */
async function applyNamedMoney(
  fix: Extract<MoneyFix, { kind: "fix" }>,
  customerId: number,
  req: Req,
  shop: ShopDb,
  now: Date,
  u: Understood,
): Promise<(Outcome & { change: LastChange | null }) | null> {
  const jobs = await shop.historyJobs({ customerId });
  const target = [...jobs].reverse().find((j) => j.status !== "completed") ?? jobs.at(-1);
  if (!target) return null;
  const before = await shop.summary(target.id);
  const { bill, cost } = fix;
  const name = before.customer ?? "?";
  if (bill?.mode === "ask") {
    if (target.status === "completed") return null; // an old finished job: a figure alone is a new visit
    const v = grouped(bill.value);
    const choice = (title: string, says: string[], sentence: string): Choice => ({
      title,
      subtitle: `${name} · job #${before.number} · ₹${grouped(before.total)}`,
      text: sentence,
      job_id: target.id,
      job: before,
      says,
    });
    return {
      ...question(
        {
          en: `Set the bill to ₹${v}, or add ₹${v} to it?`,
          hi: `बिल ${v} करें या ${v} और जोड़ें?`,
          kn: `Bill ${v} karein ya ${v} aur jodein?`,
          bn: `Bill ${v} karein ya ${v} aur jodein?`,
          ta: `Bill ${v} karein ya ${v} aur jodein?`,
        },
        [
          choice(`Bill ₹${v} karein`, SAYS_SET, `bill ${bill.value} kar do`),
          choice(`₹${v} aur jodein`, SAYS_ADD, `${bill.value} aur jod do`),
        ],
      ),
      change: null,
    };
  }
  const amount = bill ? (bill.mode === "add" ? before.total + bill.value : bill.value) : null;
  const parts = cost ? (cost.mode === "add" ? before.cost + cost.value : cost.value) : null;
  const out = await correctToday(target.id, { amount, cost: parts }, u, req, shop, now, true);
  if (out.card.kind !== "saved" || target.status !== "completed") return out;
  const was = [
    amount !== null && {
      en: `bill ₹${grouped(before.total)} to ₹${grouped(amount)}`,
      hi: `बिल ₹${grouped(before.total)} से ₹${grouped(amount)}`,
    },
    parts !== null && {
      en: `parts cost ₹${grouped(before.cost)} to ₹${grouped(parts)}`,
      hi: `पार्ट्स खर्च ₹${grouped(before.cost)} से ₹${grouped(parts)}`,
    },
  ].filter((x): x is { en: string; hi: string } => !!x);
  return {
    ...out,
    reply: oldJobLine(name, before.customer_hi ?? name, before.number, {
      en: `${was.map((x) => x.en).join(", ")} done`,
      hi: `${was.map((x) => x.hi).join(", ")} किया`,
    }),
  };
}

/** "Rane ji ka wiring ka saman 4000 ka aaya": a parts cost with a work word but no done verb is a cost sentence, so the
 * work word is left out when the words are read. */
function withoutWorkFragment(text: string, u: Understood): string {
  const f = u.fields;
  const work = f.work_done ?? "";
  const words = work
    .split(/\s+/)
    .filter((x) => /^[\p{L}\p{M}]+$/u.test(x) && !/^(?:ka|ke|ki)$/i.test(x));
  if (
    f.parts_cost === null ||
    f.amount !== null ||
    words.length === 0 ||
    work.split(/\s+/).length > 2
  )
    return text;
  if (DONE_VERB.test(work)) return text;
  return text.replace(new RegExp(`(?<![\\p{L}])(?:${words.join("|")})(?![\\p{L}])`, "giu"), "");
}
const DONE_VERB =
  /laga|kiya|kiye|badl|theek|thik|fix|replac|install|chang|repair|fit|ठीक|लगा|बदल|किया|किये/iu;

/** A named solo customer's money sentence (see applyNamedMoney): done, or the sentence (a payment made plain) to go on with. */
export async function namedMoney(
  u: Understood,
  found: Found,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<{ done: Outcome & { change: LastChange | null } } | { u: Understood }> {
  if (
    found.kind !== "customer" ||
    found.customer_id === null ||
    req.role === "technician" ||
    !FEATURES.includes("money") ||
    SEPARATE_JOB.test(req.transcript ?? "") ||
    NEW_WORK.test(req.transcript ?? "") ||
    (await shop.todayJobOf(found.customer_id))
  )
    return { u };
  const e = (await shop.entries()).find((x) => x.ref === `c${found.customer_id}`);
  const fix = readMoneyFix(withoutWorkFragment(req.transcript ?? "", u), [
    u.target.customer_said,
    e?.customer ?? null,
    e?.customer_spoken ?? null,
    ...(e?.customer_aliases ?? []),
  ]);
  if (fix?.kind === "pay" && !isPaymentNote(u) && !isPayOnly(u)) {
    // said with words the parser read as work ("payment aa gaya"): money received, nothing else
    const f = u.fields;
    return {
      u: {
        ...u,
        fields: { ...f, payment: "received", work_done: null, diagnosis: null, needs: null },
      },
    };
  }
  if (fix?.kind === "fix") {
    const done = await applyNamedMoney(fix, found.customer_id, req, shop, now, u);
    if (done) return { done };
  }
  return { u };
}

/** A correction of the job just changed that also says its parts cost ("nahi 300 liye, 400 parts ke the", "parts 400
 * the"): the amount and the cost are set together, one undo. Null: nothing like that was said. */
export async function applyLastFix(
  jobId: number,
  text: string,
  u: Understood,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<(Outcome & { change: LastChange | null }) | null> {
  const fix = readMoneyFix(text, [u.target.customer_said]);
  if (fix?.kind !== "fix" || !fix.cost || (fix.bill && fix.bill.mode !== "set")) return null;
  const cost =
    fix.cost.mode === "add" ? (await shop.summary(jobId)).cost + fix.cost.value : fix.cost.value;
  const amount =
    fix.bill?.value ?? (u.correct?.field === "amount" ? Number(u.correct.value) : null);
  return correctToday(jobId, { amount, cost }, u, req, shop, now);
}

/** Repeat: the vehicle (else the customer) has earlier live jobs, all completed (design 5.4). */
const LABOUR = /(?<![\p{L}])(?:labou?r|ma[zj]d(?:oo|u)ri)(?![\p{L}])|लेबर|मज़दूरी|मजदूरी/iu;
/** The sentence with the name said replaced by the name meant ("Shalma ji ke yahan" to "Sharma ji ke yahan"). */
function withName(text: string, said: string, meant: string): string {
  const at = text.toLowerCase().indexOf(said.toLowerCase());
  return at < 0 ? text : `${text.slice(0, at)}${meant}${text.slice(at + said.length)}`;
}
/** The bill said beside a discount ("fan 500 me 100 discount"): the biggest other figure; null when it only restates
 * the old bill ("bill 1000 tha, 100 kam kiye"). */
function billWithDiscount(text: string, discount: number): number | null {
  const plain = moneyWords(devaEnglish(text));
  if (/(?<![\p{L}])(?:tha|thi|banta|banti)(?![\p{L}])|था|थी|बनता/iu.test(plain)) return null;
  const figures = (plain.match(/\d[\d,]*/g) ?? []).map((x) => Number(x.replace(/,/g, "")));
  const at = figures.indexOf(discount);
  if (at >= 0) figures.splice(at, 1);
  const bill = Math.max(0, ...figures);
  return bill > discount ? bill : null;
}
/** "phir se", "dobara", "again": the speaker means a second payment of the same amount. */
const AGAIN =
  /\b(phir se|fir se|dobara|again|ek aur|aur (de )?(diye|diya|mile|mila)|another|more)\b|फिर से|दोबारा|और (दे )?(दिए|दिया|मिले|मिला)/i;

/** The jobs with money due of the entry or customer a payment was said for, oldest first. */
async function unpaidOf(found: Found, shop: ShopDb): Promise<{ id: number; due: number }[]> {
  if (found.kind === "customer" && found.customer_id !== null)
    return shop.pendingJobsOf("customer", found.customer_id);
  if (found.kind === "no_active") {
    const id = Number(found.ref.slice(1));
    if (Number.isInteger(id))
      return shop.pendingJobsOf(found.ref[0] === "v" ? "machine" : "customer", id);
  }
  return [];
}

async function repeatFor(p: Place, shop: ShopDb): Promise<boolean> {
  const target =
    p.machineId !== null
      ? { machineId: p.machineId }
      : p.customerId !== null
        ? { customerId: p.customerId }
        : null;
  if (!target) return false;
  const jobs = await shop.historyJobs(target);
  return jobs.length > 0 && jobs.every((j) => j.status === "completed");
}

const DUE_DAYS: Record<string, number> = { today: 0, tomorrow: 1, day_after: 2 };
/** today, tomorrow, day_after or a real YYYY-MM-DD, in India time; anything else is no due day. */
export function dueDate(due: string | null, now: Date): string | null {
  if (due === null) return null;
  const n = DUE_DAYS[due];
  if (n !== undefined) return addDays(istDay(now), n);
  const d = new Date(`${due}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(due) &&
    !Number.isNaN(d.getTime()) &&
    d.toISOString().startsWith(due)
    ? due
    : null;
}

/** A new job opens with no update, so an amount or work said with it is not saved: the reply says so, and the heard
 * spans in the response must not be read as saved. */
function unsaved(line: Line, u: Understood): Line {
  const f = u.fields;
  if (f.amount === null && !f.work_done && !u.items) return line;
  const what = f.amount !== null ? `₹${grouped(f.amount)}` : "";
  return {
    hi: `${line.hi} ${what ? `${what} अभी सेव नहीं हुए` : "काम अभी सेव नहीं हुआ"}: जॉब खोलकर फिर बोलिए।`,
    en: `${line.en} ${what ? `${what} is not saved yet` : "The work is not saved yet"}: open the job and say it again.`,
    ...(line.kn && line.bn && line.ta
      ? {
          kn: `${line.kn} ${what ? `${what} ಇನ್ನೂ ಸೇವ್ ಆಗಿಲ್ಲ` : "ಕೆಲಸ ಇನ್ನೂ ಸೇವ್ ಆಗಿಲ್ಲ"}: job ತೆರೆದು ಮತ್ತೆ ಹೇಳಿ.`,
          bn: `${line.bn} ${what ? `${what} এখনো সেভ হয়নি` : "কাজ এখনো সেভ হয়নি"}: job খুলে আবার বলুন।`,
          ta: `${line.ta} ${what ? `${what} இன்னும் சேவ் ஆகவில்லை` : "வேலை இன்னும் சேவ் ஆகவில்லை"}: job-ஐ திறந்து மீண்டும் சொல்லுங்கள்.`,
        }
      : {}),
  };
}

/** new_job (P1 item 1, design 5.4). Opens a job card with no update, so the job stays `new`. */
export async function applyNewJob(
  u: Understood,
  found: Found,
  req: Req,
  shop: ShopDb,
  now: Date,
  opts: { create: boolean },
): Promise<Outcome & { change: LastChange | null }> {
  const f = u.fields;
  if (found.kind === "several") {
    const jobs = await severalJobs(shop, found.job_ids.slice(0, 3));
    if (jobs.length === 0) return { ...errorCard(reply.r29(), true), change: null };
    return {
      ...question(
        reply.r28(),
        jobs.map((j) => pickJob(j, req.transcript)),
      ),
      change: null,
    };
  }
  if (found.kind === "job") {
    const facts = await shop.jobFacts(found.job_id);
    // "Usi mein jodoon?" answered yes, or a job picked: the complaint goes on it as a finding.
    if (facts && found.chosen_by === "choice") {
      if (!f.complaint) return { ...errorCard(reply.r19()), change: null };
      const add = emptyUnderstood("update_job");
      add.fields.diagnosis = f.complaint;
      const t = u.translations ?? {};
      add.translations = {
        ...(t.transcript && { transcript: t.transcript }),
        ...(t.complaint && { diagnosis: t.complaint }),
      };
      return applyUpdate(add, found, req, [], shop, now);
    }
    if (facts && facts.status !== "completed" && !opts.create) {
      const j = await shop.summary(found.job_id);
      const line = reply.r27({
        customer: facts.customer,
        customerSpoken: facts.customer_spoken,
        vehicle: facts.vehicle,
        vehicleSpoken: facts.vehicle_spoken,
      });
      return {
        ...question(line, [
          pickJob(j, req.transcript),
          makeNew([facts.customer, facts.vehicle], req.transcript),
        ]),
        change: null,
      };
    }
  }
  const place = await placeFor(found, u, shop);
  if (!place) return { ...errorCard(reply.r29(), true), change: null };

  const member = await memberOf(shop, f.assignee_said, req);
  const due = dueDate(f.due, now);
  const job = await shop.insertJob({
    visitTime: u.visit_time ?? null,
    customerId: place.customerId,
    machineId: place.machineId,
    complaint: f.complaint,
    complaintT: u.translations?.complaint ?? null,
    assignedTo: member?.id ?? null,
    createdBy: req.userId,
    at: now,
    due,
    isRepeat: await repeatFor(place, shop),
  });
  const summary = await shop.summary(job.id);
  const facts = await shop.jobFacts(job.id);
  const changes: { field: string; value: string | number }[] = [];
  if (f.complaint) changes.push({ field: "complaint", value: f.complaint });
  if (member) changes.push({ field: "assignee", value: member.name });
  if (due) changes.push({ field: "due", value: due });
  return {
    reply: unsaved(
      reply.r24(job.number, facts?.customer ?? null, facts?.customer_spoken ?? null),
      u,
    ),
    card: {
      kind: "saved",
      is_new: true,
      job: summary,
      changes,
      line: lineOf(f.complaint, u.translations?.complaint),
      can_undo: true,
      note: null,
      old_amount: null,
    },
    // No update: the undo removes the job, and is refused once anyone has added to it (update id 0).
    change: {
      kind: "naya job",
      job_ids: [job.id],
      update_id: 0,
      at: now.toISOString(),
      made_job: true,
    },
  };
}

async function severalJobs(shop: ShopDb, ids: number[]): Promise<JobSummary[]> {
  return Promise.all(ids.map((id) => shop.summary(id)));
}

/** `asks`: P1 item 1 is on, so a shop asks questions 25, 26 and 28 where P0 says the sentence again.
 * `page`: the job page the sentence was said on, when there is one. */
export type ApplyOpts = { asks: boolean; create: boolean; page?: number | null };

/** The old job a solo customer's payment, or parts cost said alone, belongs to (design 5.4): the open page's job
 * when the sentence names nobody else; else the customer's newest job not yet paid (pending, or never said), and for
 * a cost alone the newest completed one. Null: none, so the sentence starts a job of its own. */
async function soloOldJob(
  found: Extract<Found, { kind: "customer" }>,
  costOnly: boolean,
  page: number | null,
  shop: ShopDb,
): Promise<number | null> {
  if (page !== null && found.new_name === null) {
    const facts = await shop.jobFacts(page);
    if (facts && facts.customer_id === found.customer_id) return page;
  }
  if (found.customer_id === null) return null;
  return shop.newestJobOf(`c${found.customer_id}`, costOnly ? "completed" : "pending");
}

export async function applyUpdate(
  u: Understood,
  found: Found,
  req: LangReq,
  notes: Note[],
  shop: ShopDb,
  now: Date,
  opts: ApplyOpts = { asks: false, create: false },
): Promise<Outcome & { change: LastChange | null }> {
  const solo = (await shop.shop()).kind === "solo";
  const asks = opts.asks && !solo;
  // An open job page: the sentence is for that job, even in a solo shop (which finds a customer, not a job), unless
  // it says a new job. Another customer's name is refused before this (namesAnother).
  if (
    opts.page != null &&
    !opts.create &&
    found.kind === "customer" &&
    found.new_name === null &&
    !SEPARATE_JOB.test(req.transcript ?? "") &&
    !NEW_JOB_INDIC.test(req.transcript ?? "")
  ) {
    const page = await shop.jobFacts(opts.page);
    if (page && page.customer_id === found.customer_id)
      found = { kind: "job", job_id: page.id, chosen_by: "page" };
  }
  // An in-context incremental payment belongs to the open job even when recognition includes the customer's name in
  // an unusual order (for example "Rathi ji ne bache 1500 bhi de diye MCB ke"). Never let that payment become a new
  // bill/customer merely because name resolution was inconclusive.
  // Only when no other name is said: a name that fits another customer, several jobs or nobody is not the open job's.
  if (opts.page != null && !opts.create && u.paid_now !== undefined && found.kind !== "job") {
    if (u.target.named)
      return {
        ...errorCard(reply.otherJobOnPage((await shop.jobFacts(opts.page))?.number ?? opts.page)),
        change: null,
      };
    found = { kind: "job", job_id: opts.page, chosen_by: "page" };
  }
  // A lone "baaki 1200" for a solo customer who already owes: a note on that debt, never a second bill
  // ("baaki 5500 mil gaya" is money received, not a note)
  if (
    solo &&
    u.due_only &&
    u.paid_now === undefined &&
    found.kind === "customer" &&
    FEATURES.includes("money")
  ) {
    const owed = await unpaidOf(found, shop);
    const newest = owed.at(-1);
    if (newest) {
      const job = await shop.summary(newest.id);
      return {
        reply: reply.dueNoted(job.customer ?? "?", job.customer_hi, job.number, job.due_amount),
        card: {
          kind: "answer",
          about: null,
          list: [
            {
              title: jobTitle(job),
              subtitle: jobSubtitle(job),
              amount: null,
              payment: null,
              job_id: job.id,
              job,
            },
          ],
        },
        change: null,
      };
    }
  }
  // A named customer with a job already, and no job of today: a bare money sentence (no new work said) is that job's
  // bill or parts cost, set or added, or a payment on it, or asked about; never a second job (moneyFix.ts).
  if (solo && !opts.create && opts.page == null) {
    const named = await namedMoney(u, found, req, shop, now);
    if ("done" in named) return named.done;
    u = named.u;
  }
  // A loss said ("500 ka nuksan") is a cost of the bill plus the loss; the bill said here, else the job's own below.
  if (u.loss !== undefined && u.fields.parts_cost === null)
    u = { ...u, fields: { ...u.fields, parts_cost: (u.fields.amount ?? 0) + u.loss } };
  // "fan 500 me 100 discount": a discount said with its own bill is a new bill of the rest, never a cut on an old job
  const own = u.discount === undefined ? null : billWithDiscount(req.transcript ?? "", u.discount);
  if (own !== null && u.discount !== undefined && req.role !== "technician")
    u = {
      ...u,
      discount: undefined,
      fields: { ...u.fields, amount: own - u.discount, amount_kind: "total", payment: null },
    };
  // A bill with an advance ("12000, 6000 advance mila"): the work is still going on
  if (
    u.paid_now !== undefined &&
    u.fields.amount !== null &&
    u.fields.status === null &&
    found.kind === "customer" &&
    /advance|एडवांस/i.test(req.transcript ?? "")
  )
    u = { ...u, fields: { ...u.fields, status: "in_progress" } };
  // Labour or parts said with the money received is a job of its own ("labour 500, parts 300, received 1000"), not a
  // payment on an old pending job.
  // "MCB 150 ki padi, mere labour ke 100 hue": the 150 is in the bill (a line of it) and is also what the part cost
  // the speaker. The bill stays as it was read; the cost is added, so the job shows its parts and its profit.
  if (u.fields.parts_cost === null && !u.cost_items?.length && req.role !== "technician") {
    const paid = padiCost(req.transcript ?? "");
    if (paid !== null && u.fields.amount !== null && paid < u.fields.amount)
      u.fields.parts_cost = paid;
  }
  let paymentNote =
    isPaymentNote(u) && u.fields.parts_cost === null && !LABOUR.test(req.transcript ?? "");
  const costOnly = isCostOnly(u);
  // A payment for an old job (design 5.4, P1 item 5): a shop's entry with no active job takes its newest completed
  // job and never asks question 25; a solo customer's newest job with payment pending. Else the usual rules.
  // A parts cost said alone goes the same way, to a solo customer's newest completed job. Money received with no
  // amount ("paise mil gaye") finds its old job the same way and is then a payment note for that job's total.
  const payOnly = isPayOnly(u);
  // "100 kam kiye" for a solo customer or an entry with no open job lowers that customer's newest bill, like a cost
  const discounted = u.discount !== undefined;
  if ((paymentNote || payOnly || costOnly || discounted) && FEATURES.includes("money")) {
    const old =
      found.kind === "no_active"
        ? await shop.newestJobOf(found.ref, "completed")
        : solo && found.kind === "customer"
          ? await soloOldJob(found, costOnly || discounted, opts.page ?? null, shop)
          : null;
    if (old !== null) {
      // Money for a customer with several unpaid jobs: the one whose due is exactly that amount, else the speaker
      // is asked which (never the newest by guess, and never split across jobs).
      let several: number[] | null = null;
      if (paymentNote || payOnly) {
        const ids = await unpaidOf(found, shop);
        // one unpaid job: the payment is for it, not for the newest job (which may be paid already)
        if (ids.length === 1)
          found = { kind: "job", job_id: ids[0]?.id as number, chosen_by: "named" };
        if (ids.length >= 2) {
          const said = u.fields.amount;
          const exact = said === null ? [] : ids.filter((j) => j.due === said);
          if (exact.length === 1)
            found = { kind: "job", job_id: exact[0]?.id as number, chosen_by: "named" };
          else several = ids.slice(-3).map((j) => j.id);
        }
      }
      if (several) found = { kind: "several", job_ids: several };
      else if (found.kind !== "job") found = { kind: "job", job_id: old, chosen_by: "named" };
      if (payOnly && found.kind === "job") {
        const total = (await shop.summary(found.job_id)).total;
        // A parsed `paid_now` is an incremental payment; do not convert it into the old "paise mil gaye"
        // settle-the-whole-job shortcut.
        if (u.paid_now === undefined && total > 0)
          u = { ...u, fields: { ...u.fields, amount: total } };
        paymentNote = u.paid_now === undefined && u.fields.amount !== null;
      }
    }
  }
  // "Make it a new job" was tapped on a question whose jobs were only similar: the person decided, so the
  // customer said is a new one and this update starts their job.
  if (opts.create && found.kind === "several" && u.target.customer_said)
    found = solo
      ? { kind: "customer", customer_id: null, new_name: u.target.customer_said }
      : { kind: "none_fit" };
  if (found.kind === "several") {
    const jobs = await severalJobs(shop, found.job_ids);
    if ((asks || (solo && u.target.customer_said)) && jobs.length > 0) {
      // Similar is not the same: a named customer can always be a new one, so a New job choice goes with them,
      // and the person (not a timer) decides.
      const said = u.target.customer_said;
      return {
        ...question(reply.r28(), [
          ...jobs.slice(0, 3).map((j) => pickJob(j, req.transcript)),
          ...(said ? [makeNew([said, u.target.vehicle_said], req.transcript)] : []),
        ]),
        change: null,
      };
    }
    return { ...severalOutcome(jobs), change: null };
  }
  // A solo name the shop does not have, but one or two it has sound like it ("Rana" for Rane ji): asked, never made a
  // new customer by a slip of the speech engine. "New job" in the answer is the person's own word for a new one.
  const heard = req.source === "voice" || req.source === "device_speech";
  if (
    solo &&
    heard &&
    found.kind === "customer" &&
    found.customer_id === null &&
    found.new_name &&
    !opts.create &&
    opts.page == null
  ) {
    const entries = await shop.entries();
    const near = nearNames(
      found.new_name,
      entries.map((e) => e.customer ?? ""),
    );
    const jobs: JobSummary[] = [];
    const names: string[] = [];
    const heardName = found.new_name;
    for (const name of near) {
      const entry = entries.find((e) => e.customer === name);
      const newest =
        entry && (await shop.historyJobs({ customerId: Number(entry.ref.slice(1)) })).at(-1);
      if (newest) {
        jobs.push(await shop.summary(newest.id));
        names.push(name);
      }
    }
    if (jobs.length > 0)
      return {
        ...question(reply.didYouMean(names[0] as string, names[1] ?? null), [
          // a yes saves what was said as a new job for the name meant, never on that customer's old job
          ...jobs.map((j, i) => {
            const text = withName(req.transcript ?? "", heardName, names[i] as string);
            return text === req.transcript
              ? pickJob(j, req.transcript)
              : { title: names[i] as string, subtitle: "New job", text, create: true as const };
          }),
          makeNew([found.new_name], req.transcript),
        ]),
        change: null,
      };
  }
  // "Naya job banaoon?" answered by a tap: the job is made with this update.
  let place: Place | null = null;
  if (found.kind === "no_active" || found.kind === "none_fit") {
    if (opts.create && !solo) place = await placeFor(found, u, shop);
    if (!place && asks && found.kind === "no_active") {
      const noActiveRef = found.ref;
      const e = (await shop.entries()).find((x) => x.ref === noActiveRef);
      const line = reply.r25({
        customer: e?.customer ?? null,
        customerSpoken: e?.customer_spoken,
        vehicle: e?.vehicle ?? null,
        vehicleSpoken: e?.vehicle_spoken,
      });
      return {
        ...question(line, [makeNew([e?.customer ?? null, e?.vehicle ?? null], req.transcript)]),
        change: null,
      };
    }
    const said = u.target.customer_said;
    if (!place && asks && said) {
      const line = reply.r26(said, u.target.vehicle_said);
      return {
        ...question(line, [makeNew([said, u.target.vehicle_said], req.transcript)]),
        change: null,
      };
    }
    if (!place) return { ...errorCard(reply.r13(), true), change: null };
  }
  if (found.kind === "none_named") {
    const recent = asks ? (await shop.listJobs()).slice(0, 3) : [];
    if (recent.length > 0)
      return {
        ...question(
          reply.r28(),
          recent.map((j) => pickJob(j, req.transcript)),
        ),
        change: null,
      };
    return { ...errorCard(reply.r14(), true), change: null };
  }

  // A solo customer who has a job of today (made or finished on this India day) gets this sentence on that job, never
  // a second job for the same visit. A confirmed one is the manager's: a new job is made and the reply says so. A
  // job page, a tapped New job and "alag job" keep the one-sentence-one-job rule.
  let reused: { open: boolean } | null = null;
  let confirmedNumber: number | null = null;
  if (
    solo &&
    found.kind === "customer" &&
    found.customer_id !== null &&
    !opts.create &&
    opts.page == null &&
    !SEPARATE_JOB.test(req.transcript ?? "")
  ) {
    const today = await shop.todayJobOf(found.customer_id);
    const facts = today && (await shop.jobFacts(today.id));
    if (today && facts && !today.confirmed) {
      found = { kind: "job", job_id: today.id, chosen_by: "named" };
      reused = { open: facts.status !== "completed" };
      // "Sharma ji ka 1500 nahi 1600 hai", "amount 1600, parts 300": today's amount said again is set, not added
      const fix = sameDayFix(req.transcript ?? "", u);
      // a job of an advance only has no bill yet: the bill said now is its first, not a fix
      if (fix && (await shop.hasPricedUpdate(today.id)))
        return correctToday(today.id, fix, u, req, shop, now);
    } else if (facts) confirmedNumber = facts.number;
    else {
      // Policy: a customer whose job is still open from an earlier day gets this sentence on that job, never a new job.
      // Several open jobs are asked about. Completed jobs do not count: they leave a new sentence a new job.
      const open = (await shop.activeJobsOf(`c${found.customer_id}`)).filter(
        (j) => j.status !== "completed",
      );
      if (open.length === 1 && !NEW_WORK.test(req.transcript ?? ""))
        found = { kind: "job", job_id: (open[0] as { id: number }).id, chosen_by: "named" };
      else if (open.length > 1 && !NEW_WORK.test(req.transcript ?? "")) {
        const said = u.target.customer_said;
        const jobs = await severalJobs(
          shop,
          open.map((j) => j.id),
        );
        return {
          ...question(reply.r28(), [
            ...jobs.slice(0, 3).map((j) => pickJob(j, req.transcript)),
            ...(said ? [makeNew([said, u.target.vehicle_said], req.transcript)] : []),
          ]),
          change: null,
        };
      }
    }
  }

  // Money that restates or lowers the bill is saved as the bill itself, so it never adds up: "100 kam kiye" is the
  // total less 100; the same amount as the total, said at hand-over with completed, is that total again.
  if (found.kind === "job" && !paymentNote) {
    const total = (await shop.summary(found.job_id)).total;
    if (u.discount !== undefined) {
      // a technician does not lower a bill; a discount of the whole bill is not a bill (amount must stay above 0)
      if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
      if (total <= 0 || u.discount >= total) return { ...errorCard(reply.r19()), change: null };
      u = {
        ...u,
        fields: { ...u.fields, amount: total - u.discount, amount_kind: "total", payment: null },
      };
    } else if (
      u.fields.amount !== null &&
      (u.fields.amount_kind ?? "charged") === "charged" &&
      u.fields.status === "completed" &&
      total > 0 &&
      u.fields.amount === total &&
      !u.fields.work_done // "doosra tyre bhi badla, 1500" is new work of 1500, not the bill said again
    )
      u = { ...u, fields: { ...u.fields, amount_kind: "total" } };
  }
  let f = u.fields;
  const kind = f.amount === null ? null : paymentNote ? "payment" : (f.amount_kind ?? "charged");

  // Anyone may still add a payment note to a confirmed job; one that also says a status is a change like any other.
  const noteOnly = paymentNote && f.status === null;
  if (found.kind === "job" && isLocked(await shop.jobFacts(found.job_id), req)) {
    // a payment note on a confirmed job may not set a bill that was never said
    if (!noteOnly || (await shop.summary(found.job_id)).total <= 0) return closed();
  }

  // The same payment said twice in two minutes (a repeated sentence, a double tap) is asked about, not added twice. A
  // customer who pays again finds no unpaid job and would otherwise start a new one with it.
  const paidFor =
    found.kind === "job"
      ? (["job", found.job_id] as const)
      : found.kind === "customer" && found.customer_id !== null
        ? (["customer", found.customer_id] as const)
        : null;
  if (
    paidFor &&
    paymentNote &&
    f.amount !== null &&
    (req.transcript ?? "") !== "" && // a tap on मिले says nothing, and is once-only by its client id
    !AGAIN.test(req.transcript ?? "")
  ) {
    const since = new Date(now.getTime() - 2 * 60_000).toISOString();
    if (await shop.recentPayment(paidFor[0], paidFor[1], f.amount, since))
      return { ...errorCard(reply.samePayment(f.amount)), change: null };
  }

  // A solo customer who paid an advance with no bill has a job of money notes only. The bill said next belongs to
  // that job, or the advance would sit on one job and the bill on another with the whole amount still due.
  if (solo && found.kind === "customer" && found.customer_id !== null && f.amount !== null) {
    const newest = (await shop.historyJobs({ customerId: found.customer_id })).at(-1);
    if (
      newest &&
      newest.updates.length > 0 &&
      newest.updates.every(
        (x) => x.amount_kind === "payment" && !x.work_done && !x.diagnosis && !x.needs,
      )
    )
      found = { kind: "job", job_id: newest.id, chosen_by: "named" };
  }

  // Default paid (12 Dec 2026): an income amount said with no pending cue is billed and received. Only an explicit
  // pending cue (payment "pending"), or a split with money still due (paid_now), leaves money owing. A bill said after
  // an advance alone (money received, no bill yet) is the exception: the advance is what was paid.
  if (
    f.amount !== null &&
    f.payment === null &&
    u.paid_now === undefined &&
    u.discount === undefined &&
    req.role !== "technician" && // a technician never marks money received
    ["charged", "total"].includes(f.amount_kind ?? "charged") &&
    !(
      found.kind === "job" &&
      (await shop.summary(found.job_id)).paid > 0 &&
      !(await shop.hasPricedUpdate(found.job_id))
    )
  ) {
    u = { ...u, fields: { ...f, payment: "received" } };
    f = u.fields;
  }

  // A cost said again for the same part ("seats ke 5000 lagenge" after "seat cover ... 2000 lagega") changes the
  // speaker's own request that the manager has not answered. With "bhi", a new word or two that fit, it is a new one.
  // The estimate is the rules' reading; a model may have put the words under work, so no need is asked of them.
  if (!solo && found.kind === "job" && kind === "estimate" && f.amount !== null) {
    const waiting = (await shop.liveUpdates(found.job_id)).filter(
      (x) => x.user_id === req.userId && x.decision === "pending",
    );
    const hit = costAgain(
      req.transcript ?? "",
      f.amount,
      waiting.map((x) => ({ id: x.id, text: allText(x) })),
    );
    const request = waiting.find((x) => x.id === hit?.id);
    const facts = await shop.jobFacts(found.job_id);
    if (hit && request && facts && f.status === null && f.parts_cost === null) {
      const old = request.amount ?? 0;
      const amount = hit.adds ? old + f.amount : f.amount;
      if (amount === old) return { ...errorCard(reply.r32()), change: null };
      const { logId } = await shop.setField(
        "update",
        request.id,
        "amount",
        amount,
        req.userId,
        now,
      );
      const out = await changed(
        shop,
        facts,
        "amount",
        String(old),
        String(amount),
        [logId],
        now,
        true,
      );
      const job = namedJob(facts);
      const need = lineOf(request.needs, request.translations.needs);
      return {
        ...out,
        reply: {
          en: `${job.en}: earlier cost request${quoted(need?.en)} changed. No new request added.`,
          hi: `${job.hi}: पहले वाला खर्चा${quoted(need?.hi)} बदल दिया। नया खर्चा नहीं जोड़ा।`,
          kn: `${job.en}: ಹಿಂದಿನ ಖರ್ಚಿನ ಕೋರಿಕೆ ಬದಲಾಯಿತು. ಹೊಸದು ಸೇರಿಸಿಲ್ಲ.`,
          bn: `${job.en}: আগের খরচের অনুরোধ বদলানো হয়েছে। নতুন কিছু যোগ হয়নি।`,
          ta: `${job.en}: முந்தைய செலவு கோரிக்கை மாற்றப்பட்டது. புதியது சேர்க்கப்படவில்லை.`,
        },
      };
    }
  }

  let jobId: number;
  let madeJob = false;
  let chosenBy: "named" | "page" | "recent" | "choice" | null = null;
  if (found.kind === "job") {
    jobId = found.job_id;
    chosenBy = found.chosen_by;
  } else if (place) {
    // A job made by `create: true` from an update: no complaint, with the speaker, Repeat by the usual rule.
    jobId = (
      await shop.insertJob({
        customerId: place.customerId,
        machineId: place.machineId,
        complaint: null,
        assignedTo: req.userId,
        createdBy: req.userId,
        at: now,
        isRepeat: await repeatFor(place, shop),
      })
    ).id;
    madeJob = true;
    chosenBy = "choice";
  } else {
    if (found.kind !== "customer") throw new Error(`no job for ${found.kind}`); // answered above
    // A spoken job needs a customer that exists or one said clearly: a name the engine garbled, or none, is asked for first.
    if (
      (req.source === "voice" || req.source === "device_speech") &&
      found.customer_id === null &&
      !found.new_name
    )
      return { ...errorCard(reply.whoFor(), true), change: null };
    // The solo rule: always a new job with one update, under the customer when one is named.
    let customerId = found.customer_id;
    if (customerId === null && found.new_name) {
      customerId = await insertNamed(shop, found.new_name, u.target.place_said);
    }
    jobId = (
      await shop.insertJob({
        customerId,
        machineId: null,
        complaint: null,
        assignedTo: null,
        createdBy: req.userId,
        at: now,
      })
    ).id;
    madeJob = true;
    chosenBy = customerId !== null ? "named" : null;
  }

  // A remaining payment above what is still due on a billed job is asked about, never added: the bill is not raised by a
  // slipped zero ("bache 15000" for 1,500). A job with no bill row has no bill to pass (its total follows the money).
  if (!madeJob && u.paid_now !== undefined && f.amount === null) {
    const j = await shop.summary(jobId);
    if (u.paid_now > j.due_amount && (await shop.billNotes(jobId)).length > 0)
      return { ...raiseBill(j.paid + u.paid_now, j.total, jobId), change: null };
  }
  // a loss on a job whose bill was said before: the cost is that bill plus the loss
  if (u.loss !== undefined && f.amount === null && !madeJob)
    f.parts_cost = (await shop.summary(jobId)).total + u.loss;
  const hadPrice = !madeJob && (await shop.hasPricedUpdate(jobId));
  // money received on a job with no bill is what was charged: the bill follows it, and the reply says so
  const noBillYet = paymentNote && f.amount !== null && (await shop.summary(jobId)).total === 0;
  const status = f.status ?? (solo && (madeJob || reused?.open) ? "completed" : null);
  const row = {
    jobId,
    userId: req.userId,
    transcript: req.transcript,
    chosenBy,
    source: req.source,
    at: now,
    lang: req.lang ?? null,
  };
  // A parts cost is its own `cost` row (design 6.7), saved just before the update so that "changed since" still
  // looks past the update; alone, it is the update.
  const costRow = (
    statusOf: typeof status,
    translations: typeof u.translations,
    transcript = row.transcript,
  ) =>
    shop.insertUpdate({
      ...row,
      transcript,
      diagnosis: null,
      work: null,
      needs: null,
      amount: f.parts_cost,
      kind: "cost",
      payment: null,
      status: statusOf,
      translations,
    });
  // Beside an update the cost row has no sentence of its own (the update holds it): it reads as the seeded cost rows
  // do, "Parts cost 120 rupees", as a payment tap's row reads "₹2400 received", so the job page does not show the
  // sentence twice.
  const costId =
    f.parts_cost !== null && !costOnly
      ? await costRow(
          null,
          {
            transcript: {
              hi: `सामान ${f.parts_cost} का आया`,
              en: `Parts cost ${f.parts_cost.toLocaleString("en-IN")} rupees`,
              kn: `ಪಾರ್ಟ್ಸ್ ಖರ್ಚು ${f.parts_cost.toLocaleString("en-IN")} ರೂಪಾಯಿ`,
              bn: `পার্টসের খরচ ${f.parts_cost.toLocaleString("en-IN")} টাকা`,
              ta: `பார்ட்ஸ் செலவு ${f.parts_cost.toLocaleString("en-IN")} ரூபாய்`,
            },
          },
          "",
        )
      : undefined;
  // "500 liye, 200 baaki" on a job that already has a bill, with no new work: the money is a payment on that bill, not
  // a new charge of 700 on top of it.
  const onBill =
    u.paid_now !== undefined &&
    place === null &&
    !f.work_done &&
    !f.diagnosis &&
    !f.needs &&
    (await shop.summary(jobId)).total > 0;
  // "500 liye, 200 baaki": the 500 received is a payment row of its own, saved before the update like a parts cost.
  const paidId =
    u.paid_now !== undefined && !costOnly
      ? await shop.insertUpdate({
          ...row,
          transcript: "",
          diagnosis: null,
          work: null,
          needs: null,
          amount: u.paid_now,
          kind: "payment",
          payment: "received",
          status: null,
          translations: {
            transcript: {
              hi: `₹${grouped(u.paid_now)} मिले`,
              en: `₹${grouped(u.paid_now)} received`,
              kn: `₹${grouped(u.paid_now)} ಬಂದಿದೆ`,
              bn: `₹${grouped(u.paid_now)} পাওয়া গেছে`,
              ta: `₹${grouped(u.paid_now)} வந்தது`,
            },
          },
        })
      : undefined;
  const updateId = costOnly
    ? await costRow(status, u.translations ?? {})
    : await shop.insertUpdate({
        ...row,
        diagnosis: f.diagnosis,
        work: f.work_done,
        needs: f.needs,
        amount: onBill ? null : f.amount,
        kind: onBill ? null : kind,
        payment: onBill ? null : f.payment,
        status,
        translations: u.translations ?? {},
      });
  if (u.items && u.items.length > 0 && !costOnly) await shop.insertItems(jobId, updateId, u.items);
  // What each thing cost the speaker: the items of the cost row (the update itself when the cost came alone).
  if (u.cost_items && u.cost_items.length > 0 && f.parts_cost !== null) {
    const owner = costOnly ? updateId : costId;
    if (owner !== undefined) await shop.insertItems(jobId, owner, u.cost_items, "cost");
  } else if (f.parts_cost !== null) {
    // One cost with its part named ("MCB 32A 400 ka"): it is a line too, so the job page shows the part and the
    // area rates can compare it. A bare "parts 700" names nothing and stays a plain cost.
    const owner = costOnly ? updateId : costId;
    const part = costName(row.transcript, f.parts_cost);
    if (owner !== undefined && part)
      await shop.insertItems(jobId, owner, [{ description: part, amount: f.parts_cost }], "cost");
  }
  if (u.visit_time && !costOnly) await shop.setVisitTime(jobId, u.visit_time);
  await shop.recompute(jobId);

  const summary = await shop.summary(jobId);
  const facts = await shop.jobFacts(jobId);
  // The reply's {what} takes the Hindi side; the English reply only names the fields.
  const t = u.translations ?? {};
  const hi = (raw: string | null, p: (typeof t)["work_done"]) => lineOf(raw, p)?.hi ?? null;
  const saveFacts = {
    customer: facts?.customer ?? null,
    customerSpoken: facts?.customer_spoken ?? null,
    vehicle: facts?.vehicle ?? null,
    vehicleSpoken: facts?.vehicle_spoken ?? null,
    jobNumber: summary.number,
    newJob: place !== null,
    diagnosis: hi(f.diagnosis, t.diagnosis),
    work: hi(f.work_done, t.work_done),
    needs: hi(f.needs, t.needs),
    amount: onBill ? null : f.amount,
    kind: onBill ? null : kind,
    payment: onBill ? null : f.payment,
    // The implied "completed" of a solo job is not spoken, so it is not read back.
    status: f.status,
    cost: f.parts_cost,
    labour: f.parts_cost !== null && LABOUR_ONLY(req.transcript),
  } as const;
  let line = reused ? reply.rAdd(saveFacts) : solo ? reply.r2(saveFacts) : reply.r1(saveFacts);
  const extra: Line[] = [];
  if (confirmedNumber !== null) extra.push(reply.addedConfirmed(confirmedNumber));
  if (hadPrice && !paymentNote && (kind === "charged" || kind === "total"))
    extra.push(reply.r3(summary.total));
  // A payment note never changes the total (design 6.1): when it names another amount, say the job's total too.
  if (paymentNote && summary.total > 0 && summary.total !== f.amount)
    extra.push(reply.r3(summary.total));
  if (noBillYet && summary.total === f.amount) extra.push(reply.billToo(summary.total));
  // the due is the job's own after this save, never the sentence's arithmetic
  const hasBill =
    u.paid_now !== undefined && f.amount === null && (await shop.billNotes(jobId)).length > 0;
  if (u.paid_now !== undefined && f.amount === null)
    extra.push(
      // no bill row means no bill was said yet (the job's total follows the money received): an advance. Decided from
      // the job, not from the sentence, so a payment of the whole bill is not read back as an advance.
      hasBill
        ? {
            hi: `₹${grouped(u.paid_now)} मिले, ₹${grouped(summary.due_amount)} बाकी।`,
            en: `₹${grouped(u.paid_now)} received, ₹${grouped(summary.due_amount)} due.`,
            kn: `₹${grouped(u.paid_now)} ಬಂದಿದೆ, ₹${grouped(summary.due_amount)} ಬಾಕಿ.`,
            bn: `₹${grouped(u.paid_now)} পাওয়া গেছে, ₹${grouped(summary.due_amount)} বাকি।`,
            ta: `₹${grouped(u.paid_now)} வந்தது, ₹${grouped(summary.due_amount)} பாக்கி.`,
          }
        : {
            hi: `₹${grouped(u.paid_now)} एडवांस मिले। बिल तैयार होने पर बोलिए।`,
            en: `₹${grouped(u.paid_now)} advance received. Say the bill when it is ready.`,
            kn: `₹${grouped(u.paid_now)} advance ಬಂದಿದೆ. bill ಸಿದ್ಧವಾದಾಗ ಹೇಳಿ.`,
            bn: `₹${grouped(u.paid_now)} advance পাওয়া গেছে। bill তৈরি হলে বলুন।`,
            ta: `₹${grouped(u.paid_now)} advance வந்தது. bill தயாரானதும் சொல்லுங்கள்.`,
          },
    );
  if (u.paid_now !== undefined && f.amount !== null)
    extra.push({
      hi: `₹${grouped(u.paid_now)} मिले, ₹${grouped(summary.due_amount)} बाकी।`,
      en: `₹${grouped(u.paid_now)} received, ₹${grouped(summary.due_amount)} due.`,
      kn: `₹${grouped(u.paid_now)} ಬಂದಿದೆ, ₹${grouped(summary.due_amount)} ಬಾಕಿ.`,
      bn: `₹${grouped(u.paid_now)} পাওয়া গেছে, ₹${grouped(summary.due_amount)} বাকি।`,
      ta: `₹${grouped(u.paid_now)} வந்தது, ₹${grouped(summary.due_amount)} பாக்கி.`,
    });
  // Several tasks with their costs: the owner hears each one, the bill and the profit; a technician is told no money.
  if (u.cost_items && u.cost_items.length > 1 && req.role !== "technician")
    // when a cost check will be read with the reply, the charged and profit restatement is left out (said once, in the reply)
    extra.push(
      tasksRead(u.cost_items, costCheck(summary.total, summary.cost) !== null ? null : f.amount),
    );
  if (notes.includes("amount_dropped")) extra.push(reply.r4());
  if (notes.includes("two_amounts") && f.amount !== null) extra.push(reply.r5(f.amount));
  // kn, bn, ta join only when the whole line and every note has them: never half a sentence in one language
  const threeOf = (all: Line[]) =>
    Object.fromEntries(
      (["kn", "bn", "ta"] as const)
        .filter((l) => all.every((e) => e[l] !== undefined))
        .map((l) => [l, all.map((e) => e[l]).join(" ")]),
    );
  const note: Line | null =
    extra.length === 0
      ? null
      : {
          hi: extra.map((e) => e.hi).join(" "),
          en: extra.map((e) => e.en).join(" "),
          ...threeOf(extra),
        };
  if (note) {
    const three = threeOf([line, ...extra]);
    line = { hi: `${line.hi} ${note.hi}`, en: `${line.en} ${note.en}`, ...three };
  }

  const changes: { field: string; value: string | number }[] = [];
  const push = (field: string, value: string | number | null) => {
    if (value !== null) changes.push({ field, value });
  };
  push("diagnosis", f.diagnosis);
  push("work_done", f.work_done);
  push("needs", f.needs);
  push("amount", f.amount);
  push("amount_kind", kind);
  push("payment", f.payment);
  push("status", f.status);

  const card: Card = {
    kind: "saved",
    is_new: madeJob,
    job: summary,
    changes,
    // A payment note has no text of its own: the box shows the job's work (H6).
    line: paymentNote ? summary.work : whatLine({ ...f, translations: t }),
    can_undo: true,
    note,
    old_amount: null,
    ...(f.parts_cost !== null && { parts_cost: f.parts_cost }),
  };
  return {
    card,
    reply: line,
    change: {
      kind: place !== null ? "naya job" : "update",
      job_ids: [jobId],
      update_id: updateId,
      at: now.toISOString(),
      made_job: madeJob,
      ...(costId !== undefined && { cost_id: costId }),
      ...(paidId !== undefined && { paid_id: paidId }),
    },
  };
}

// ---------------------------------------------------------------- history (design 6.5)

/** `{work}` of a job, in Hindi: its work_done lines, the last two when more; else its finding; else its complaint. */
function workOf(j: HistoryJob): string | null {
  const works = j.updates
    .filter((x) => x.work_done)
    .map((x) => lineOf(x.work_done, x.translations.work_done)?.hi);
  if (works.length > 0) return works.slice(-2).join(", ");
  const finding = [...j.updates].reverse().find((x) => x.diagnosis);
  if (finding) return lineOf(finding.diagnosis, finding.translations.diagnosis)?.hi ?? null;
  return lineOf(j.complaint, j.complaint_t)?.hi ?? null;
}

function historyRows(jobs: HistoryJob[]): Extract<Card, { kind: "answer" }>["list"] {
  const rows = jobs.flatMap((j) =>
    j.updates.map((x) => ({
      id: x.id,
      title: [x.work_done ?? x.diagnosis, x.needs].filter(Boolean).join(", ") || x.transcript,
      subtitle: `${x.author} · ${dateLabel(x.at)}`,
      amount: x.amount,
      payment: x.payment,
      job_id: j.id as number | null,
      text: whatLine(x) ?? (lineOf(x.transcript, x.translations.transcript) as Line),
      at: x.at,
      author: x.author,
      author_hi: x.author_hi,
      amount_kind: x.amount_kind,
      status: x.status,
    })),
  );
  return rows.sort((a, b) => b.id - a.id).map(({ id: _id, ...row }) => row);
}

type About = NonNullable<Extract<Card, { kind: "answer" }>["about"]>;

function answer(line: Line, about: About | null, jobs: HistoryJob[]): Outcome {
  return { reply: line, card: { kind: "answer", about, list: historyRows(jobs) } };
}

/** The answer for a customer or vehicle with `jobs` live jobs, none of them the active one. */
function visits(jobs: HistoryJob[], about: About, solo: boolean): Outcome {
  if (jobs.length === 0) return answer(reply.r9(), { ...about, count: 0 }, []);
  const last = jobs[jobs.length - 1] as HistoryJob;
  const line = solo ? reply.r8(jobs.length, workOf(last)) : reply.r7(jobs.length, workOf(last));
  return answer(line, { ...about, count: jobs.length }, jobs);
}

const aboutOf = (f: {
  customer: string | null;
  customer_spoken: string | null;
  vehicle?: string | null;
  vehicle_spoken?: string | null;
  place: string | null;
}): About => ({
  customer: f.customer ?? "",
  customer_hi: f.customer_spoken ?? f.customer ?? "",
  vehicle: f.vehicle ?? null,
  vehicle_hi: f.vehicle ? (f.vehicle_spoken ?? f.vehicle) : null,
  place: f.place,
  count: 0,
  kind: "history",
  total: null,
});

async function refTarget(
  shop: ShopDb,
  ref: string,
): Promise<{ target: { machineId: number } | { customerId: number }; about: About } | null> {
  const id = Number(ref.slice(1));
  const entry = (await shop.entries()).find((e) => e.ref === ref);
  if (!entry || !Number.isInteger(id)) return null;
  return {
    target: ref.startsWith("v") ? { machineId: id } : { customerId: id },
    about: aboutOf(entry),
  };
}

export async function applyHistory(_u: Understood, found: Found, shop: ShopDb): Promise<Outcome> {
  const solo = (await shop.shop()).kind === "solo";
  switch (found.kind) {
    case "none_named":
      return errorCard(reply.r11(), true);
    case "none_fit":
      return answer(reply.r10(), null, []);
    case "several":
      return severalOutcome(await severalJobs(shop, found.job_ids));
    case "customer": {
      if (found.customer_id === null) {
        return found.new_name ? answer(reply.r10(), null, []) : errorCard(reply.r11(), true);
      }
      const customerId = found.customer_id;
      const entry = (await shop.entries()).find((e) => e.ref === `c${customerId}`);
      const jobs = await shop.historyJobs({ customerId });
      return visits(
        jobs,
        aboutOf({
          customer: entry?.customer ?? "",
          customer_spoken: entry?.customer_spoken ?? null,
          place: entry?.place ?? null,
        }),
        true,
      );
    }
    case "no_active": {
      const t = await refTarget(shop, found.ref);
      if (!t) return answer(reply.r10(), null, []);
      return visits(await shop.historyJobs(t.target), t.about, solo);
    }
    case "job":
      return historyOfJob(await shop.jobFacts(found.job_id), found.job_id, shop, solo);
  }
}

/** "Sharma ji ki gaadi ka kya hua?": the newest job's status, work, bill, what was paid and what is due, read back
 * and opened (the answer's list holds the job). */
/** The job a sentence is about: the one found, or the newest of the customer or vehicle found. Null when none. */
/** The member a sentence names, or the speaker themselves for "mujhe do". */
async function memberOf(shop: ShopDb, said: string | null, req: Req) {
  if (!said) return undefined;
  const members = await shop.members();
  if (said === "@me") return members.find((m) => m.id === req.userId);
  return members.find((m) => sameStrict(said, { name: m.name, spoken: m.name_spoken }));
}

/** "mera aaj ka kaam": the speaker's own open jobs (a solo shop: every open job), and how many of theirs were
 * finished today, so a day of finished work never reads as "no jobs". */
export async function applyMine(shop: ShopDb, req: Req, now: Date): Promise<Outcome> {
  const info = await shop.shop();
  const me = (await shop.members()).find((m) => m.id === req.userId)?.name ?? null;
  const mine = (await shop.listJobs()).filter(
    (j) => info.kind === "solo" || (me !== null && j.assignee === me),
  );
  const jobs = mine.filter((j) => j.status !== "completed");
  const today = istDay(now);
  const done = mine.filter(
    (j) => j.completed_at !== null && istDay(new Date(j.completed_at)) === today,
  ).length;
  const doneLine =
    done === 0
      ? { en: "", hi: "", kn: "", bn: "", ta: "" }
      : {
          en: ` ${done} done today.`,
          hi: ` आज ${done} पूरे हुए।`,
          kn: ` ಇಂದು ${done} ಮುಗಿದಿವೆ.`,
          bn: ` আজ ${done}টা শেষ হয়েছে।`,
          ta: ` இன்று ${done} முடிந்தன.`,
        };
  const openList = jobs
    .slice(0, 3)
    .map((j) => `${j.number} ${j.customer ?? ""}`.trim())
    .join(", ");
  const open =
    jobs.length === 0
      ? {
          en: "You have no open jobs.",
          hi: "आपके पास कोई खुला जॉब नहीं है।",
          kn: "ನಿಮಗೆ ಯಾವುದೇ ತೆರೆದ job ಇಲ್ಲ.",
          bn: "আপনার কোনো খোলা job নেই।",
          ta: "உங்களுக்கு திறந்த job எதுவும் இல்லை.",
        }
      : {
          en: `You have ${jobs.length} open job${jobs.length === 1 ? "" : "s"}: ${jobs
            .slice(0, 3)
            .map((j) => `${j.number} ${j.customer ?? ""}`.trim())
            .join(", ")}${jobs.length > 3 ? "…" : ""}.`,
          hi: `आपके ${jobs.length} जॉब खुले हैं: ${jobs
            .slice(0, 3)
            .map((j) => `${j.number} ${j.customer_hi ?? j.customer ?? ""}`.trim())
            .join(", ")}${jobs.length > 3 ? "…" : ""}।`,
          // names stay as stored; the numbers and the list are the same in every script
          kn: `ನಿಮಗೆ ${jobs.length} job ತೆರೆದಿವೆ: ${openList}${jobs.length > 3 ? "…" : ""}.`,
          bn: `আপনার ${jobs.length}টা job খোলা আছে: ${openList}${jobs.length > 3 ? "…" : ""}।`,
          ta: `உங்களுக்கு ${jobs.length} job திறந்திருக்கின்றன: ${openList}${jobs.length > 3 ? "…" : ""}.`,
        };
  const line = {
    en: open.en + doneLine.en,
    hi: open.hi + doneLine.hi,
    kn: open.kn + doneLine.kn,
    bn: open.bn + doneLine.bn,
    ta: open.ta + doneLine.ta,
  };
  return { reply: line, card: { kind: "answer", about: null, list: jobRows(jobs) } };
}

/** "yeh job galti se bana, hata do": a soft delete, taken back by "undo". Not for a technician, not for a job the
 * manager has confirmed. */
export async function applyRemove(
  found: Found,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const at = await commandJob(found, req, shop);
  if (!("facts" in at)) return at;
  const { facts } = at;
  if (isLocked(facts, req)) return closed();
  const { logId } = await shop.setField(
    "job",
    facts.id,
    "deleted_at",
    now.toISOString(),
    req.userId,
    now,
  );
  const who = [facts.customer, facts.vehicle].filter(Boolean).join(", ");
  const spoken = [facts.customer_spoken ?? facts.customer, facts.vehicle_spoken ?? facts.vehicle]
    .filter(Boolean)
    .join(", ");
  return {
    reply: {
      en: `Job ${facts.number}${who ? ` (${who})` : ""} removed. Say undo to bring it back.`,
      hi: `जॉब ${facts.number}${spoken ? ` (${spoken})` : ""} हटा दिया। वापस लाने के लिए undo बोलिए।`,
      kn: `Job ${facts.number}${who ? ` (${who})` : ""} ತೆಗೆದಿದೆ. ಮರಳಿ ತರಲು undo ಎಂದು ಹೇಳಿ.`,
      bn: `Job ${facts.number}${who ? ` (${who})` : ""} সরানো হয়েছে। ফিরিয়ে আনতে undo বলুন।`,
      ta: `Job ${facts.number}${who ? ` (${who})` : ""} நீக்கப்பட்டது. மீண்டும் கொண்டுவர undo என்று சொல்லுங்கள்.`,
    },
    card: { kind: "done", can_undo: true },
    change: {
      kind: "hataya",
      job_ids: [facts.id],
      update_id: 0,
      at: now.toISOString(),
      made_job: false,
      log_ids: [logId],
    },
  };
}

/** The job as a reply names it: with its number in English, as it is called in Hindi. */
const namedJob = (facts: JobFacts) => {
  const who = [facts.customer, facts.vehicle].filter(Boolean).join(", ");
  const spoken = [facts.customer_spoken ?? facts.customer, facts.vehicle_spoken ?? facts.vehicle]
    .filter(Boolean)
    .join(", ");
  return {
    en: `Job ${facts.number}${who ? ` (${who})` : ""}`,
    hi: spoken || `जॉब ${facts.number}`,
  };
};
/** What an update says, short enough to read back, with no figure in it: a technician hears the reply too. */
function quoted(text: string | undefined): string {
  const clean = (text ?? "")
    .replace(/₹|[\d,]*\d/g, " ")
    .replace(/[.।!?"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= 40) return clean === "" ? "" : ` ("${clean}")`;
  const cut = clean.slice(0, 40);
  const short = cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : 40);
  return ` ("${short.replace(/[,;:]+$/, "")}…")`;
}
const allText = (u: LiveUpdate) => [u.transcript, u.work_done, u.diagnosis, u.needs].join(" ");

/** "aakhri wala hata do", "seat ka update hata do": one update of the job is removed (softly: "undo" brings it
 * back) and nothing is saved. A technician removes only their own; a cost request the manager answered stays. */
export async function applyRemoveUpdate(
  jobId: number,
  words: string[],
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r14()), change: null };
  if (isLocked(facts, req)) return closed();
  const live = await shop.liveUpdates(jobId);
  // the rows of one sentence (its work, its parts cost, its payment) were saved at one time by one person
  const groups: LiveUpdate[][] = [];
  for (const u of live) {
    const first = groups.at(-1)?.[0];
    if (first && String(first.created_at) === String(u.created_at) && first.user_id === u.user_id)
      groups.at(-1)?.push(u);
    else groups.push([u]);
  }
  const mine =
    req.role === "technician" ? groups.filter((g) => g[0]?.user_id === req.userId) : groups;
  if (mine.length === 0)
    return { ...errorCard(groups.length === 0 ? reply.r16() : reply.r33()), change: null };
  // the job's own name is said to find the job ("Sharma ji ki WagonR ka last update"): it is not what the update says
  const name = stems(
    [facts.customer, facts.customer_spoken, facts.vehicle, facts.vehicle_spoken].join(" "),
  );
  const said = words.filter((w) => !name.has(stem(w)));
  const group =
    said.length === 0
      ? mine.at(-1)
      : mine.findLast((g) => {
          const has = stems(g.map(allText).join(" "));
          return said.some((w) => has.has(stem(w)));
        });
  if (!group) {
    return {
      ...errorCard({
        en: `Nothing to remove: no update about "${said.join(" ")}" on this job.`,
        hi: `हटाने को कुछ नहीं है: इस जॉब में "${said.join(" ")}" का कोई अपडेट नहीं मिला।`,
        kn: "ತೆಗೆಯಲು ಏನೂ ಇಲ್ಲ: ಈ job ನಲ್ಲಿ ಅಂತಹ ಅಪ್ಡೇಟ್ ಇಲ್ಲ.",
        bn: "সরানোর মতো কিছু নেই: এই job-এ এমন কোনো আপডেট নেই।",
        ta: "நீக்க எதுவும் இல்லை: இந்த job-இல் அப்படி ஒரு அப்டேட் இல்லை.",
      }),
      change: null,
    };
  }
  if (group.some((u) => u.decision === "approved" || u.decision === "sent_back"))
    return { ...errorCard(reply.r17(facts.customer, facts.customer_spoken)), change: null };

  const at = now.toISOString();
  const logIds: number[] = [];
  for (const u of group) {
    logIds.push((await shop.setField("update", u.id, "deleted_at", at, req.userId, now)).logId);
    await shop.markUpdateDeleted(u.id, req.userId, now);
  }
  await shop.recompute(jobId);
  // a job that one sentence made and that has nothing else on it goes with that sentence
  if (group.length === live.length && group.some((u) => u.made_job)) {
    logIds.push((await shop.setField("job", jobId, "deleted_at", at, req.userId, now)).logId);
    await shop.markJobDeleted(jobId, req.userId, now);
  }
  const what = group.map(whatLine).find((l) => l !== null);
  const job = namedJob(facts);
  const last = said.length === 0;
  return {
    reply: {
      en: `${job.en}: ${last ? "last update" : "update"}${quoted(what?.en)} removed. Say undo to bring it back.`,
      hi: `${job.hi}: ${last ? "आख़िरी अपडेट" : "अपडेट"}${quoted(what?.hi)} हटा दिया। वापस लाने के लिए undo बोलिए।`,
      kn: `${job.en}: ${last ? "ಕೊನೆಯ ಅಪ್ಡೇಟ್" : "ಅಪ್ಡೇಟ್"} ತೆಗೆದಿದೆ. ಮರಳಿ ತರಲು undo ಎಂದು ಹೇಳಿ.`,
      bn: `${job.en}: ${last ? "শেষ আপডেট" : "আপডেট"} সরানো হয়েছে। ফিরিয়ে আনতে undo বলুন।`,
      ta: `${job.en}: ${last ? "கடைசி அப்டேட்" : "அப்டேட்"} நீக்கப்பட்டது. மீண்டும் கொண்டுவர undo என்று சொல்லுங்கள்.`,
    },
    card: { kind: "done", can_undo: true },
    change: {
      kind: "hataya",
      what: "update",
      job_ids: [jobId],
      update_id: 0,
      at,
      made_job: false,
      log_ids: logIds,
    },
  };
}

export async function jobOfFound(found: Found, shop: ShopDb): Promise<number | null> {
  if (found.kind === "job") return found.job_id;
  if (found.kind === "customer" && found.customer_id !== null) {
    const jobs = await shop.historyJobs({ customerId: found.customer_id });
    return jobs[jobs.length - 1]?.id ?? null;
  }
  if (found.kind === "no_active") {
    const t = await refTarget(shop, found.ref);
    const jobs = t ? await shop.historyJobs(t.target) : [];
    return jobs[jobs.length - 1]?.id ?? null;
  }
  return null;
}

export async function applyStatus(
  found: Found,
  shop: ShopDb,
  role?: Req["role"],
): Promise<Outcome> {
  if (found.kind === "several") return severalOutcome(await severalJobs(shop, found.job_ids));
  const jobId = await jobOfFound(found, shop);
  if (jobId === null)
    return errorCard(found.kind === "none_named" ? reply.r11() : reply.r10(), true);
  const j = await shop.summary(jobId);
  const l = j.labels;
  const work = j.work;
  const who = j.customer ?? "";
  const money =
    role === "technician"
      ? { en: "", hi: "", kn: "", bn: "", ta: "" } // the shop's money is the manager's
      : j.total > 0
        ? {
            en: ` Bill ${l.total}${j.paid > 0 ? `, ${l.paid} received` : ""}, ${j.due_amount > 0 ? `${l.due_amount} due` : "nothing due"}.`,
            hi: ` बिल ${l.total}${j.paid > 0 ? `, ${l.paid} मिले` : ""}, ${j.due_amount > 0 ? `${l.due_amount} बाकी` : "कुछ बाकी नहीं"}।`,
            kn: ` Bill ${l.total}${j.paid > 0 ? `, ${l.paid} ಬಂದಿದೆ` : ""}, ${j.due_amount > 0 ? `${l.due_amount} ಬಾಕಿ` : "ಬಾಕಿ ಇಲ್ಲ"}.`,
            bn: ` Bill ${l.total}${j.paid > 0 ? `, ${l.paid} পাওয়া গেছে` : ""}, ${j.due_amount > 0 ? `${l.due_amount} বাকি` : "কিছু বাকি নেই"}।`,
            ta: ` Bill ${l.total}${j.paid > 0 ? `, ${l.paid} வந்தது` : ""}, ${j.due_amount > 0 ? `${l.due_amount} பாக்கி` : "பாக்கி இல்லை"}.`,
          }
        : {
            en: " No amount yet.",
            hi: " अभी रकम नहीं है।",
            kn: " ಇನ್ನೂ ಮೊತ್ತ ಇಲ್ಲ.",
            bn: " এখনো কোনো পরিমাণ নেই।",
            ta: " இன்னும் தொகை இல்லை.",
          };
  const line = {
    en: `Job ${j.number}${who ? ` (${who})` : ""}: ${l.status.en}.${work ? ` ${work.en}.` : ""}${money.en}`,
    hi: `जॉब ${j.number}${j.customer_hi ? ` (${j.customer_hi})` : ""}: ${l.status.hi}।${work ? ` ${work.hi}।` : ""}${money.hi}`,
    // the work is text a person said: it is placed as stored (English, or what the line has), never translated
    kn: `Job ${j.number}${who ? ` (${who})` : ""}: ${l.status.kn ?? l.status.en}.${work ? ` ${work.kn ?? work.en}.` : ""}${money.kn}`,
    bn: `Job ${j.number}${who ? ` (${who})` : ""}: ${l.status.bn ?? l.status.en}।${work ? ` ${work.bn ?? work.en}।` : ""}${money.bn}`,
    ta: `Job ${j.number}${who ? ` (${who})` : ""}: ${l.status.ta ?? l.status.en}.${work ? ` ${work.ta ?? work.en}.` : ""}${money.ta}`,
  };
  return { reply: line, card: { kind: "answer", about: null, list: jobRows([j]) } };
}

async function historyOfJob(
  f: JobFacts | null,
  jobId: number,
  shop: ShopDb,
  solo: boolean,
): Promise<Outcome> {
  if (!f) return answer(reply.r10(), null, []);
  const target =
    f.machine_id !== null
      ? { machineId: f.machine_id }
      : f.customer_id !== null
        ? { customerId: f.customer_id }
        : null;
  const all = target ? await shop.historyJobs(target) : [];
  const current = all.find((j) => j.id === jobId);
  const earlier = all.filter((j) => j.id !== jobId);
  const about = aboutOf({
    customer: f.customer,
    customer_spoken: f.customer_spoken,
    vehicle: f.vehicle,
    vehicle_spoken: f.vehicle_spoken,
    place: f.place,
  });

  // The newest live update of the active job that has a finding, work or need: the handover line (reply 6).
  const withText = [...(current?.updates ?? [])]
    .reverse()
    .find((x) => x.diagnosis || x.work_done || x.needs);
  if (withText) {
    const text = whatLine(withText)?.hi ?? "";
    return answer(
      reply.r6(withText.author, text, f.status, earlier.length, withText.author_hi),
      { ...about, count: earlier.length },
      all,
    );
  }
  if (earlier.length === 0)
    return answer(reply.r9(), { ...about, count: 0 }, current ? [current] : []);
  return visits(earlier, about, solo);
}

// ---------------------------------------------------------------- undo (design 6.3)

export async function applyUndo(
  last: LastChange | null,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { cleared: boolean; spent?: Spent }> {
  const jobId = last?.job_ids[0];
  if (!last || jobId === undefined) return { ...errorCard(reply.r16()), cleared: false };
  if (last.kind === "confirm") {
    // An OK is withdrawn from every job that sentence confirmed (reply 38).
    const n = await shop.unconfirm(last.job_ids, req.userId);
    return { card: { kind: "done", can_undo: false }, reply: reply.r38(n), cleared: true };
  }
  // What this undo touches, for the older changes of the session (their "changed since" ignores it).
  const spent: Spent = { updates: [], logs: [...(last.log_ids ?? [])] };
  if (last.kind === "hataya") {
    // A removed job comes back: its deleted_at goes back to what it was (null).
    for (const id of [...(last.log_ids ?? [])].reverse())
      spent.logs.push(await shop.revertChange(id, req.userId, now));
    if (last.what === "update") {
      await shop.recompute(jobId);
      return {
        card: { kind: "done", can_undo: false },
        reply: {
          en: "The update is back.",
          hi: "अपडेट वापस आ गया।",
          kn: "ಅಪ್ಡೇಟ್ ಮರಳಿ ಬಂದಿದೆ.",
          bn: "আপডেট ফিরে এসেছে।",
          ta: "அப்டேட் திரும்ப வந்துவிட்டது.",
        },
        cleared: true,
        spent,
      };
    }
    return {
      card: { kind: "done", can_undo: false },
      spent,
      reply: {
        en: "The job is back.",
        hi: "जॉब वापस आ गया।",
        kn: "job ಮರಳಿ ಬಂದಿದೆ.",
        bn: "job ফিরে এসেছে।",
        ta: "job திரும்ப வந்துவிட்டது.",
      },
      cleared: true,
    };
  }
  const facts = await shop.jobFacts(jobId);
  // The job is already gone (removed some other way): there is nothing left to remove.
  if (!facts) return { ...errorCard(reply.r16()), cleared: true };
  // Confirmed since: only the manager may still take a change back (reply 18). A payment note on a job that was
  // already confirmed when it was made is still its author's to take back.
  if (isLocked(facts, req) && facts.confirmed_at !== last.confirmed_at)
    return { ...errorCard(reply.r18()), cleared: false };

  // "Changed since" (reply 17): a later update (decision 7), a later change_log row on the job by anyone (a typed
  // edit or a correction), or a manager's answer to a cost request this undo would write. A last change saved
  // before log_max existed falls back to the old checks.
  const logIds = last.log_ids ?? [];
  const since = last.log_max ?? (logIds.length > 0 ? Math.max(...logIds) : null);
  // A field change takes no update with it (its update_id only marks "later updates"), so no update is asked of the
  // decision check: an answered cost request that happens to be the job's newest update must not block the undo.
  const rows =
    last.kind === "badlav"
      ? []
      : [
          last.update_id,
          ...(last.cost_id !== undefined ? [last.cost_id] : []),
          ...(last.paid_id !== undefined ? [last.paid_id] : []),
        ];
  const own = last.skip ?? { updates: [], logs: [] };
  if (
    (await shop.hasUpdatesAfter(jobId, last.update_id, own.updates)) ||
    (since !== null
      ? await shop.changedAfter(jobId, since, own.logs)
      : await shop.updateCorrected(last.update_id)) ||
    (await shop.decidedAny(rows, logIds))
  ) {
    return { ...errorCard(reply.r17(facts.customer, facts.customer_spoken)), cleared: false };
  }
  if (logIds.length > 0) {
    // A correction puts the old values back.
    for (const id of [...logIds].reverse())
      spent.logs.push(await shop.revertChange(id, req.userId, now));
    if (last.cost_id !== undefined) spent.updates.push(last.cost_id);
    // a typed parts cost that replaced the old cost rows: its new row goes too
    if (last.kind === "badlav" && last.cost_id !== undefined)
      await shop.markUpdateDeleted(last.cost_id, req.userId, now);
    // a bill and a cost set in one sentence: the bill's new row goes too
    if (last.kind === "badlav" && last.paid_id !== undefined)
      await shop.markUpdateDeleted(last.paid_id, req.userId, now);
    await shop.recompute(jobId);
    return {
      card: { kind: "done", can_undo: false },
      reply: reply.r15(facts.customer, facts.customer_spoken, "badlav"),
      cleared: true,
      spent,
    };
  }
  await shop.markUpdateDeleted(last.update_id, req.userId, now);
  spent.updates.push(last.update_id);
  if (last.cost_id !== undefined) await shop.markUpdateDeleted(last.cost_id, req.userId, now);
  if (last.paid_id !== undefined) await shop.markUpdateDeleted(last.paid_id, req.userId, now);
  spent.updates.push(...[last.cost_id, last.paid_id].filter((n) => n !== undefined));
  if (last.made_job) await shop.markJobDeleted(jobId, req.userId, now);
  else await shop.recompute(jobId);
  return {
    card: { kind: "done", can_undo: false },
    reply: reply.r15(facts.customer, facts.customer_spoken, last.kind),
    cleared: true,
    spent,
  };
}

// ---------------------------------------------------------------- correction (P1 item 2, design 6.2)

const STATUSES = ["in_progress", "waiting_parts", "completed"];

/** A saved card for the job, and the last change that an undo puts back. */
async function changed(
  shop: ShopDb,
  facts: JobFacts,
  field: string,
  old: string | null,
  value: string,
  logIds: number[],
  now: Date,
  money: boolean,
): Promise<Outcome & { change: LastChange }> {
  await shop.recompute(facts.id);
  return {
    reply: reply.r31(
      {
        jobNumber: facts.number,
        customer: facts.customer,
        customerSpoken: facts.customer_spoken,
        vehicle: facts.vehicle,
        vehicleSpoken: facts.vehicle_spoken,
      },
      field,
      old,
      value,
      money,
    ),
    card: {
      kind: "saved",
      is_new: false,
      job: await shop.summary(facts.id),
      changes: [
        { field, value: field === "amount" || field === "parts_cost" ? Number(value) : value },
      ],
      line: null,
      can_undo: true,
      note: null,
      old_amount: field === "amount" && old !== null ? Number(old) : null,
    },
    change: {
      kind: "badlav",
      job_ids: [facts.id],
      update_id: await shop.maxUpdateId(facts.id), // later updates block the undo
      at: now.toISOString(),
      made_job: false,
      log_ids: logIds,
    },
  };
}

/**
 * `correct`: one field of the speaker's own newest live update of the job that has it. A manager with none
 * changes the newest one; anyone else with none gets reply 33. The old value goes to change_log.
 */
export async function applyCorrect(
  u: Understood,
  found: Found,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  const none = { ...errorCard(reply.r32()), change: null };
  const c = u.correct;
  if (!c || found.kind !== "job") return none;
  const facts = await shop.jobFacts(found.job_id);
  if (!facts) return none;
  if (isLocked(facts, req)) return closed();
  const value = String(c.value).trim();
  // "parts cost 300": the whole cost of the job is set, the manager's or the owner's
  if (c.field === "parts_cost")
    return /^(0|[1-9]\d{0,8})$/.test(value)
      ? applySetCost(facts.id, Number(value), req, shop, now)
      : none;
  // The database's checks would refuse these with an error: refuse them here with a reply.
  if (c.field === "amount" && !/^[1-9]\d{0,8}$/.test(value)) return none;
  if (c.field === "status" && !STATUSES.includes(value)) return none;
  if (value === "") return none;

  // "bill 900 kar do" on a job with several charges sets the whole bill, never the newest line alone
  const said = req.transcript ?? "";
  if (c.field === "amount" && BILL_WORD.test(said) && !FIX_NEG.test(said))
    return applySetBill(facts.id, Number(value), req, shop, now);
  const target =
    (await shop.updateWith(facts.id, c.field, req.userId)) ??
    (req.role === "manager" ? await shop.updateWith(facts.id, c.field, null) : null);
  // only money received so far (an advance): "bill 5000 kar do" sets the bill, it must not rewrite what was paid
  if (
    c.field === "amount" &&
    target &&
    req.role !== "technician" &&
    (await shop.billNotes(facts.id)).length === 0 &&
    (await shop.receivedNotes(facts.id)).some((r) => r.id === target.id)
  )
    return applySetBill(facts.id, Number(value), req, shop, now);
  if (!target) {
    const anyone = await shop.updateWith(facts.id, c.field, null);
    if (anyone) return { ...errorCard(reply.r33()), change: null };
    // a job with no amount yet, typed on its page: the first amount is a new charge, not a correction
    if (c.field === "amount" && req.source === "typed" && req.role !== "technician") {
      const id = await shop.insertUpdate({
        jobId: facts.id,
        userId: req.userId,
        transcript: "",
        chosenBy: "page",
        source: req.source,
        at: now,
        diagnosis: null,
        work: null,
        needs: null,
        amount: Number(value),
        kind: "charged",
        payment: null,
        status: null,
        lang: (req as LangReq).lang ?? null,
      });
      const out = await changed(shop, facts, "amount", null, value, [], now, true);
      return { ...out, change: { ...out.change, kind: "update", update_id: id } };
    }
    return none;
  }
  // A cost request the manager answered is settled: nobody changes it (as the undo refuses, reply 17).
  if (target.decided)
    return { ...errorCard(reply.r17(facts.customer, facts.customer_spoken)), change: null };
  if (target.value === value) return none;
  const { logId, old } = await shop.setField("update", target.id, c.field, value, req.userId, now);
  return changed(shop, facts, c.field, old, value, [logId], now, req.role !== "technician");
}

/**
 * PATCH amount: the job's bill is exactly `value`. The one note that says the whole bill is corrected; else (an
 * estimate only, money notes, several charges) a new "total" update holds it, so no other note is rewritten: only the
 * bill changes, the money received stays, and an undo puts it back.
 */
export async function applySetBill(
  jobId: number,
  value: number,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  const old = (await shop.summary(jobId)).total;
  if (!Number.isInteger(value) || value < 1 || value > 999_999_999 || value === old)
    return { ...errorCard(reply.r32()), change: null };
  // the bill is one note that says all of it: that note is corrected (logged, struck through on the page)
  const notes = await shop.billNotes(jobId);
  const only = notes.length === 1 ? notes[0] : undefined;
  if (only && only.amount === old) return applyBillNote(facts, only, value, req, shop, now);
  const id = await shop.insertUpdate({
    jobId,
    userId: req.userId,
    transcript: "",
    chosenBy: "page",
    source: req.source,
    at: now,
    diagnosis: null,
    work: null,
    needs: null,
    amount: value,
    kind: "total",
    payment: null,
    status: null,
    lang: (req as LangReq).lang ?? null,
  });
  const out = await changed(
    shop,
    facts,
    "amount",
    old > 0 ? String(old) : null,
    String(value),
    [],
    now,
    true,
  );
  return { ...out, change: { ...out.change, kind: "update", update_id: id } };
}

/**
 * Phase 5: a name fixed by typing, when the old one sounds like the new one, is remembered as a spelling of it, so the
 * next time the speech service gives the old one the right customer or vehicle is found. A different person's name
 * (Sharma to Gupta) is never kept, nor one that is exactly another entry's name.
 */
export async function learnSpelling(
  shop: ShopDb,
  entity: "customer" | "machine",
  id: number,
  heard: string | null,
  meant: string,
): Promise<void> {
  if (!heard || !aliasWorthKeeping(heard, meant)) return;
  const key = nameKey(heard);
  const taken = (await shop.entries()).some(
    (e) => nameKey(e.customer ?? "") === key || nameKey(e.vehicle ?? "") === key,
  );
  if (!taken) await shop.addAlias(entity, id, heard);
}

/** PATCH /api/jobs/:id: a field fixed by typing, logged like a correction (design 6.2). */
export async function applyEdit(
  jobId: number,
  edit: {
    field: "customer" | "vehicle" | "complaint" | "phone" | "place" | "plate";
    value: string;
  },
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  // A phone or place is the customer's, across all of their jobs: the manager's or the owner's. A technician still fixes
  // a misheard name or plate (W9).
  if (req.role === "technician" && (edit.field === "phone" || edit.field === "place"))
    return { ...errorCard(reply.r33()), change: null };
  const value = edit.value.trim();
  // a phone is ten digits starting 6 to 9, a plate is its last four digits: anything else is not saved
  if (edit.field === "phone" && !/^[6-9]\d{9}$/.test(value))
    return { ...errorCard(reply.r32()), change: null };
  if (edit.field === "plate" && !/^\d{4}$/.test(value))
    return { ...errorCard(reply.r32()), change: null };
  if (value === "") return { ...errorCard(reply.r32()), change: null };
  const old =
    edit.field === "customer"
      ? facts.customer
      : edit.field === "vehicle"
        ? facts.vehicle
        : edit.field === "phone"
          ? ((await shop.customer(facts.customer_id ?? 0))?.phone ?? null)
          : edit.field === "place"
            ? facts.place
            : edit.field === "plate"
              ? facts.plate_last4
              : facts.complaint;
  const id =
    edit.field === "customer" || edit.field === "phone" || edit.field === "place"
      ? facts.customer_id
      : edit.field === "vehicle" || edit.field === "plate"
        ? facts.machine_id
        : jobId;
  if (id === null || value === old) return { ...errorCard(reply.r32()), change: null };

  const logIds: number[] = [];
  const set = async (entity: Entity, field: string, v: string | null) =>
    logIds.push((await shop.setField(entity, id, field, v, req.userId, now)).logId);
  if (edit.field === "complaint") await set("job", "complaint", value);
  else if (edit.field === "phone") await set("customer", "phone", value);
  else if (edit.field === "plate") await set("machine", "plate_last4", value);
  else if (edit.field === "place") {
    await set("customer", "place", value);
    await set("customer", "place_spoken", null);
  } else {
    // A name typed in Latin letters drops the old spoken form, which was the misheard one.
    const n = customerName(value);
    const entity = edit.field === "customer" ? "customer" : "machine";
    const [name, spoken] =
      entity === "customer" ? ["name", "name_spoken"] : ["label", "label_spoken"];
    await set(entity, name, n.name);
    await set(entity, spoken, n.spoken);
    await learnSpelling(shop, entity, id, old, n.name);
  }
  return changed(shop, facts, edit.field, old, value, logIds, now, req.role !== "technician");
}

// ---------------------------------------------------------------- typed edits of the job page (finding, work, cost, assign)

/** PATCH finding / work_done: the newest live text of that field is changed, as a correction does; a job with none
 * yet gets an update holding it. */
export async function applySetText(
  jobId: number,
  field: "diagnosis" | "work_done",
  value: string,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  const facts = await shop.jobFacts(jobId);
  if (!facts || value.trim() === "") return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  if (await shop.updateWith(jobId, field, null)) {
    const u = emptyUnderstood("correct");
    u.correct = { field, value };
    return applyCorrect(u, { kind: "job", job_id: jobId, chosen_by: "page" }, req, shop, now);
  }
  const id = await shop.insertUpdate({
    jobId,
    userId: req.userId,
    transcript: "",
    chosenBy: "page",
    source: req.source,
    at: now,
    diagnosis: field === "diagnosis" ? value : null,
    work: field === "work_done" ? value : null,
    needs: null,
    amount: null,
    kind: null,
    payment: null,
    status: null,
    lang: (req as LangReq).lang ?? null,
  });
  const out = await changed(shop, facts, field, null, value, [], now, req.role !== "technician");
  return { ...out, change: { ...out.change, kind: "update", update_id: id } };
}

/** PATCH parts_cost: my cost for the job is exactly `value` rupees (0 clears it). The old cost rows are set aside
 * (change_log, so an undo restores them) and one new cost row holds the figure; profit and the breakdown follow. */
export async function applySetCost(
  jobId: number,
  value: number,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  const rows = await shop.costUpdates(jobId);
  const old = rows.reduce((n, r) => n + r.amount, 0);
  if (old === value) return { ...errorCard(reply.r32()), change: null };
  const logIds: number[] = [];
  for (const r of rows)
    logIds.push(
      (await shop.setField("update", r.id, "deleted_at", now.toISOString(), req.userId, now)).logId,
    );
  let costId: number | undefined;
  if (value > 0)
    costId = await shop.insertUpdate({
      jobId,
      userId: req.userId,
      transcript: "",
      chosenBy: "page",
      source: req.source,
      at: now,
      diagnosis: null,
      work: null,
      needs: null,
      amount: value,
      kind: "cost",
      payment: null,
      status: null,
    });
  const out = await changed(
    shop,
    facts,
    "parts_cost",
    old > 0 ? String(old) : null,
    String(value),
    logIds,
    now,
    true,
  );
  if (costId === undefined) return out; // cleared: an undo only restores the old rows
  return {
    ...out,
    change: rows.length
      ? { ...out.change, cost_id: costId }
      : { ...out.change, kind: "update", update_id: costId },
  };
}

/** POST /api/jobs/:id/costs: one more part the work cost, added to what the job already cost (applySetCost replaces).
 * The owner's or the manager's. The update holds the typed line and owns its cost item, so an undo removes both. */
export async function applyAddCost(
  jobId: number,
  description: string,
  amount: number,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  const old = (await shop.costUpdates(jobId)).reduce((n, r) => n + r.amount, 0);
  // the job's cost is summed as an int4 and money is capped at 999999999 everywhere
  if (old + amount > 999_999_999) throw badRequest();
  const updateId = await shop.insertUpdate({
    jobId,
    userId: req.userId,
    transcript: `${description} ${amount}`,
    chosenBy: "page",
    source: req.source,
    at: now,
    diagnosis: null,
    work: null,
    needs: null,
    amount,
    kind: "cost",
    payment: null,
    status: null,
    lang: (req as LangReq).lang ?? null,
  });
  await shop.insertItems(jobId, updateId, [{ description, amount }], "cost");
  const out = await changed(
    shop,
    facts,
    "parts_cost",
    old > 0 ? String(old) : null,
    String(old + amount),
    [],
    now,
    true,
  );
  return { ...out, change: { ...out.change, kind: "update", update_id: updateId } };
}

/**
 * PATCH received: the money received on the job is exactly `value` rupees (0 is "pending", the total is "paid").
 * More than now is a payment note of the difference; less takes it off the newest payment notes (logged, so an undo
 * puts them back). Money received that was not said as a payment note of its own cannot be lowered.
 */
export async function applySetReceived(
  jobId: number,
  value: number,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  const j = await shop.summary(jobId);
  if (value === j.paid) return { ...errorCard(reply.r32()), change: null };
  if (value > j.total) return { ...errorCard(reply.r32()), change: null };
  if (value > j.paid) return applyPayment(jobId, req, shop, now, value - j.paid);
  if (isLocked(facts, req)) return closed();
  const notes = await shop.receivedNotes(jobId);
  let need = j.paid - value;
  if (notes.reduce((n, r) => n + r.amount, 0) < need)
    return { ...errorCard(reply.r32()), change: null };
  const logIds: number[] = [];
  for (const r of notes) {
    if (need <= 0) break;
    const take = Math.min(need, r.amount);
    const set =
      take === r.amount
        ? await shop.setField("update", r.id, "deleted_at", now.toISOString(), req.userId, now)
        : await shop.setField("update", r.id, "amount", String(r.amount - take), req.userId, now);
    logIds.push(set.logId);
    need -= take;
  }
  await shop.recompute(jobId);
  // money received said another way ("paise mil gaye") still holds the job paid: nothing is half-done, all is undone
  if ((await shop.summary(jobId)).paid !== value) throw badRequest();
  return changed(shop, facts, "received", String(j.paid), String(value), logIds, now, true);
}

/**
 * "1000 hi diye", "he paid only 1000" right after a save that took the whole bill as received: the job's money
 * received becomes `value`. The save's bill line is set aside and written again with `value` as the payment, so
 * nothing is added to the bill. One undo takes back both. Null: nothing to do here, the sentence goes on.
 */
export async function applyOnlyPaid(
  jobId: number,
  value: number,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<(Outcome & { change: LastChange | null }) | null> {
  const facts = await shop.jobFacts(jobId);
  const j = await shop.summary(jobId);
  if (!facts || req.role === "technician" || isLocked(facts, req) || value >= j.total) return null;
  if (value > j.paid) return applySetReceived(jobId, value, req, shop, now);
  if (facts.customer_id === null) return null;
  const job = (await shop.historyJobs({ customerId: facts.customer_id })).find(
    (x) => x.id === jobId,
  );
  const row = job?.updates
    .filter(
      (x) =>
        x.payment === "received" &&
        (x.amount_kind === "charged" || x.amount_kind === "total") &&
        x.amount !== null,
    )
    .at(-1);
  if (!row || row.amount === null) return null;
  const set = await shop.setField(
    "update",
    row.id,
    "deleted_at",
    now.toISOString(),
    req.userId,
    now,
  );
  const redo = emptyUnderstood("update_job");
  Object.assign(redo.fields, {
    amount: row.amount,
    amount_kind: row.amount_kind,
    work_done: row.work_done,
    diagnosis: row.diagnosis,
    needs: row.needs,
    status: row.status,
  });
  redo.paid_now = value;
  redo.translations = row.translations;
  const out = await applyUpdate(
    redo,
    { kind: "job", job_id: jobId, chosen_by: "named" },
    req,
    [],
    shop,
    now,
  );
  if (out.card.kind !== "saved" || !out.change) {
    await shop.setField("update", row.id, "deleted_at", null, req.userId, now);
    await shop.recompute(jobId);
    return null;
  }
  const first: LastChange = {
    kind: "badlav",
    job_ids: [jobId],
    update_id: row.id,
    at: now.toISOString(),
    made_job: false,
    log_ids: [set.logId],
  };
  return { ...out, change: await joinChanges(first, out.change, shop, jobId) };
}

/**
 * PATCH /api/jobs/:id/costs/:itemId: change one part's name or cost. The cost update that holds it is set aside (logged)
 * and a new one holds the line as edited with its sisters, so profit follows and an undo puts the old one back.
 * `edit` null removes the line. A cost update that also moved the job's status is not rewritten (the job's status is
 * its own).
 */
export async function applyEditCostLine(
  jobId: number,
  itemId: number,
  edit: { description?: string; amount?: number } | null,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  const lines = await shop.costLines(jobId);
  const line = lines.find((l) => l.id === itemId);
  if (!line) return { ...errorCard(reply.r32()), change: null };
  const description = edit?.description ?? line.description;
  const amount = edit?.amount ?? line.amount;
  if (edit && description === line.description && amount === line.amount)
    return { ...errorCard(reply.r32()), change: null };
  if (line.has_status) return { ...errorCard(reply.r32()), change: null };
  const sisters = lines.filter((l) => l.update_id === line.update_id && l.id !== itemId);
  const keep = [...sisters.map((l) => ({ description: l.description, amount: l.amount }))];
  if (edit) keep.push({ description, amount });
  const old = (await shop.costUpdates(jobId)).reduce((n, r) => n + r.amount, 0);
  // the update's own amount is kept as it was but for this line
  const sum = line.update_amount - line.amount + (edit ? amount : 0);
  const next = old - line.update_amount + Math.max(sum, 0);
  if (next > 999_999_999) throw badRequest();
  const logId = (
    await shop.setField("update", line.update_id, "deleted_at", now.toISOString(), req.userId, now)
  ).logId;
  let costId: number | undefined;
  if (sum > 0) {
    costId = await shop.insertUpdate({
      jobId,
      userId: req.userId,
      transcript: keep.map((l) => `${l.description} ${l.amount}`).join(", "),
      chosenBy: "page",
      source: req.source,
      at: now,
      diagnosis: null,
      work: null,
      needs: null,
      amount: sum,
      kind: "cost",
      payment: null,
      status: null,
      lang: (req as LangReq).lang ?? null,
    });
    if (keep.length > 0) await shop.insertItems(jobId, costId, keep, "cost");
  }
  const out = await changed(
    shop,
    facts,
    "parts_cost",
    old > 0 ? String(old) : null,
    String(next),
    [logId],
    now,
    true,
  );
  return costId === undefined ? out : { ...out, change: { ...out.change, cost_id: costId } };
}

/**
 * Voice on an open job: "nahi 500 nahi 100" says a figure of THIS job was wrong. The figure said as wrong (`old`) is
 * the reference: it picks the bill note, the money-received note or the parts line that holds it. Never another job's.
 */
export async function applyCorrectFigure(
  jobId: number,
  about: "amount" | "received" | "cost",
  old: number | null,
  value: number,
  req: Req,
  shop: ShopDb,
  now: Date,
  /** False for a tapped choice: the field was picked, so an old figure that is none of its figures is dropped and
   * the field is set to `value` (a correction, never an addition). */
  exact = true,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  const unknown = (n: number) => ({ ...errorCard(reply.noSuchFigure(n), true), change: null });
  const j = await shop.summary(jobId);
  if (old !== null && !exact) {
    const figures =
      about === "amount"
        ? [j.total, ...(await shop.billNotes(jobId)).map((r) => r.amount)]
        : about === "received"
          ? [j.paid, ...(await shop.receivedNotes(jobId)).map((r) => r.amount)]
          : [j.cost, ...(await shop.costLines(jobId)).map((l) => l.amount)];
    if (!figures.includes(old)) old = null;
  }
  if (about === "amount") {
    const rows = await shop.billNotes(jobId);
    // no note says the bill: the general correction (first amount, or the newest note with an amount)
    if (rows.length === 0) {
      const u = emptyUnderstood("correct");
      u.correct = { field: "amount", value: String(value) };
      return applyCorrect(u, { kind: "job", job_id: jobId, chosen_by: "page" }, req, shop, now);
    }
    // one note: the figure said is only a hint of it; several: it must be one of them, and with none said the whole
    // bill is set (never the newest line alone)
    if (old === null && rows.length > 1) return applySetBill(jobId, value, req, shop, now);
    const target = old === null || rows.length === 1 ? rows[0] : rows.find((r) => r.amount === old);
    if (!target) return unknown(old as number);
    return applyBillNote(facts, target, value, req, shop, now);
  }
  if (about === "received") {
    const notes = await shop.receivedNotes(jobId);
    const note = old === null ? undefined : notes.find((n) => n.amount === old);
    if (note && note.amount !== j.paid && value > 0) {
      if (j.paid - note.amount + value > j.total)
        return { ...errorCard(reply.r32()), change: null };
      const { logId } = await shop.setField(
        "update",
        note.id,
        "amount",
        String(value),
        req.userId,
        now,
      );
      return changed(
        shop,
        facts,
        "received",
        String(j.paid),
        String(j.paid - note.amount + value),
        [logId],
        now,
        true,
      );
    }
    if (old !== null && old !== j.paid && !note) return unknown(old);
    return applySetReceived(jobId, value, req, shop, now);
  }
  const line =
    old === null ? undefined : (await shop.costLines(jobId)).find((l) => l.amount === old);
  if (line) return applyEditCostLine(jobId, line.id, { amount: value }, req, shop, now);
  if (old !== null && old !== j.cost) return unknown(old);
  return applySetCost(jobId, value, req, shop, now);
}

/** Two replies as one: each language the two both have. */
const joinLines = (a: Line, b: Line): Line => ({
  hi: `${a.hi} ${b.hi}`,
  en: `${a.en} ${b.en}`,
  ...Object.fromEntries(
    (["kn", "bn", "ta"] as const)
      .filter((l) => a[l] !== undefined && b[l] !== undefined)
      .map((l) => [l, `${a[l]} ${b[l]}`]),
  ),
});

/**
 * The money received raised to `paid`, and the bill with it when it would be less: the speaker said yes to "Raise the
 * bill too?", or no bill was said and the bill is the money received. The newest payment note takes the difference
 * and, when needed, the newest bill row too; both are logged as one correction, so one undo puts both back.
 */
export async function applyRaiseBillAndReceived(
  jobId: number,
  paid: number,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role === "technician") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (isLocked(facts, req)) return closed();
  const j = await shop.summary(jobId);
  const note = (await shop.receivedNotes(jobId))[0];
  const bill = (await shop.billNotes(jobId))[0];
  if (!note || paid <= j.paid) return { ...errorCard(reply.r32()), change: null };
  // a cost request the manager answered is settled (as applyBillNote holds)
  if (paid > j.total && bill && (await shop.decidedAny([bill.id], [])))
    return { ...errorCard(reply.r17(facts.customer, facts.customer_spoken)), change: null };
  const set = async (id: number, amount: number) =>
    (await shop.setField("update", id, "amount", String(amount), req.userId, now)).logId;
  const logIds = [await set(note.id, note.amount + paid - j.paid)];
  await shop.recompute(jobId);
  // no bill said: the bill followed the money received; else the newest bill row takes the difference
  const after = await shop.summary(jobId);
  if (after.total < paid) {
    if (!bill) throw badRequest();
    logIds.push(await set(bill.id, bill.amount + paid - after.total));
    await shop.recompute(jobId);
  }
  const done = await shop.summary(jobId);
  if (done.paid !== paid || done.total !== Math.max(j.total, paid)) throw badRequest();
  const out = await changed(
    shop,
    facts,
    "received",
    String(j.paid),
    String(paid),
    logIds,
    now,
    true,
  );
  return {
    ...out,
    reply: done.total > j.total ? joinLines(out.reply, reply.billToo(done.total)) : out.reply,
  };
}

async function applyBillNote(
  facts: JobFacts,
  target: { id: number; amount: number },
  value: number,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  // a cost request the manager answered is settled (as applyCorrect holds)
  if (await shop.decidedAny([target.id], []))
    return { ...errorCard(reply.r17(facts.customer, facts.customer_spoken)), change: null };
  if (target.amount === value) return { ...errorCard(reply.r32()), change: null };
  const before = (await shop.summary(facts.id)).total;
  const { logId } = await shop.setField(
    "update",
    target.id,
    "amount",
    String(value),
    req.userId,
    now,
  );
  // the reply states the job's new total: with several lines the line's own figure is not the bill
  await shop.recompute(facts.id);
  const total = (await shop.summary(facts.id)).total;
  return changed(shop, facts, "amount", String(before), String(total), [logId], now, true);
}

/** POST /api/jobs/:id/assign: the manager gives a job that is not done to a technician, or takes it back (null). */
export async function applyAssign(
  jobId: number,
  userId: number | null,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role !== "manager") return { ...errorCard(reply.r33()), change: null };
  const facts = await shop.jobFacts(jobId);
  if (!facts) return { ...errorCard(reply.r32()), change: null };
  if (facts.status === "completed")
    return {
      ...errorCard({
        en: "This job is done, so it cannot be given to anyone.",
        hi: "यह जॉब पूरा हो चुका है, किसी को नहीं दे सकते।",
        kn: "ಈ job ಮುಗಿದಿದೆ, ಯಾರಿಗೂ ಕೊಡಲಾಗದು.",
        bn: "এই job শেষ, কাউকে দেওয়া যাবে না।",
        ta: "இந்த job முடிந்துவிட்டது, யாருக்கும் கொடுக்க முடியாது.",
      }),
      change: null,
    };
  const tech =
    userId === null ? null : ((await shop.technicians()).find((t) => t.id === userId) ?? null);
  if (userId !== null && !tech) throw badRequest();
  const mine = (await shop.listJobs()).find((j) => j.id === jobId)?.assignee ?? null;
  if ((tech?.name ?? null) === mine) return { ...errorCard(reply.r32()), change: null };
  const { logId } = await shop.setField("job", jobId, "assigned_to", userId, req.userId, now);
  const who = {
    jobNumber: facts.number,
    customer: facts.customer,
    customerSpoken: facts.customer_spoken,
    vehicle: facts.vehicle,
    vehicleSpoken: facts.vehicle_spoken,
  };
  const line = tech
    ? reply.scheduled(who, { name: tech.name, spoken: tech.name_hi }, null)
    : {
        en: `Job ${facts.number}: nobody is assigned now.`,
        hi: `जॉब ${facts.number}: अब किसी को नहीं दिया है।`,
        kn: `Job ${facts.number}: ಈಗ ಯಾರಿಗೂ ಕೊಟ್ಟಿಲ್ಲ.`,
        bn: `Job ${facts.number}: এখন কাউকে দেওয়া নেই।`,
        ta: `Job ${facts.number}: இப்போது யாருக்கும் கொடுக்கப்படவில்லை.`,
      };
  return {
    reply: line,
    card: {
      kind: "saved",
      is_new: false,
      job: await shop.summary(jobId),
      changes: [{ field: "assignee", value: tech?.name ?? "-" }],
      line: null,
      can_undo: true,
      note: null,
      old_amount: null,
    },
    change: {
      kind: "badlav",
      job_ids: [jobId],
      update_id: await shop.maxUpdateId(jobId),
      at: now.toISOString(),
      made_job: false,
      log_ids: [logId],
    },
  };
}

// ---------------------------------------------------------------- money (P1 item 5)

/**
 * POST /api/jobs/:id/payment, the मिले button (H5, H6): the job's pending payment received. Saved as a payment note
 * of the job's total (design 6.1), so anyone may, on a confirmed job too, and the Undo button takes it back.
 */
export async function applyPayment(
  jobId: number,
  req: Req,
  shop: ShopDb,
  now: Date,
  /** Rupees received now (part paid); absent: the whole of what is due. */
  part?: number,
): Promise<Outcome & { change: LastChange | null }> {
  const j = await shop.summary(jobId);
  // a job said to be pending takes a payment, and so does any job with a bill, finished or not
  if (!j.owed) {
    if (j.total <= 0) return { ...errorCard(reply.noBill()), change: null };
    if (j.due_amount <= 0) return { ...errorCard(reply.nothingPending()), change: null };
  }
  if (part !== undefined && (j.total <= 0 || part > j.due_amount))
    return { ...errorCard(reply.r32()), change: null };
  const u = emptyUnderstood("update_job");
  // the rest of the bill, so the notes add up to the total and a reset to pending can take them off exactly
  const paid = part ?? (j.paid > 0 && j.due_amount > 0 ? j.due_amount : j.total);
  u.fields.amount = paid > 0 ? paid : null;
  u.fields.payment = "received";
  // Nothing was said: the raw transcript stays empty, and the job page reads the line in the screen's script.
  u.translations = {
    transcript:
      paid > 0
        ? {
            hi: `${grouped(paid)} रुपये मिले`,
            en: `₹${grouped(paid)} received`,
            kn: `₹${grouped(paid)} ಬಂದಿದೆ`,
            bn: `₹${grouped(paid)} পাওয়া গেছে`,
            ta: `₹${grouped(paid)} வந்தது`,
          }
        : {
            hi: "पैसे मिले",
            en: "Payment received",
            kn: "ಪೇಮೆಂಟ್ ಬಂದಿದೆ",
            bn: "পেমেন্ট পাওয়া গেছে",
            ta: "பேமெண்ட் வந்தது",
          },
  };
  return applyUpdate(u, { kind: "job", job_id: jobId, chosen_by: "page" }, req, [], shop, now);
}

// ---------------------------------------------------------------- cost requests (P1 item 6)

/**
 * POST /api/updates/:id/decision: the manager's answer to a cost request (I2, I3). Work never waits for it, and it
 * is not undone (design 6.3 lists no such change). `updateId` must be this shop's (the caller checks).
 */
export async function applyDecision(
  updateId: number,
  decision: "approved" | "sent_back",
  reason: CostReason | null,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome> {
  if (req.role !== "manager") return errorCard(reply.r33());
  const r = await shop.costRequest(updateId);
  if (!r || r.decision === null) return errorCard(reply.costNone());
  if (!(await shop.decide(updateId, decision, reason, req.userId, now)))
    return errorCard(reply.costAnswered());
  const [facts, job, page] = await Promise.all([
    shop.jobFacts(r.job_id),
    shop.summary(r.job_id),
    shop.getJob(r.job_id),
  ]);
  const item = page?.timeline.find((t) => t.id === updateId);
  return {
    reply: reply.costDecided(
      {
        jobNumber: job.number,
        customer: facts?.customer ?? null,
        customerSpoken: facts?.customer_spoken,
        vehicle: facts?.vehicle ?? null,
        vehicleSpoken: facts?.vehicle_spoken,
      },
      item?.amount ?? null,
      reason,
    ),
    card: {
      kind: "saved",
      is_new: false,
      job,
      changes: [
        { field: "decision", value: decision },
        ...(reason ? [{ field: "reason", value: reason }] : []),
      ],
      line: item?.needs_t ?? null,
      can_undo: false,
      note: null,
      old_amount: null,
    },
  };
}

// ---------------------------------------------------------------- voice-first plan, Phase 1a: commands

/** The job a command names, or the question or error to answer instead: several fit, or none. */
async function commandJob(
  found: Found,
  req: Req,
  shop: ShopDb,
): Promise<{ facts: JobFacts } | (Outcome & { change: null })> {
  // A solo worker names a customer, not a job: his one open job is the one said, several are asked about.
  if (found.kind === "customer" && found.customer_id !== null) {
    const open = (await shop.historyJobs({ customerId: found.customer_id })).filter(
      (j) => j.status !== "completed",
    );
    const only = open[0];
    if (open.length === 1 && only) found = { kind: "job", job_id: only.id, chosen_by: "named" };
    else if (open.length > 1) found = { kind: "several", job_ids: open.slice(-3).map((j) => j.id) };
  }
  if (found.kind === "several") {
    const jobs = await severalJobs(shop, found.job_ids.slice(0, 3));
    if (jobs.length > 0)
      return {
        ...question(
          reply.r28(),
          jobs.map((j) => pickJob(j, req.transcript)),
        ),
        change: null,
      };
  }
  if (found.kind !== "job")
    return {
      ...errorCard(found.kind === "none_named" ? reply.r14() : reply.r13(), true),
      change: null,
    };
  const facts = await shop.jobFacts(found.job_id);
  if (!facts) return { ...errorCard(reply.r16()), change: null };
  return { facts };
}

/**
 * `schedule`: who does the job ("Raju ko do") and by when ("kal shaam tak"), on a job that exists. Each is a
 * change_log row, so an undo puts the old values back. A technician may give a job only to themselves.
 */
export async function applySchedule(
  u: Understood,
  found: Found,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  const at = await commandJob(found, req, shop);
  if (!("facts" in at)) return at;
  const { facts } = at;
  if (isLocked(facts, req)) return closed();
  const f = u.fields;
  const member = await memberOf(shop, f.assignee_said, req);
  if (member && req.role === "technician" && member.id !== req.userId)
    return { ...errorCard(reply.r33()), change: null };
  const due = dueDate(f.due, now);
  const logIds: number[] = [];
  const changes: { field: string; value: string | number }[] = [];
  if (member) {
    logIds.push(
      (await shop.setField("job", facts.id, "assigned_to", member.id, req.userId, now)).logId,
    );
    changes.push({ field: "assignee", value: member.name });
  }
  if (due) {
    logIds.push((await shop.setField("job", facts.id, "due_date", due, req.userId, now)).logId);
    changes.push({ field: "due", value: due });
  }
  if (logIds.length === 0) return { ...errorCard(reply.r19()), change: null };
  return {
    reply: reply.scheduled(
      {
        jobNumber: facts.number,
        customer: facts.customer,
        customerSpoken: facts.customer_spoken,
        vehicle: facts.vehicle,
        vehicleSpoken: facts.vehicle_spoken,
      },
      member ? { name: member.name, spoken: member.name_spoken } : null,
      due ? f.due : null,
    ),
    card: {
      kind: "saved",
      is_new: false,
      job: await shop.summary(facts.id),
      changes,
      line: null,
      can_undo: true,
      note: null,
      old_amount: null,
    },
    change: {
      kind: "badlav",
      job_ids: [facts.id],
      update_id: await shop.maxUpdateId(facts.id), // later updates block the undo
      at: now.toISOString(),
      made_job: false,
      log_ids: logIds,
    },
  };
}

/**
 * `decide` from the manager: "1800 manzoor" or "nahi, customer ne mana kiya" answers the waiting cost request of the
 * job said (else of the open page, else the shop's only one), as the tap does. An amount said must be the one asked,
 * and a send-back needs its reason. Never a charge.
 */
export async function applyVoiceDecision(
  u: Understood,
  found: Found,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  const d = u.decision;
  if (!d) return { ...errorCard(reply.r19()), change: null };
  const all = await shop.pendingCostRequests();
  const ids =
    found.kind === "job" ? [found.job_id] : found.kind === "several" ? found.job_ids : null;
  if (ids === null && found.kind !== "none_named")
    return { ...errorCard(reply.costNone()), change: null };
  const pending = ids === null ? all : all.filter((r) => ids.includes(r.job_id));
  const jobIds = [...new Set(pending.map((r) => r.job_id))];
  if (jobIds.length === 0) return { ...errorCard(reply.costNone()), change: null };
  if (jobIds.length > 1) {
    const jobs = await severalJobs(shop, jobIds.slice(0, 3));
    return {
      ...question(
        reply.r28(),
        jobs.map((j) => pickJob(j, req.transcript)),
      ),
      change: null,
    };
  }
  // one job: the request of the amount said, else its newest
  const said = u.fields.amount;
  const r =
    pending.find((p) => said !== null && p.amount === said) ??
    (pending[0] as (typeof pending)[number]);
  if (said !== null && r.amount !== null && said !== r.amount)
    return { ...errorCard(reply.costOtherAmount(r.amount)), change: null };
  if (d.value === "sent_back" && d.reason === null)
    return { ...errorCard(reply.costWhy()), change: null };
  return { ...(await applyDecision(r.id, d.value, d.reason, req, shop, now)), change: null };
}

// ---------------------------------------------------------------- manager (P1 item 3)

type Tiles = Summary["tiles"];

/** The four tiles, by the counts of design 6.1. The spoken counts are their lengths, so the two always agree. */
function tilesOf(jobs: JobSummary[], team: boolean): Tiles {
  return {
    open: jobs.filter((j) => j.status !== "completed"),
    overdue: jobs.filter((j) => j.overdue),
    waiting_parts: jobs.filter((j) => j.status === "waiting_parts"),
    awaiting_ok: team ? jobs.filter((j) => j.status === "completed" && !j.confirmed) : [],
  };
}

/** Money pending (design 6.1): every job with payment pending, of any date. One sum for the tile, H5 and reply 35. */
function pendingOf(jobs: JobSummary[]): { jobs: JobSummary[]; total: number } {
  // the one owed rule (owed.ts): the sum is what is due, not the bill
  const pending = jobs.filter((j) => j.owed);
  return { jobs: pending, total: pending.reduce((sum, j) => sum + j.due_amount, 0) };
}

/** A solo worker's money (gap doc D3): this India month, money pending, the last four Monday-to-Sunday weeks. */
function moneyOf(jobs: JobSummary[], now: Date): Money {
  const today = istDay(now);
  const month = today.slice(0, 7);
  const doneOn = (j: JobSummary) => (j.completed_at ? istDay(new Date(j.completed_at)) : null);
  const from = moneyMonthFrom(today);
  const thisMonth = jobs.filter((j) => {
    const d = doneOn(j);
    return d !== null && d >= from && d <= today;
  });
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  const weeks = [3, 2, 1, 0].map((k) => {
    const from = addDays(monday, -7 * k);
    const to = addDays(from, 6);
    const earned = jobs
      .filter((j) => {
        const d = doneOn(j);
        return d !== null && d >= from && d <= to;
      })
      .reduce((sum, j) => sum + j.total, 0);
    return { from, to, earned };
  });
  const pending = pendingOf(jobs);
  return {
    month,
    received: thisMonth
      .filter((j) => j.payment === "received")
      .reduce((sum, j) => sum + j.total, 0),
    pending: pending.total,
    jobs: thisMonth.length,
    pending_jobs: pending.jobs,
    weeks,
  };
}

/** `only`: a technician's involved job ids; the tiles and lists then cover just those, and the per-technician board is empty. */
export async function summaryOf(shop: ShopDb, now: Date, only?: Set<number>): Promise<Summary> {
  const [info, all] = await Promise.all([shop.shop(), shop.listJobs()]);
  const jobs = only ? all.filter((j) => only.has(j.id)) : all;
  const team = info.kind === "team";
  const tiles = tilesOf(jobs, team);
  const today = istDay(now);
  const done = jobs.filter(
    (j) => j.completed_at !== null && istDay(new Date(j.completed_at)) === today,
  );
  const counts = {
    open: tiles.open.length,
    waiting_parts: tiles.waiting_parts.length,
    completed_today: done.length,
  };
  // Profit this India month: jobs completed this month, billed less what the work cost (no cost said: the whole bill).
  const month = today.slice(0, 7);
  const base: Pick<SoloSummary, "tiles" | "today" | "counts" | "profit"> = {
    tiles,
    profit: {
      month,
      amount: jobs
        .filter(
          (j) => j.completed_at !== null && istDay(new Date(j.completed_at)).startsWith(month),
        )
        .reduce((sum, j) => sum + j.total - j.cost, 0),
    },
    today: {
      ...counts,
      line: reply.r36(counts.open, counts.waiting_parts, counts.completed_today),
    },
    counts: {
      open: tiles.open.length,
      overdue: tiles.overdue.length,
      waiting_parts: tiles.waiting_parts.length,
      to_confirm: tiles.awaiting_ok.length,
    },
  };
  if (team) {
    const [counts2, requests] = await Promise.all([shop.todayCounts(), shop.costRequests()]);
    const owed = pendingOf(jobs);
    const byId = new Map(jobs.map((j) => [j.id, j]));
    base.today.updates = counts2.updates;
    base.today.new_jobs = counts2.new_jobs;
    base.today.day_line = reply.dayLine(counts2.completed, counts2.updates, counts2.new_jobs);
    return {
      kind: "manager",
      ...base,
      to_confirm: tiles.awaiting_ok,
      by_technician: only ? [] : await shop.byTechnician(),
      cost_requests: requests.flatMap((r) => {
        const job = byId.get(r.job_id);
        return job
          ? [
              {
                update_id: r.update_id,
                job,
                author: r.author,
                author_hi: r.author_hi,
                at: r.at,
                amount: r.amount,
                text: r.text,
              },
            ]
          : [];
      }),
      pending: { total: owed.total, jobs: owed.jobs },
    };
  }
  return { kind: "solo", ...base, ...moneyOf(jobs, now) };
}

const jobRows = (jobs: JobSummary[]): Extract<Card, { kind: "answer" }>["list"] =>
  jobs.map((j) => ({
    title: jobTitle(j),
    subtitle: jobSubtitle(j),
    amount: j.total || null,
    payment: j.payment,
    job_id: j.id,
    job: j,
  }));

/** ask_count (reply 34) and ask_today (reply 36): the same lists as GET /api/summary. "Paisa baaki" (reply 35,
 * H5): the jobs with money pending, for the solo worker and the manager; the shop's money is not a technician's. */
export async function applyCount(
  u: Understood,
  shop: ShopDb,
  now: Date,
  req: Req,
): Promise<Outcome> {
  const type = u.count_type;
  if (type === "payment_pending" && u.intent === "ask_count") {
    if (req.role === "technician") return errorCard(reply.r33());
    const p = pendingOf(await shop.listJobs());
    return {
      reply: reply.r35(p.jobs.length, p.total),
      card: {
        kind: "answer",
        about: {
          customer: "",
          customer_hi: "",
          vehicle: null,
          vehicle_hi: null,
          place: null,
          count: p.jobs.length,
          kind: "pending",
          total: p.total,
        },
        list: jobRows(p.jobs),
      },
    };
  }
  const only = req.role === "technician" ? await shop.involvedJobIds(req.userId) : undefined;
  const s = await summaryOf(shop, now, only);
  if (u.intent === "ask_today" || type === null || type === "payment_pending")
    return { reply: s.today.line, card: { kind: "answer", about: null, list: [] } };
  const jobs = s.tiles[type];
  return {
    reply: reply.r34(type, jobs.length),
    card: { kind: "answer", about: null, list: jobRows(jobs) },
  };
}

/**
 * confirm_jobs: the manager's OK on every job awaiting it, or with a name, on those of that customer or vehicle.
 * It never asks which. `jobId` is the tapped job of POST /api/jobs/:id/confirm.
 */
export async function applyConfirm(
  u: Understood | null,
  jobId: number | null,
  req: Req,
  shop: ShopDb,
  now: Date,
): Promise<Outcome & { change: LastChange | null }> {
  if (req.role !== "manager") return { ...errorCard(reply.r33()), change: null };
  let awaiting = (await summaryOf(shop, now)).tiles.awaiting_ok;
  if (jobId !== null) awaiting = awaiting.filter((j) => j.id === jobId);
  else if (u && (u.target.named || u.target.ref !== null || u.target.alternatives.length > 0)) {
    // A lone alternative is an entry the model picked that nobody named; the OK never asks, so it goes nowhere.
    const alts = u.target.alternatives.length > 1 ? u.target.alternatives : [];
    const refs = new Set([u.target.ref, ...alts].filter((r): r is string => r !== null));
    const entries = (await shop.entries()).filter((e) => refs.has(e.ref));
    const names = new Set(entries.map((e) => e.customer));
    const keep: JobSummary[] = [];
    for (const j of awaiting) {
      const f = await shop.jobFacts(j.id);
      if (
        f &&
        (refs.has(`v${f.machine_id}`) || refs.has(`c${f.customer_id}`) || names.has(f.customer))
      )
        keep.push(j);
    }
    awaiting = keep;
  }
  const done: JobSummary[] = [];
  for (const j of awaiting)
    if (await shop.confirm(j.id, req.userId, now)) done.push(await shop.summary(j.id));
  if (done.length === 0) return { ...errorCard(reply.r37(0)), change: null };
  return {
    reply: reply.r37(done.length),
    card: { kind: "done", can_undo: true, count: done.length, jobs: done },
    change: {
      kind: "confirm",
      job_ids: done.map((j) => j.id),
      update_id: 0,
      at: now.toISOString(),
      made_job: false,
    },
  };
}
