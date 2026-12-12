// Checks by code (design 4.3): the rows that apply on both paths. The three rows about the
// model's output are at the end of this file (checkModelOutput, used by the model adapter). "Only a manager confirms" (reply 33) arrives
// with P1 item 3 (plan decision 13), so it is never returned here.

import { MAX_TRANSLATION_CHARS } from "../config.ts";
import { findPhrase, HALF_PAID, NEGATIONS, PENDING } from "./lexicon.ts";
import { guardMoney } from "./moneyGuard.ts";
import { forms, indicScript, nameKey, sameLoose, sameStrict, sound } from "./names.ts";
import { findNumbers, tokenize } from "./numbers.ts";
import { findAmounts, findCosts, jobNumberSaid, saidFacts } from "./parser.ts";
import {
  type Note,
  type Pair,
  type Pairs,
  type ParseCtx,
  TEXT_KEYS,
  type Understood,
} from "./types.ts";

const PENDING_CUE = /\b(kal|parso|tomorrow|later|udhaar|udhar|baad)\b|कल|बाद|उधार/iu;
/** The sentence says the money is still to come (a pending word, or "kal", "later"). */
const saysPending = (text: string) =>
  findPhrase(tokenize(text).tokens, PENDING) !== null || PENDING_CUE.test(text);

const TEXT_FIELDS = ["complaint", "diagnosis", "work_done", "needs"] as const;

/** The largest amount one spoken sentence may save: ten lakh rupees. */
const MAX_SPOKEN_AMOUNT = 1_000_000;

