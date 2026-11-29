// The rules beside the model (design 4.6). A model reads a free sentence well and a closed command badly, and a
// small one leaves words out, so the rules decide the commands and fill in what the model did not take.
import { hasMeasure } from "../insights/askRules.ts";
import { fastRule } from "./fastRules.ts";
import { findPhrase, QUESTION_WORDS, UNDO } from "./lexicon.ts";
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
      ((rules.items?.length ?? 0) >= 2 ||
        (rules.cost_items?.length ?? 0) >= 2 ||
        rules.amount_unclear === true ||
        rules.paid_now !== undefined ||
        rules.discount !== undefined)) ||
    (intent === "unknown" && hasMeasure(text) && !told)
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
 * - a fact the model left empty and the rules read (the amount, a payment, a status, a due day) is the rules';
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
  const m = model.fields;
  const r = rules.fields;
  const fields = { ...m };
  if (m.amount === null && r.amount !== null) {
    fields.amount = r.amount;
    fields.amount_kind = r.amount_kind;
  }
  for (const k of FACTS) if (m[k] === null) fields[k] = r[k] as never;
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
  const out = {
    ...model,
    ...(items ? { items } : {}),
    ...(costItems ? { cost_items: costItems } : {}),
    // a loss said ("500 ka nuksan") is the rules' reading: the model has no place for it
    ...(rules.loss !== undefined ? { loss: rules.loss } : {}),
    ...(rules.amount_unclear ? { amount_unclear: true } : {}),
    intent: rules.intent,
    fields,
    ...(rules.visit_time ? { visit_time: rules.visit_time } : {}),
  };
  return JSON.stringify(out) === JSON.stringify(model) ? model : out;
}
