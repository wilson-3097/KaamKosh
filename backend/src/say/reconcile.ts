// The rules beside the model (design 4.6). A model reads a free sentence well and a closed command badly, and a
// small one leaves words out, so the rules decide the commands and fill in what the model did not take.
import { hasMeasure } from "../insights/askRules.ts";
import { fastRule } from "./fastRules.ts";
import { findPhrase, QUESTION_WORDS, UNDO } from "./lexicon.ts";
import { moneySaid } from "./moneyGuard.ts";
import { isIndic, sameLoose } from "./names.ts";
import { findNumbers, tokenize } from "./numbers.ts";
import type { Understood } from "./types.ts";

/**
 * True when the rules read the sentence exactly and the model is not asked: a count, today's summary, the manager's
 * "sab theek hai", a correction ("nahi, barah sau": a model read it as one more charge) or a Hisaab question (a money
 * word the rules take for no work). Asked, both real models read "Is mahine kitna kamaya?" as a count of open jobs.
 * Skipping the call also saves a request of the free tier.
 */
/**
 * A statement with money in it and no question: "I went to Wilson's house, fixed his monitor 1500 ... the rest is
 * pending" is a day's work told, never a count or a Hisaab question, even when a word in it ("pending", "open") is one.
 */
function toldWork(text: string): boolean {
  if (text.includes("?")) return false;
  const { tokens } = tokenize(text);
  if (findPhrase(tokens, QUESTION_WORDS) !== null) return false;
  return findNumbers(tokens).some((n) => n.value >= 50) && tokens.length >= 8;
}

/**
 * With four or more different amounts said, the rules' reading is believed only when every number has a place in it
 * (the bill, the money received, what is due, a price or a cost) and the money adds up: a number left out is a number
 * misread, and the model, when there is one, gets the sentence.
 */
export function placed(rules: Understood, text: string): boolean {
  // Every amount said (a phone, a plate, a count, a time or a number taken back is none), from two on: with three
  // amounts the rules once read "TV ke 200, pankhe ke 400, unse 1000 liye" as a bill of 200 paid in full, and that
  // reading replaced a model's that placed all three (Job 43).
  const said = new Set(
    moneySaid(text)
      .filter((s) => !s.retracted)
      .map((s) => s.value),
  );
  if (said.size < 2) return true;
  const { amount, parts_cost: cost } = rules.fields;
  const paid = rules.paid_now;
  if (amount !== null && ((paid ?? 0) > amount || (cost ?? 0) > amount)) return false;
  const used = new Set<number>(
    [
      amount,
      paid,
      amount !== null && paid !== undefined ? amount - paid : null,
      cost,
      rules.discount,
      rules.loss,
      ...(rules.items ?? []).map((x) => x.amount),
      ...(rules.cost_items ?? []).map((x) => x.amount),
    ].filter((x): x is number => typeof x === "number"),
  );
  return [...said].every((v) => used.has(v));
}

export function rulesDecide(rules: Understood, text: string): boolean {
  const { intent } = rules;
  // "nahi, doosra wala" is the pipeline's own command: no model is asked about it.
  if (fastRule(text)?.kind === "other_one") return true;
  const told = toldWork(text);
  return (
    (!told && intent === "ask_count") ||
    (!told && intent === "ask_today") ||
    (!told && intent === "ask_status") ||
    (!told && intent === "ask_mine") ||
    intent === "confirm_jobs" ||
    intent === "correct" ||
    intent === "schedule" ||
    intent === "decide" ||
    intent === "remove_job" ||
    intent === "edit_field" ||
    ((intent === "update_job" || intent === "new_job") &&
      placed(rules, text) &&
      ((rules.items?.length ?? 0) >= 2 ||
        (rules.cost_items?.length ?? 0) >= 2 ||
        rules.amount_unclear === true ||
        rules.paid_now !== undefined ||
        rules.discount !== undefined)) ||
    (intent === "unknown" && hasMeasure(text) && !told)
  );
}

/**
 * True when the rules alone read a plain work sentence the way the model's reading would end up after withRulesFill
 * anyway, so the model is not waited on (about 1.5 to 3 seconds a turn, and a call of the free tier's day): a named
 * customer the rules matched to one entry, one amount (the money is the rules' then), its payment word, the work. Who and
 * which job a word points at, a sentence that goes on from the one before, a job page, Indian letters (their
 * work line would be half English), English word order, and two or more amounts still go to the model. The caller sends only sentences with no carried context.
 * shortcut: the work line keeps the speaker's words (no hi/en pair: each screen shows them as said); translate it
 * after the reply if that is wanted.
 */