export function check(
  u: Understood,
  text: string,
  ctx: ParseCtx,
): { u: Understood; notes: Note[] } | { reject: 19 | 33 } {
  const out = structuredClone(u);
  const notes: Note[] = [];
  const f = out.fields;
  const said = new Map<string, number>();
  for (const t of tokenize(text).tokens) said.set(t.norm, (said.get(t.norm) ?? 0) + 1);
  // A word is used as often as it was said, no more: a field of repeated words is not the sentence's, and was once
  // saved 320 KB long.
  const fromTranscript = (value: string) => {
    const left = new Map(said);
    for (const t of tokenize(value).tokens) {
      const n = left.get(t.norm) ?? 0;
      if (n === 0) return false;
      left.set(t.norm, n - 1);
    }
    return true;
  };
  // A value that is not text (a status, a payment, a kind, a due day) is kept only where the rules read the same.
  const agree = <T>(v: T, rules: T): T | null => (v === rules ? v : null);
  // A new job saves its complaint as text, and its due day; the assignee is checked against the names said
  // (checkModelOutput) and against the shop's members where it is applied.
  if (out.intent === "new_job") {
    if (f.complaint !== null && !fromTranscript(f.complaint)) f.complaint = null;
    if (f.complaint !== null) keepNegation(out, "complaint", text);
    f.due = agree(f.due, saidFacts(text, ctx).due);
    return { u: pairsFollow(negativePairs(out, text)), notes };
  }
  // A correction's value must be said: an amount the rules find, a status the rules read, or text made of the
  // transcript's words.
  if (out.intent === "correct" && out.correct) {
    const v = out.correct.value;
    const ok =
      out.correct.field === "amount"
        ? findAmounts(text, ctx).includes(Number(v))
        : out.correct.field === "parts_cost"
          ? findCosts(text, ctx).includes(Number(v))
          : out.correct.field === "status"
            ? v === saidFacts(text, ctx).status
            : fromTranscript(String(v));
    if (!ok) out.correct = null;
    return { u: out, notes };
  }
  // Other intents are the pipeline's business; only a record to save is checked here.
  if (out.intent !== "update_job") return { u: out, notes };

  if (out.amount_unclear) notes.push("amount_dropped");
  const rules = saidFacts(text, ctx);
  // Priced tasks the rules read: their sum is the amount, and each price is a number of the sentence.
  const numbers = findAmounts(text, ctx);
  if (out.items && out.items.length > 0) {
    const sum = out.items.reduce((n, x) => n + x.amount, 0);
    out.items =
      out.items.every((x) => numbers.includes(x.amount)) && sum === f.amount
        ? out.items
        : undefined;
  }
  // A bill said as "500 liye, 200 baaki" is 700, a sum no one said: it stands when both parts were said.
  const found0 = findAmounts(text, ctx);
  // Several amounts said (three or more different numbers) and the model's reading uses only numbers that were said, with
  // the sums right (the costs add up to the parts cost, below the bill; the money received is no more than the bill):
  // it stands, though the rules found fewer amounts than the sentence has.
  const plates = new Set(ctx.entries.map((e) => e.plate_last4));
  const said10 = findNumbers(tokenize(text).tokens)
    .filter((n) => n.value >= 10 && !plates.has(String(n.value)))
    .map((n) => n.value);
  const numbersSaid = said10.filter((v) => v >= 50);
  const was = (v: number) => said10.includes(v);
  const costSum = (out.cost_items ?? []).reduce((n, c) => n + c.amount, 0);
  // a bill less a discount said ("2200 banta tha, 200 kam kiye": 2000) is no number said, but its two parts were
  const billSaid = (v: number) => was(v) || said10.some((d) => was(v + d));
  const used = new Set(
    [f.amount, out.paid_now, f.parts_cost, ...(out.cost_items ?? []).map((c) => c.amount)].filter(
      (x): x is number => typeof x === "number",
    ),
  );
  const coherent =
    (new Set(numbersSaid).size >= 3 || used.size >= 2) &&
    f.amount !== null &&
    billSaid(f.amount) &&
    (out.paid_now === undefined || (was(out.paid_now) && out.paid_now <= f.amount)) &&
    (out.cost_items ?? []).every((c) => was(c.amount)) &&
    (f.parts_cost === null ||
      (f.parts_cost <= f.amount && (was(f.parts_cost) || f.parts_cost === costSum))) &&
    (out.cost_items === undefined || out.cost_items.length === 0 || costSum === f.parts_cost);
  // Any two of the paid part, the due part and the whole were said, and the three add up.
  const split =
    out.paid_now !== undefined &&
    f.amount !== null &&
    out.paid_now <= f.amount &&
    [out.paid_now, f.amount - out.paid_now, f.amount].filter((x) => found0.includes(x)).length >= 2;
  // "fan 500, advance 300": an advance said, no more than the bill
  const advance =
    out.paid_now !== undefined &&
    findNumbers(tokenize(text).tokens).some((n) => n.value === out.paid_now) &&
    (f.amount === null || out.paid_now <= f.amount) &&
    /advance|एडवांस/i.test(text);
  // priced tasks that stand (their prices add up to the bill) and money received that was said: a part payment
  const itemsPaid =
    out.items !== undefined &&
    out.items.length > 0 &&
    out.paid_now !== undefined &&
    f.amount !== null &&
    out.paid_now <= f.amount &&
    was(out.paid_now);
  // "barah sau, aadhe mile": half of the bill said is the money received
  const halfPaid =
    out.paid_now !== undefined &&
    f.amount !== null &&
    out.paid_now === Math.floor(f.amount / 2) &&
    found0.includes(f.amount) &&
    findPhrase(tokenize(text).tokens, HALF_PAID) !== null;
  // "bache 1500 de diye" is an incremental payment on the active job; there is no new bill to use for the split
  // arithmetic. Keep the amount as paid_now so the job-page context can apply it safely.
  const remainingPayment =
    out.paid_now !== undefined &&
    f.amount === null &&
    rules.payment === "received" &&
    /(?:bache|bacha|baaki|baki|remaining|बचे|बचा|बाकी)/iu.test(text);
  if (
    out.paid_now !== undefined &&
    !remainingPayment &&
    !split &&
    !advance &&
    !coherent &&
    !itemsPaid &&
    !halfPaid
  )
    delete out.paid_now;
  if (out.discount !== undefined && !found0.includes(out.discount) && !was(out.discount))
    delete out.discount;
  const priced = (out.items !== undefined && out.items.length > 0) || split || coherent;
  if (f.amount !== null && !priced) {
    const found = findAmounts(text, ctx);
    if (!found.includes(f.amount) && new Set(found).size === 1) {
      // the model's amount was not said, and the rules find exactly one: the model misheard "saadhe char sau", the
      // rules read it (real Groq run, 29 Nov: 570 for 450)
      f.amount = found[0] ?? null;
      f.payment = rules.payment;
      f.amount_kind = rules.amount_kind ?? f.amount_kind;
    } else if (!found.includes(f.amount)) {
      // the amount is not a number the rules find in the transcript
      f.amount = null;
      f.amount_kind = null;
      notes.push("amount_dropped");
    } else if (new Set(found).size > 1) {
      // two different amounts: keep the first, with the payment and the kind of its clause
      f.amount = found[0] ?? f.amount;
      f.payment = rules.payment;
      f.amount_kind = rules.amount_kind ?? f.amount_kind;
      notes.push("two_amounts");
    }
  }

  // A single job above ten lakh rupees is a misheard number or a slip, never a bill a shop writes by voice (real run,
  // 29 Nov: "99999999 rupaye" was saved as a ₹9.99 crore charge). It is dropped like an amount that was not said.
  if (f.amount !== null && f.amount > MAX_SPOKEN_AMOUNT) {
    f.amount = null;
    f.amount_kind = null;
    delete out.paid_now;
    delete out.discount;
    notes.push("amount_dropped");
  }

  f.status = agree(f.status, rules.status);
  // a model's "pending" stands when the rules read no payment word and the sentence has a pending cue of its own
  f.payment =
    f.payment === "pending" && rules.payment === null && saysPending(text)
      ? "pending"
      : agree(f.payment, rules.payment);
  // "charged" is the rules' default, not an opinion: a model's "total" (the bill is set, not added) stays
  if (f.amount !== null)
    f.amount_kind =
      rules.amount_kind === "charged" && f.amount_kind === "total" ? "total" : rules.amount_kind;

  // This is a complete, bounded payment fact even though there is no bill amount in the sentence. Let it reach the
  // active-job payment path; the job's existing total is the safety boundary for the final mutation.
  if (
    remainingPayment &&
    out.paid_now !== undefined &&
    out.paid_now > 0 &&
    out.paid_now <= MAX_SPOKEN_AMOUNT
  )
    return { u: pairsFollow(negativePairs(out, text)), notes };

  // A parts cost (P1 item 10) is checked like the amount: a cost the rules find, else it is dropped.
  // Several costs said ("fan 500, light 300 cost me") are one cost of their sum.
  const costsSaid = findCosts(text, ctx);
  const costTotal = costsSaid.reduce((n, x) => n + x, 0);
  if (
    f.parts_cost !== null &&
    !coherent &&
    !costsSaid.includes(f.parts_cost) &&
    f.parts_cost !== costTotal
  )
    f.parts_cost = null;

  // The last word on money: an amount with no place, money above the bill, or amounts open to two readings are not
  // saved on a guess (moneyGuard.ts).
  const before = f.amount;
  const guard = guardMoney(out, text, ctx);
  if (guard.ask.length > 0) out.money_ask = guard.ask;
  // "two amounts heard, the first kept" no longer holds once the guard read the money otherwise
  if (f.amount !== before && notes.includes("two_amounts"))
    notes.splice(notes.indexOf("two_amounts"), 1);
  if (guard.dropped && !notes.includes("amount_dropped")) notes.push("amount_dropped");

  complaintToFinding(out);

  // Each text field is made of words from the transcript. One that is not is dropped, and the
  // transcript is stored as the work done (the words are never lost, nothing is invented).
  let invented = false;
  for (const key of TEXT_FIELDS) {
    const value = f[key];
    if (value !== null && !fromTranscript(value)) {
      f[key] = null;
      delete out.translations?.[key];
      invented = true;
    } else if (value !== null) {
      keepNegation(out, key, text);
    }
  }
  if (invented && f.work_done === null) {
    f.work_done = text.trim();
    if (out.translations?.transcript) out.translations.work_done = out.translations.transcript;
  }

  // "kar diya", "ho gaya", "theek hai" and the like, with no name, amount or anything else, is not a record: it would be
  // a job with nobody's name (real run, 29 Nov).
  if (
    !out.target.named &&
    out.target.ref === null &&
    f.work_done !== null &&
    [f.diagnosis, f.needs, f.amount, f.parts_cost, f.payment, f.status].every((v) => v === null) &&
    out.paid_now === undefined &&
    out.discount === undefined &&
    out.money_ask === undefined &&
    tokenize(f.work_done).tokens.every((t) => FILLER.has(t.norm))
  )
    return { reject: 19 };

  // something to save: a finding, work, a need, an amount, a payment or a status
  const something = [
    f.diagnosis,
    f.work_done,
    f.needs,
    f.amount,
    f.parts_cost,
    f.payment,
    f.status,
  ].some((v) => v !== null);
  return something || out.money_ask || out.discount !== undefined || out.paid_now !== undefined
    ? { u: pairsFollow(negativePairs(out, text)), notes }
    : { reject: 19 };
}

const FILLER = new Set(
  "kar diya diye kiya kiye kari karo do de dena ho hogaya gaya gayi hua hui theek thik hai ok okay done haan han ji acha accha bas sab".split(
    " ",
  ),
);
const NEGATION = new Set(NEGATIONS.map((p) => p.join(" ")));

/**
 * A text field made of the sentence's words that leaves out a "nahi" from between them says the opposite: "brake pad
 * nahi badla" read back as "brake pad badla". The field is then the sentence's own words from its first to its last,
 * and the pair that translated the other meaning is dropped.
 */
function keepNegation(u: Understood, key: (typeof TEXT_FIELDS)[number], text: string): void {
  const value = u.fields[key];
  if (value === null) return;
  const said = tokenize(text).tokens;
  const mine = tokenize(value).tokens.map((t) => t.norm);
  let next = 0;
  let first = -1;
  let last = -1;
  for (let p = 0; p < said.length && next < mine.length; p++) {
    if (said[p]?.norm !== mine[next]) continue;
    if (first < 0) first = p;
    last = p;
    next++;
  }
  if (next < mine.length) return; // reordered: nothing to place a "nahi" against
  for (let p = first; p <= last; p++) {
    const w = said[p]?.norm ?? "";
    if (!NEGATION.has(w) || mine.includes(w)) continue;
    u.fields[key] = text.slice(said[first]?.start, said[last]?.end);
    delete u.translations?.[key];
    return;
  }
}