export function rulesOwn(rules: Understood, text: string): boolean {
  const t = rules.target;
  const first = text.split(/[,.;]/)[0]?.trim() ?? "";
  const amounts = new Set(
    moneySaid(text)
      .filter((s) => !s.retracted)
      .map((s) => s.value),
  );
  return (
    (rules.intent === "update_job" || rules.intent === "new_job") &&
    t.named &&
    t.customer_said !== null &&
    // a name the rules matched to one entry: a new or misheard name is the model's to match (heard_as, sound)
    t.ref !== null &&
    t.alternatives.length === 0 &&
    t.job_number === null &&
    t.vehicle_said === null &&
    amounts.size === 1 &&
    rules.fields.amount !== null &&
    amounts.has(rules.fields.amount) &&
    rules.fields.work_done !== null &&
    rules.items === undefined &&
    rules.cost_items === undefined &&
    rules.amount_unclear !== true &&
    !isIndic(text) &&
    // "<name> ka <work>, <amount> mile": the work is the rest of the first clause, so the rules' work line is clean
    // (an English sentence or a number inside the clause leaves them fragments such as "Fixed the tube light at")
    first.toLowerCase().startsWith(t.customer_said.toLowerCase()) &&
    first.endsWith(` ${rules.fields.work_done}`)
  );
}

const TEXTS = ["complaint", "diagnosis", "work_done", "needs"] as const;
// Only the words the rules slot by a trigger (a new job, a finding word, a need word). `work_done` is their catch-all
// for whatever is left, status phrases included ("kaam complete nahi hua"), so a model that left it out is believed.
const FILLED = ["complaint", "diagnosis", "needs"] as const;
// Facts the rules read by trigger words (rupees and number words, "liye", "baaki", "complete", "parts ka wait", "kal
// tak", "Raju ko do"). The checks already keep a model's value of these only where the rules agree.
const FACTS = ["payment", "status", "due", "assignee_said", "parts_cost"] as const;
const WORK = ["update_job", "new_job"];
// Commands act on what was saved before, or on every job waiting for the OK. Real models read a work sentence as one
// now and then ("confirm_jobs" approved every job, "correct" overwrote the update before it, "undo" removed it).
const COMMANDS = ["undo", "correct", "confirm_jobs"];

/** A model's command stands only when the sentence's own words say it: an undo word for an undo, and the rules'
 * reading for a correction or the manager's "sab theek hai". */
function saysCommand(model: Understood, rules: Understood, text: string): boolean {
  if (rules.intent === model.intent) return true;
  return model.intent === "undo" && findPhrase(tokenize(text).tokens, UNDO) !== null;
}

/**
 * The model's reading made whole with the rules'. null: the rules' reading stands alone, because the model gave up
 * on a sentence the rules read, or read a command the sentence does not say (above), or the rules read a command
 * of their own. Between work readings the rules decide what is read from trigger words and the model fills the
 * rest:
 * - a job is opened only by its words ("naya job"): the rules' update_job or new_job is the intent. Real models
 *   took "Sharma ji ki Swift, naye brake pad laga diye, pandrah sau" for a new job;
 * - the money (the amount, the payment, the part paid, the parts cost, prices and costs per task) is the rules'
 *   whenever they read any of it;
 * - a fact the model left empty and the rules read (a status, a due day, who does it) is the rules';
 * - a model that took none of the words (complaint, finding, work, need) from a sentence in which the rules found a
 *   complaint, a finding or a need gets those from the rules. A model that took some is believed about the rest.
 * Everything else stays the model's.
 */