const HINDI_NOT = /नहीं|नही|मत|बिना|(^|\s)न(\s|$)/;
const ENGLISH_NOT = /\b(no|not|never|without|none|nor|cannot)\b|n['’]t\b/i;
const hasNegation = (raw: string) => tokenize(raw).tokens.some((t) => NEGATION.has(t.norm));

/** A translation of a sentence with a "nahi" in it is a negative one. A side that is not is dropped, as any bad side
 * is, and the API shows the raw text in its place. */
function negativePairs(u: Understood, text: string): Understood {
  const t = u.translations;
  if (!t) return u;
  for (const k of TEXT_KEYS) {
    const pair = t[k];
    const raw = k === "transcript" ? text : u.fields[k];
    if (!pair || raw === null || !hasNegation(raw)) continue;
    if (pair.hi !== undefined && !HINDI_NOT.test(pair.hi)) delete pair.hi;
    if (pair.en !== undefined && !ENGLISH_NOT.test(pair.en)) delete pair.en;
    if (pair.hi === undefined && pair.en === undefined) delete t[k];
  }
  return u;
}

const wordsOf = (s: string) =>
  ` ${tokenize(s)
    .tokens.map((t) => t.norm)
    .join(" ")} `;

/**
 * Only a new job has a complaint, and the rules file the same words of an update as a finding. A model that hears
 * the problem on a job that exists ("MCB baar baar trip ho raha tha, naya MCB lagaya") may still file it as the
 * complaint, which the save drops: real Groq and Gemini both did. The words move to the finding, in speech order,
 * with their pair; said twice, they are kept once.
 */
function complaintToFinding(u: Understood): void {
  const { fields: f, translations: t } = u;
  const c = f.complaint;
  if (c === null) return;
  const cp = t?.complaint;
  f.complaint = null;
  if (t) delete t.complaint;
  const d = f.diagnosis;
  if (d === null) {
    f.diagnosis = c;
    if (t && cp) t.diagnosis = cp;
    return;
  }
  if (wordsOf(d).includes(wordsOf(c))) return;
  f.diagnosis = `${c}, ${d}`;
  if (!t) return;
  const dp = t.diagnosis;
  const both: Pair = {};
  if (cp?.hi && dp?.hi) both.hi = `${cp.hi}, ${dp.hi}`;
  if (cp?.en && dp?.en) both.en = `${cp.en}, ${dp.en}`;
  if (both.hi || both.en) t.diagnosis = both;
  else delete t.diagnosis;
}

/** A pair stays only beside the text it translates: a field the checks dropped loses its pair too. */
function pairsFollow(u: Understood): Understood {
  const t = u.translations;
  if (t) for (const k of TEXT_KEYS) if (k !== "transcript" && u.fields[k] === null) delete t[k];
  return u;
}

// ---------------------------------------------------------------- translation pairs (gap doc D1)

const DEVANAGARI = /[\u0900-\u097F]/;
// Latin words a Hindi side may keep: units written after digits ("5 kg", "220V").
const UNITS = new Set([
  "kg",
  "g",
  "km",
  "m",
  "cm",
  "mm",
  "ml",
  "l",
  "w",
  "kw",
  "v",
  "a",
  "hp",
  "cc",
]);

/** A Hindi side: Devanagari, with no Latin word but a unit. Digits are 0 to 9 in both scripts. */
export const hindiOk = (s: string): boolean =>
  DEVANAGARI.test(s) && (s.match(/[A-Za-z]+/g) ?? []).every((w) => UNITS.has(w.toLowerCase()));
/** An English side: no Devanagari. */
export const englishOk = (s: string): boolean => !DEVANAGARI.test(s);

function side(v: unknown, ok: (s: string) => boolean): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  return s !== "" && !s.includes("\u0000") && [...s].length <= MAX_TRANSLATION_CHARS && ok(s)
    ? s
    : undefined;
}

/**
 * The model's translation pairs, checked side by side. A bad side is dropped, never repaired, and the API shows
 * the raw text in its place. A pair is a translation, so its words are not checked against the transcript.
 */
export function checkPairs(raw: unknown): Pairs {
  const out: Pairs = {};
  if (!isObj(raw)) return out;
  for (const k of TEXT_KEYS) {
    const v = raw[k];
    if (!isObj(v)) continue;
    const p: Pair = {};
    const hi = side(v.hi, hindiOk);
    const en = side(v.en, englishOk);
    if (hi !== undefined) p.hi = hi;
    if (en !== undefined) p.en = en;
    if (hi !== undefined || en !== undefined) out[k] = p;
  }
  return out;
}

// ---------------------------------------------------------------- the model's output (design 4.3, first three rows)

const INTENTS = [
  "update_job",
  "ask_history",
  "undo",
  "unknown",
  "new_job",
  "correct",
  "ask_count",
  "ask_today",
  "confirm_jobs",
];
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const sameKeys = (o: Record<string, unknown>, keys: string[]) =>
  Object.keys(o).length === keys.length && keys.every((k) => k in o);
const strOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";
const oneOf = (v: unknown, allowed: (string | null)[]) => allowed.includes(v as string | null);
const strArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

const MONEY_KEYS = ["charged_total", "received_now", "due", "discount", "costs", "charges"];
const priced = (v: unknown): v is { what: string; amount: number }[] =>
  Array.isArray(v) &&
  v.every(
    (x) =>
      isObj(x) &&
      sameKeys(x, ["what", "amount"]) &&
      typeof x.what === "string" &&
      Number.isInteger(x.amount) &&
      (x.amount as number) > 0,
  );

/**
 * The model's `money` (several amounts said in one sentence) put into the Understood fields the rules fill too: the
 * bill is fields.amount, the money received so far is paid_now (or payment "received" when it is the whole bill), each
 * cost is a cost item and parts_cost their sum. Only the shape is checked here; that every number was said and that the
 * sums hold is check()'s. False: the shape is wrong, and the reading is refused.
 */