export function withRulesFill(model: Understood, rules: Understood, text = ""): Understood | null {
  if (model.intent === "unknown" && rules.intent !== "unknown") return null;
  if (COMMANDS.includes(rules.intent)) return null;
  // A count the rules do not read ("kal ka plan kya hai") is no count: a model's guess would answer today's numbers.
  if ((model.intent === "ask_today" || model.intent === "ask_count") && rules.intent === "unknown")
    return null;
  if (COMMANDS.includes(model.intent) && !saysCommand(model, rules, text)) return null;
  if (!WORK.includes(model.intent) || !WORK.includes(rules.intent)) return model;
  const given = model;
  const r = rules.fields;
  // The money is the rules' whenever they read any: on generated updates the rules read the bill, the part paid and
  // the cost right more often than the models did (scripts/accuracy/saved.ts), and a model's sum is a guess.
  // A payment word alone ("paid") is not enough: the model's amount would be dropped with nothing in its place.
  // Not when the rules left a number of a long sentence unplaced and the model's reading places them all: the model's
  // money is then the better one (several amounts said: the rules' misread was the reason the model was asked).
  const modelMoney =
    !placed(rules, text) &&
    placed(model, text) &&
    (model.fields.amount !== null || model.fields.parts_cost !== null);
  if ((r.amount !== null || r.parts_cost !== null || rules.paid_now !== undefined) && !modelMoney) {
    const {
      items: _i,
      cost_items: _c,
      paid_now: _p,
      loss: _l,
      amount_unclear: _u,
      ...rest
    } = model;
    model = {
      ...rest,
      ...(rules.items ? { items: rules.items } : {}),
      ...(rules.cost_items ? { cost_items: rules.cost_items } : {}),
      ...(rules.paid_now !== undefined ? { paid_now: rules.paid_now } : {}),
      fields: {
        ...model.fields,
        amount: r.amount,
        amount_kind: r.amount_kind ?? model.fields.amount_kind,
        // the rules' payment word, else the model's "pending" (the checks hold it to a pending cue in the sentence)
        payment: r.payment ?? (model.fields.payment === "pending" ? "pending" : null),
        parts_cost: r.parts_cost,
      },
    };
  }
  const m = model.fields;
  const fields = { ...m };
  if (m.amount === null && r.amount !== null) {
    fields.amount = r.amount;
    fields.amount_kind = r.amount_kind;
  }
  for (const k of FACTS)
    if (m[k] === null && !(modelMoney && (k === "payment" || k === "parts_cost")))
      fields[k] = r[k] as never;
  if (TEXTS.every((k) => m[k] === null)) for (const k of FILLED) fields[k] = r[k];
  // Priced tasks ("brake pads 1500, labor 500"): the model has no place for them, so the rules' items are kept when they
  // add up to the amount the job will carry. The breakdown is then shown on the job.
  const items =
    model.items === undefined &&
    rules.items !== undefined &&
    rules.items.length > 1 &&
    rules.items.reduce((n, x) => n + x.amount, 0) === fields.amount
      ? rules.items
      : undefined;
  // Each thing's cost ("fan 500, light 300"): the rules' list is kept when it adds up to the cost the job will carry.
  const costItems =
    model.cost_items === undefined &&
    rules.cost_items !== undefined &&
    rules.cost_items.length > 1 &&
    rules.cost_items.reduce((n, x) => n + x.amount, 0) === fields.parts_cost
      ? rules.cost_items
      : undefined;
  // The customer: the rules' when the model named none, or named the same one and could not tell which ("Tiwari
  // sahab" with two Tiwaris) where the rules could (their pick, or a new customer: saved.ts sample, 30 Nov).
  const said = (t: Understood["target"]) =>
    (t.customer_said ?? "").replace(/\s*(ji|sahab|bhai|जी|साहब|भाई)$/i, "");
  const mt = model.target;
  const rt = rules.target;
  const target =
    rt.customer_said !== null &&
    rt.alternatives.length === 0 &&
    (mt.customer_said === null ||
      (mt.ref === null && mt.alternatives.length > 0 && sameLoose(said(mt), said(rt))))
      ? rt
      : mt;
  const out = {
    ...model,
    target,
    ...(items ? { items } : {}),
    ...(costItems ? { cost_items: costItems } : {}),
    // a loss said ("500 ka nuksan") is the rules' reading: the model has no place for it
    ...(rules.loss !== undefined ? { loss: rules.loss } : {}),
    ...(rules.amount_unclear && !modelMoney ? { amount_unclear: true } : {}),
    intent: rules.intent,
    fields,
    ...(rules.visit_time ? { visit_time: rules.visit_time } : {}),
  };
  return JSON.stringify(out) === JSON.stringify(given) ? given : out;
}