function applyMoney(u: Understood, raw: unknown): boolean {
  if (!isObj(raw) || !sameKeys(raw, MONEY_KEYS)) return false;
  const { charged_total: total, received_now: got, due, discount, costs, charges } = raw;
  const n = (v: unknown): v is number | null =>
    v === null || (Number.isInteger(v) && (v as number) > 0);
  if (!n(total) || !n(got) || !n(due) || !n(discount) || !priced(costs) || !priced(charges))
    return false;
  const sum = (l: { amount: number }[]) => l.reduce((a, x) => a + x.amount, 0);
  const f = u.fields;
  let bill = total ?? (charges.length > 0 ? sum(charges) : null);
  let paid = got;
  if (bill === null && got !== null && due !== null) bill = got + due;
  if (bill !== null && paid === null && due !== null && due < bill) paid = bill - due;
  if (discount !== null && total !== null && discount < total) bill = total - discount;
  if (bill === null && due !== null && got === null && costs.length === 0) {
    f.amount = due;
    f.payment = "pending";
    return true;
  }
  if (bill !== null) {
    f.amount = bill;
    f.payment = null;
    if (paid !== null) u.paid_now = paid;
  } else if (paid !== null && costs.length === 0) {
    // money in with no bill said ("Gupta ji ne 300 aur de diye"): a payment, as the rules read it
    f.amount = paid;
    f.payment = "received";
  } else if (paid !== null) u.paid_now = paid;
  if (charges.length > 1 && sum(charges) === bill)
    u.items = charges.map((c) => ({ description: c.what, amount: c.amount }));
  if (costs.length > 0) {
    f.parts_cost = sum(costs);
    if (costs.length > 1)
      u.cost_items = costs.map((c) => ({ description: c.what, amount: c.amount }));
  }
  if (discount !== null && u.discount === undefined && total === null) u.discount = discount;
  return true;
}

/** A strict parse of the fixed shape of design 4.2: known intent, known enums, no extra or missing field. */
function parseShape(raw: unknown): Understood | null {
  if (!isObj(raw)) return null;
  // The pairs are checked apart and never cost the reading: an output without them is still whole.
  const { translations, money: moneyRaw, ...rest } = raw;
  if (!sameKeys(rest, ["intent", "target", "fields", "correct", "count_type"])) return null;
  const { intent, target: t, fields: f, correct, count_type } = rest;
  if (typeof intent !== "string" || !INTENTS.includes(intent)) return null;
  if (
    !isObj(t) ||
    !sameKeys(t, [
      "named",
      "job_number",
      "ref",
      "alternatives",
      "customer_said",
      "place_said",
      "vehicle_said",
      "plate_last4",
    ])
  )
    return null;
  if (typeof t.named !== "boolean" || !(t.job_number === null || Number.isInteger(t.job_number)))
    return null;
  if (
    !strOrNull(t.ref) ||
    !strArray(t.alternatives) ||
    !strOrNull(t.customer_said) ||
    !strOrNull(t.place_said) ||
    !strOrNull(t.vehicle_said) ||
    !strOrNull(t.plate_last4)
  )
    return null;
  const FIELD_KEYS = [
    "complaint",
    "diagnosis",
    "work_done",
    "parts",
    "needs",
    "amount",
    "amount_kind",
    "payment",
    "status",
    "due",
    "assignee_said",
  ];
  // parts_cost (P1 item 10) is in the schema; an output from before it, without the key, reads as null.
  if (!isObj(f) || !(sameKeys(f, FIELD_KEYS) || sameKeys(f, [...FIELD_KEYS, "parts_cost"])))
    return null;
  f.parts_cost ??= null;
  if (
    !strOrNull(f.complaint) ||
    !strOrNull(f.diagnosis) ||
    !strOrNull(f.work_done) ||
    !strOrNull(f.needs) ||
    !strOrNull(f.due) ||
    !strOrNull(f.assignee_said) ||
    !strArray(f.parts)
  )
    return null;
  const money = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) > 0);
  if (!money(f.amount) || !money(f.parts_cost)) return null;
  if (
    !oneOf(f.amount_kind, ["charged", "estimate", "total", null]) ||
    !oneOf(f.payment, ["received", "pending", null]) ||
    !oneOf(f.status, ["in_progress", "waiting_parts", "completed", null])
  )
    return null;
  if (correct !== null) {
    if (!isObj(correct) || !sameKeys(correct, ["field", "value"])) return null;
    if (
      !oneOf(correct.field, ["amount", "status", "work_done", "diagnosis"]) ||
      !(typeof correct.value === "string" || typeof correct.value === "number")
    )
      return null;
  }
  if (
    !oneOf(count_type, ["open", "overdue", "waiting_parts", "awaiting_ok", "payment_pending", null])
  )
    return null;
  const out = structuredClone(rest) as Understood;
  if (moneyRaw !== undefined && !applyMoney(out, moneyRaw)) return null;
  const pairs = checkPairs(translations);
  if (Object.keys(pairs).length > 0) out.translations = pairs;
  // An empty or blank text was not said.
  const blank = (v: string | null) => (v === null || v.trim() === "" ? null : v);
  const ot = out.target;
  for (const k of ["ref", "customer_said", "place_said", "vehicle_said", "plate_last4"] as const)
    ot[k] = blank(ot[k]);
  for (const k of ["complaint", "diagnosis", "work_done", "needs", "due", "assignee_said"] as const)
    out.fields[k] = blank(out.fields[k]);
  return out;
}

/**
 * How firmly the sentence names this entry: 3 its plate, 2 its vehicle, 1 only its customer, 0 nothing. A loose
 * compare over one or two words.
 */
function mention(e: ParseCtx["entries"][number], text: string): 0 | 1 | 2 | 3 {
  const toks = tokenize(text).tokens;
  if (e.plate_last4 && toks.some((t) => t.norm === e.plate_last4)) return 3;
  let best: 0 | 1 = 0;
  for (let i = 0; i < toks.length; i++) {
    for (const n of [1, 2]) {
      const said = toks
        .slice(i, i + n)
        .map((t) => t.text)
        .join(" ");
      if (said === "" || toks.length < i + n) continue;
      if (
        e.vehicle &&
        (sameStrict(said, {
          name: e.vehicle,
          spoken: e.vehicle_spoken,
          aliases: e.vehicle_aliases,
        }) ||
          sameLoose(said, e.vehicle))
      )
        return 2;
      if (
        e.customer &&
        (sameStrict(said, {
          name: e.customer,
          spoken: e.customer_spoken,
          aliases: e.customer_aliases,
        }) ||
          sameLoose(said, e.customer))
      )
        best = 1;
    }
  }
  return best;
}

/** Was something of this entry (its customer, its vehicle or its plate) said? */
const entryMentioned = (e: ParseCtx["entries"][number], text: string): boolean =>
  mention(e, text) > 0;

/** The entries the sentence names most firmly: one when it names a vehicle or a plate, else every one of the customer.
 * A customer named with another customer's vehicle ("Joshi ji ki Activa", the Activa being Verma ji's) points at both:
 * neither is firm, the speaker is asked. */
function strongest(ctx: ParseCtx, text: string): string[] {
  const hits = ctx.entries.map((e) => ({ e, m: mention(e, text) })).filter((h) => h.m > 0);
  const top = Math.max(0, ...hits.map((h) => h.m));
  const firm = hits.filter((h) => h.m === top);
  if (top < 2) return firm.map((h) => h.e.ref);
  const owners = new Set(firm.map((h) => h.e.customer));
  const strays = hits.filter((h) => h.m === 1 && !owners.has(h.e.customer));
  return [...firm, ...strays].map((h) => h.e.ref);
}

/**
 * The model's raw output, checked. null means "use the rules parser". The model never decides where a write goes
 * unless the transcript backs it: a ref or an alternative must be listed and named in the transcript, a job
 * number said, a name, place or plate made of the transcript's words. A ref nobody named becomes the one
 * alternative, so the speaker is asked, never guessed for. An undo is left to the fast rules and the parser.
 */
export function checkModelOutput(raw: unknown, text: string, ctx: ParseCtx): Understood | null {
  const u = parseShape(raw);
  if (!u || u.intent === "undo") return null;
  const t = u.target;
  const toks = tokenize(text).tokens;
  const norms = new Set(toks.map((w) => w.norm));
  const keys = new Set(toks.flatMap((w) => forms(w.text).map(nameKey)));
  // a name in Kannada, Bengali or Tamil letters is told by its sound: a model may give it in Latin letters
  const sounds = new Set(
    toks
      .filter((w) => indicScript(w.text) !== null)
      .flatMap((w) => forms(w.text).map(sound))
      .filter((k) => k.length >= 2),
  );
  // A spelling the shop fixed before is the entry's name said: the model naming the real customer is not nulled.
  for (const e of ctx.entries) {
    for (const [name, aliases] of [
      [e.customer, e.customer_aliases],
      [e.vehicle, e.vehicle_aliases],
    ] as const) {
      if (!name || aliases.length === 0) continue;
      const said = toks.some((_, i) =>
        [1, 2].some((n) =>
          sameStrict(
            toks
              .slice(i, i + n)
              .map((t) => t.text)
              .join(" "),
            { name: "", spoken: null, aliases },
          ),
        ),
      );
      if (!said) continue;
      for (const w of tokenize(name).tokens) {
        norms.add(w.norm);
        keys.add(nameKey(w.text));
      }
    }
  }
  // a word is said as it is, or as the same name in the other script ("Sharma" for "शर्मा"); "ji" always is
  const saidName = (v: string) =>
    tokenize(v).tokens.every((w) => {
      const k = nameKey(w.text);
      return norms.has(w.norm) || k === "" || keys.has(k) || sounds.has(sound(w.text));
    });
  for (const k of ["customer_said", "vehicle_said", "place_said"] as const) {
    const v = t[k];
    if (v !== null && !saidName(v)) t[k] = null;
  }
  if (t.plate_last4 !== null && !norms.has(t.plate_last4)) t.plate_last4 = null;
  if (u.fields.assignee_said !== null && !saidName(u.fields.assignee_said))
    u.fields.assignee_said = null;
  if (t.job_number !== null && t.job_number !== jobNumberSaid(text)) t.job_number = null;

  const named = (ref: string) => {
    const e = ctx.entries.find((x) => x.ref === ref);
    return e !== undefined && entryMentioned(e, text);
  };
  t.alternatives = [...new Set(t.alternatives.filter(named))].slice(0, 3);
  if (t.ref !== null && !named(t.ref)) {
    const listed = ctx.entries.some((e) => e.ref === t.ref);
    if (listed && t.alternatives.length === 0) t.alternatives = [t.ref];
    t.ref = null;
  }
  // A ref is kept only when the sentence points at that entry alone. "Sharma ji ka pichhla kaam" fits both his
  // Swift and his WagonR, and a real model picked the WagonR: the speaker is asked, never guessed for.
  if (t.ref !== null) {
    const firm = strongest(ctx, text);
    if (firm.length !== 1 || firm[0] !== t.ref) {
      t.alternatives = [...new Set([...firm, ...t.alternatives])].slice(0, 3);
      t.ref = null;
    }
  }
  // Solo: a name with no ref is an existing customer when it matches one strictly (design 5.5).
  const said = t.customer_said;
  if (ctx.shopKind === "solo" && said && t.ref === null && t.alternatives.length === 0) {
    const place = t.place_said;
    const fits = ctx.entries.filter(
      (e) =>
        e.customer !== null &&
        sameStrict(said, {
          name: e.customer,
          spoken: e.customer_spoken,
          aliases: e.customer_aliases,
        }) &&
        (!place || !e.place || sameStrict(place, { name: e.place, spoken: null })),
    );
    if (fits.length === 1) t.ref = fits[0]?.ref ?? null;
    else t.alternatives = fits.slice(0, 3).map((e) => e.ref);
  }
  t.named ||= t.ref !== null || t.alternatives.length > 0 || t.job_number !== null;
  return u;
}
